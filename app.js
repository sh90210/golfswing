(() => {
  'use strict';

  const store = window.GS.store;
  const watcher = window.GS.watcher;
  const metronome = window.GS.metronome;
  const nav = window.GS.nav;
  const undo = window.GS.undo;
  const analyzer = window.GS.analyzer;
  const gallery = window.GS.gallery;

  // ---------- Settings ----------
  const DEFAULTS = {
    trigger: 'auto',    // 'auto' = record when you swing, 'timer' = record after a countdown
    countdown: 3,       // seconds before recording
    record: 4,          // seconds of recording
    replays: 2,         // number of replays
    gap: 1,             // seconds between replays
    slowmo: 'off',      // 'off' | 'last' | 'all'
    slowSpeed: 0.5,     // playback rate for slow-mo replays
    quality: 720,       // 480 | 720 | 1080
    fps: 30,            // 30 | 60
    mirror: true,
    beeps: true,
    bpm: 60,            // metronome speed
    lines: false,       // swing lines on saved swings
    lineHead: true, lineBack: true, lineButt: true,
    facing: 'user',     // 'user' = front camera, 'environment' = back camera
  };
  const STORE_KEY = 'golfswing.settings.v3';
  const OLD_KEYS = ['golfswing.settings.v2', 'golfswing.settings.v1'];

  function loadSettings() {
    try {
      const saved = localStorage.getItem(STORE_KEY);
      if (saved) return { ...DEFAULTS, ...JSON.parse(saved) };
      // Carry over earlier settings, but use the new normal-speed replay default.
      const old = JSON.parse(OLD_KEYS.map((k) => localStorage.getItem(k)).find(Boolean) || '{}');
      return { ...DEFAULTS, ...old, slowmo: 'off' };
    } catch (_) {
      return { ...DEFAULTS };
    }
  }
  function saveSettings() {
    if (!settingsSheet.classList.contains('hidden')) undo.hide(); // a new choice was made, so there's nothing to go back to
    try { localStorage.setItem(STORE_KEY, JSON.stringify(settings)); } catch (_) {}
  }
  let settings = loadSettings();
  const autoMode = () => settings.trigger === 'auto' && watcher.supported && !autoBroken;
  let autoBroken = false; // set if this phone turns out not to manage auto mode
  const isFront = () => settings.facing !== 'environment';

  // ---------- Elements ----------
  const $ = (id) => document.getElementById(id);
  const body = document.body;
  const preview = $('preview');
  const playback = $('playback');
  const statusEl = $('status');
  const countdownEl = $('countdown');
  const tempoChip = $('tempoChip');
  const saveCaption = $('saveCaption');
  const flipBtn = $('flipBtn');
  const metBtn = $('metBtn');
  const modeBtn = $('modeBtn');
  const progressFill = $('progressFill');
  const mainBtn = $('mainBtn');
  const message = $('message');
  const messageTitle = $('messageTitle');
  const messageText = $('messageText');
  const retryBtn = $('retryBtn');
  const settingsSheet = $('settings');
  const camInfo = $('camInfo');
  const toastEl = $('toast');
  const saveBtn = $('saveBtn');
  const galleryBtn = $('galleryBtn');
  const galleryThumb = $('galleryThumb');
  const galleryIcon = $('galleryIcon');

  // ---------- State ----------
  let stream = null;
  let session = null;      // { cancelled: boolean, wakers: Set<fn> }
  let recorder = null;
  let sampler = null;
  let wakeLock = null;
  let audioCtx = null;
  let swingCount = 0;
  let clip = null;         // latest recording: { blob, url, sample, timing, measuring, recordedAt, durationMs, facing, saved, row }

  // ---------- Helpers ----------
  // One small label at the top. Empty = nothing on the picture.
  function setStatus(text = '', caught = false) {
    body.classList.toggle('caught', caught); // fills the screen: a swing was spotted
    statusEl.textContent = text;
    statusEl.classList.toggle('hidden', !text);
  }

  function setMode(mode) {
    body.classList.toggle('recording', mode === 'recording');
    body.classList.toggle('replaying', mode === 'replaying');
    updateMetronome();
  }

  // Sleep that ends early if the session is stopped.
  function sleep(ms, s) {
    return new Promise((resolve) => {
      if (s && s.cancelled) return resolve();
      const t = setTimeout(done, ms);
      function done() { clearTimeout(t); if (s) s.wakers.delete(done); resolve(); }
      if (s) s.wakers.add(done);
    });
  }

  function formatRate(r) {
    return r === 0.25 ? '¼×' : r === 0.5 ? '½×' : r === 0.75 ? '¾×' : r + '×';
  }

  let toastTimer = null;
  function toast(text, kind = '', ms = 2600) {
    toastEl.textContent = text;
    toastEl.className = `toast ${kind}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add('hidden'), ms);
  }

  // ---------- Audio beeps ----------
  function ensureAudio() {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
    } catch (_) { audioCtx = null; }
  }
  function beep(freq, duration, volume = 0.35) {
    if (!settings.beeps || !audioCtx) return;
    try {
      const t = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(volume, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + duration + 0.02);
    } catch (_) {}
  }

  // ---------- Screen wake lock ----------
  async function requestWakeLock() {
    try {
      if ('wakeLock' in navigator && !wakeLock) {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => { wakeLock = null; });
      }
    } catch (_) {}
  }
  function releaseWakeLock() {
    try { if (wakeLock) wakeLock.release(); } catch (_) {}
    wakeLock = null;
  }

  // ---------- Camera ----------
  function stopCamera() {
    if (stream) stream.getTracks().forEach((t) => t.stop());
    stream = null;
  }

  async function startCamera() {
    stopCamera();
    mainBtn.disabled = true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showMessage('This browser can\'t use the camera', 'Open the app in Chrome instead.');
      return false;
    }
    const h = Number(settings.quality);
    const w = Math.round((h * 16) / 9);
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { exact: settings.facing },
          width: { ideal: w },
          height: { ideal: h },
          frameRate: { ideal: Number(settings.fps) },
        },
      }).catch((e) => {
        // Some phones don't accept an exact camera choice; ask more loosely.
        if (e && (e.name === 'OverconstrainedError' || e.name === 'NotFoundError')) {
          return navigator.mediaDevices.getUserMedia({
            audio: false,
            video: { facingMode: settings.facing, width: { ideal: w }, height: { ideal: h }, frameRate: { ideal: Number(settings.fps) } },
          });
        }
        throw e;
      });
    } catch (err) {
      await explainCamera(err);
      return false;
    }
    preview.srcObject = stream;
    try { await preview.play(); } catch (_) {}
    hideMessage();
    mainBtn.disabled = false;
    updateCamInfo();
    return true;
  }

  function updateCamInfo() {
    const track = stream && stream.getVideoTracks()[0];
    if (!track || !track.getSettings) { camInfo.textContent = ''; return; }
    const s = track.getSettings();
    const fps = s.frameRate ? Math.round(s.frameRate) : '?';
    camInfo.textContent = s.width && s.height
      ? `Your camera is giving ${s.width}×${s.height} at ${fps} fps.`
      : '';
  }

  // Say what's wrong and exactly where to fix it.
  async function explainCamera(err) {
    const name = err && err.name;
    if (name === 'NotFoundError' || name === 'OverconstrainedError') {
      showMessage('No camera found', 'Golf Swing needs a phone with a camera.', 'Try again');
      return;
    }
    if (name !== 'NotAllowedError' && name !== 'SecurityError') {
      showMessage('The camera won\'t start', 'Another app may be using it. Close that app, then try again.', 'Try again');
      return;
    }
    let canAsk = false; // the question was only dismissed, so it can be asked again
    try { canAsk = (await navigator.permissions.query({ name: 'camera' })).state === 'prompt'; } catch (_) {}
    if (canAsk) {
      showMessage('Golf Swing needs your camera', 'It records your swing so you can watch it back. Videos stay on this phone.', 'Turn on camera');
      return;
    }
    const android = /Android/.test(navigator.userAgent);
    const installed = window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
    showMessage('The camera is blocked',
      !android ? 'Allow the camera for this app in your browser\'s settings, then try again.'
        : installed ? `Open Chrome and tap ⋮, then Settings, Site settings, Camera. Allow ${location.hostname}, then come back here.`
          : 'Tap the icon to the left of the web address, then Permissions, and allow the camera.',
      'Try again');
  }

  function showMessage(title, text, button = '') {
    messageTitle.textContent = title;
    messageText.textContent = text;
    retryBtn.textContent = button;
    retryBtn.classList.toggle('hidden', !button);
    message.classList.remove('hidden');
  }
  function hideMessage() { message.classList.add('hidden'); }

  // ---------- Recording ----------
  function pickMimeType() {
    const types = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
    if (!window.MediaRecorder) return null;
    for (const t of types) {
      try { if (MediaRecorder.isTypeSupported(t)) return t; } catch (_) {}
    }
    return '';
  }

  function bitrateFor(q) {
    return q >= 1080 ? 10_000_000 : q >= 720 ? 5_000_000 : 2_500_000;
  }

  function recordClip(s) {
    return new Promise((resolve) => {
      const mime = pickMimeType();
      const chunks = [];
      try {
        const opts = { videoBitsPerSecond: bitrateFor(Number(settings.quality)) };
        if (mime) opts.mimeType = mime;
        recorder = new MediaRecorder(stream, opts);
      } catch (_) {
        recorder = new MediaRecorder(stream);
      }
      const rec = recorder;
      let startedAt = 0;
      const recordedAt = new Date();
      rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onstop = () => {
        recorder = null;
        const durationSec = startedAt ? (performance.now() - startedAt) / 1000 : settings.record;
        const sample = sampler ? sampler.finish(durationSec) : null;
        sampler = null;
        const blob = chunks.length ? new Blob(chunks, { type: (rec.mimeType || mime || 'video/webm').split(';')[0] }) : null;
        resolve(blob ? { blob, sample, recordedAt, durationMs: durationSec * 1000, facing: settings.facing } : null);
      };
      rec.onstart = async () => {
        startedAt = performance.now();
        // Grab a few frames for the thumbnail (cheap).
        sampler = analyzer.startSampler(preview, startedAt);
        const ms = settings.record * 1000;
        progressFill.classList.remove('run');
        void progressFill.offsetWidth; // restart animation
        progressFill.style.animationDuration = ms + 'ms';
        progressFill.classList.add('run');
        await sleep(ms, s);
        if (rec.state !== 'inactive') rec.stop();
      };
      rec.onerror = () => { try { rec.stop(); } catch (_) { resolve(null); } };
      rec.start(250);
    });
  }

  // ---------- Playback ----------
  function playOnce(url, rate, s) {
    return new Promise((resolve) => {
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        clearTimeout(safety);
        playback.removeEventListener('ended', finish);
        playback.removeEventListener('error', finish);
        s.wakers.delete(finish);
        playback.pause();
        resolve();
      };
      // Safety net in case 'ended' never fires.
      const safety = setTimeout(finish, (settings.record / rate) * 1000 + 4000);
      s.wakers.add(finish);
      playback.addEventListener('ended', finish);
      playback.addEventListener('error', finish);

      playback.src = url; // reload so every replay starts cleanly from frame 0
      playback.defaultPlaybackRate = rate;
      playback.playbackRate = rate;
      const p = playback.play();
      if (p && p.catch) p.catch(finish);
      playback.playbackRate = rate;
    });
  }

  function updateReplayInfo() {
    const t = clip && body.classList.contains('replaying') && clip.timing;
    tempoChip.textContent = t ? 'Tempo' : '';
    if (t) {
      const n = document.createElement('strong');
      n.textContent = t.ratio.toFixed(1);
      tempoChip.append(n);
    }
    tempoChip.classList.toggle('hidden', !t);
  }

  // Measure the swing's tempo in the background while it replays.
  async function measure(c) {
    c.measuring = true;
    try {
      c.timing = await analyzer.measureClip(c.blob, { durationSec: c.durationMs / 1000, isCancelled: () => c.cancelled });
    } catch (_) { c.timing = null; }
    c.measuring = false;
    if (clip === c) updateReplayInfo();
    if (c.row && c.timing) saveTiming(c, c.row); // it was saved before we finished
  }
  async function saveTiming(c, row) {
    row.timing = c.timing;
    try { await store.updateSwing(row, { timing: c.timing }); } catch (_) {}
  }

  async function replayClip(c, s) {
    setMode('replaying');
    updateSaveButton();
    updateReplayInfo();
    const n = settings.replays;
    for (let i = 1; i <= n && !s.cancelled; i++) {
      const slow = settings.slowmo === 'all' || (settings.slowmo === 'last' && i === n);
      const rate = slow ? Number(settings.slowSpeed) : 1;
      setStatus(`Replay ${i} of ${n}${slow ? ', ' + formatRate(rate) : ''}`);
      await playOnce(c.url, rate, s);
      if (settings.gap > 0 && !s.cancelled) await sleep(settings.gap * 1000, s);
    }
    // Spotting the next swing needs the whole phone. A saved swing is measured when it's opened.
    if (!s.cancelled && c.measuring) c.cancelled = true;
    setMode('idle');
    updateReplayInfo();
  }

  // ---------- Countdown ----------
  async function runCountdown(s) {
    setStatus();
    for (let n = settings.countdown; n > 0 && !s.cancelled; n--) {
      countdownEl.textContent = n;
      countdownEl.classList.remove('hidden');
      beep(880, 0.12);
      await sleep(1000, s);
    }
    countdownEl.classList.add('hidden');
  }

  // ---------- Metronome ----------
  const BPM_MIN = 30, BPM_MAX = 200;
  let metOn = false;          // always starts off when the app opens
  let stopClicks = null;
  // Clicks while it's switched on, but stays quiet during replays and in the gallery.
  function updateMetronome() {
    const want = metOn && !document.hidden && !body.classList.contains('replaying') && !gallery.isOpen;
    if (want && !stopClicks) {
      ensureAudio();
      if (audioCtx) stopClicks = metronome.start(audioCtx, () => settings.bpm, () => metBtn.classList.toggle('left'));
    } else if (!want && stopClicks) { stopClicks(); stopClicks = null; }
  }
  function setMetronome(on) {
    metOn = on;
    updateMetronome();
    renderMetronome();
  }
  function setBpm(v) {
    settings.bpm = Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(v) || DEFAULTS.bpm));
    saveSettings();
    renderMetronome();
  }
  function renderMetronome() {
    metBtn.classList.toggle('on', metOn);
    metBtn.setAttribute('aria-pressed', String(metOn));
    metBtn.setAttribute('aria-label', `Metronome, ${settings.bpm} beats per minute`);
    $('metLabel').textContent = `${settings.bpm} BPM`;
    $('metSwitch').checked = metOn;
    $('bpmVal').textContent = settings.bpm;
    $('bpmRange').value = settings.bpm;
    $('bpmDec').disabled = settings.bpm <= BPM_MIN;
    $('bpmInc').disabled = settings.bpm >= BPM_MAX;
  }
  metBtn.addEventListener('click', () => setMetronome(!metOn));
  $('metSwitch').addEventListener('change', (e) => setMetronome(e.target.checked));
  $('bpmDec').addEventListener('click', () => setBpm(settings.bpm - 1));
  $('bpmInc').addEventListener('click', () => setBpm(settings.bpm + 1));
  $('bpmRange').addEventListener('input', (e) => setBpm(Number(e.target.value)));

  // ---------- Auto / timer switch ----------
  function renderMode() {
    const auto = autoMode();
    modeBtn.classList.toggle('timer', !auto);
    $('modeLabel').textContent = auto ? 'Auto' : 'Timer';
    $('mainMode').textContent = auto ? '' : `${settings.countdown}s`;
    modeBtn.setAttribute('aria-label', auto ? 'Auto: records when you swing. Tap for Timer' : `Timer: records after ${settings.countdown} seconds. Tap for Auto`);
  }
  modeBtn.addEventListener('click', () => {
    if (session) return;
    if (!watcher.supported || autoBroken) { toast('Auto mode doesn\'t work on this phone', 'err', 3000); return; }
    setSetting('trigger', settings.trigger === 'auto' ? 'timer' : 'auto');
    toast(autoMode() ? 'Auto: records when you swing' : `Timer: records after ${settings.countdown} seconds`);
  });

  // ---------- Auto mode: wait for a swing ----------
  async function watchForSwing(s) {
    const abort = new AbortController();
    const wake = () => abort.abort();
    s.wakers.add(wake);
    let cued = false, got = false;
    setStatus('Loading…');
    try {
      for (let tries = 0; !s.cancelled; tries++) {
        try {
          const track = stream.getVideoTracks()[0];
          const fps = (track && track.getSettings().frameRate) || Number(settings.fps);
          const clipped = await watcher.watch(preview, {
            length: settings.record,
            fps: Math.round(fps),
            bitrate: bitrateFor(Number(settings.quality)) * (fps > 40 ? 1.5 : 1),
            signal: abort.signal,
            onState(state) {
              if (got) return;
              setStatus({ away: 'Step into view', far: 'Fit your whole body in' }[state] || 'Ready');
              if (state !== 'away' && !cued) { cued = true; if (!metOn) beep(880, 0.12); }
            },
            onSwing() { got = true; setStatus('Got it', true); },
          });
          if (!clipped) return null;
          return {
            blob: clipped.blob,
            sample: clipped.sample,
            recordedAt: new Date(),
            durationMs: clipped.durationSec * 1000,
            facing: settings.facing,
          };
        } catch (e) {
          console.warn('Auto mode failed', e);
          got = false;
          setStatus('Loading…');
          setMode('idle');
          if (tries < 3) continue;   // another video format may work
          autoBroken = true;
          renderMode();
          toast('Auto mode doesn\'t work on this phone. Using Timer instead.', 'err', 4000);
          return null;
        }
      }
      return null;
    } finally {
      s.wakers.delete(wake);
    }
  }

  // ---------- Session loop ----------
  let starting = false;
  async function startSession() {
    if (session || !stream || starting) return;
    starting = true;
    await nav.ready;          // a stop just before this may still be tidying up
    starting = false;
    if (!stream) return;
    nav.push('session', stopSession); // the phone's Back button stops recording
    ensureAudio();
    requestWakeLock();
    if (!analyzer.ready) analyzer.prepare().catch(() => {});
    const s = { cancelled: false, wakers: new Set() };
    session = s;
    body.classList.add('running');
    body.classList.remove('has-clip');
    mainBtn.setAttribute('aria-label', 'Stop');

    while (!s.cancelled) {
      if (autoMode()) {
        const rec = await watchForSwing(s);
        if (s.cancelled) break;
        setMode('idle');
        if (!rec) continue;
        swingCount++;
        setClip(rec);
        measure(clip);
        beep(660, 0.12, 0.25);
        await replayClip(clip, s);
        continue;
      }

      await runCountdown(s);
      if (s.cancelled) break;

      swingCount++;
      setStatus('Recording');
      setMode('recording');
      beep(1320, 0.3, 0.45);
      const rec = await recordClip(s);
      setMode('idle');
      if (s.cancelled) { if (rec) { setClip(rec); measure(clip); } break; }

      if (!rec) { setStatus('Didn\'t record, trying again'); await sleep(1000, s); continue; }
      setClip(rec);
      measure(clip);
      beep(660, 0.12, 0.25);
      await replayClip(clip, s);
    }
  }

  function setClip(rec) {
    if (clip && clip.url) URL.revokeObjectURL(clip.url);
    if (clip && clip.measuring && !clip.saved && !clip.saving) clip.cancelled = true; // nobody will see it
    clip = { ...rec, url: URL.createObjectURL(rec.blob), saved: false, saving: false };
    updateSaveButton();
  }

  function stopSession() {
    const s = session;
    if (!s) return;
    s.cancelled = true;
    [...s.wakers].forEach((fn) => fn());
    s.wakers.clear();
    if (recorder && recorder.state !== 'inactive') { try { recorder.stop(); } catch (_) {} }
    if (sampler) { sampler.cancel(); sampler = null; }
    playback.pause();
    progressFill.classList.remove('run');
    setMode('idle');
    session = null;
    body.classList.remove('running');
    // Keep the Save button for the last swing after stopping.
    if (clip && !clip.saved) body.classList.add('has-clip');
    mainBtn.setAttribute('aria-label', 'Record');
    setStatus();
    countdownEl.classList.add('hidden');
    updateSaveButton();
    updateReplayInfo();
    releaseWakeLock();
    nav.drop('session');
  }

  mainBtn.addEventListener('click', () => {
    if (session) stopSession(); else startSession();
  });

  retryBtn.addEventListener('click', () => startCamera());

  // ---------- Saving ----------
  function updateSaveButton() {
    const busy = !!(clip && clip.saving);
    const done = !!(clip && clip.saved);
    saveBtn.disabled = !clip || busy || done;
    saveBtn.classList.toggle('done', done);
    saveCaption.textContent = done ? 'Saved' : busy ? 'Saving…' : session ? 'Save' : 'Save last swing';
  }

  saveBtn.addEventListener('click', async () => {
    const c = clip;
    if (!c || c.saving || c.saved) return;
    c.saving = true;
    updateSaveButton();
    try {
      const thumb = await analyzer.makeThumbnail(c.sample, c.timing);
      const had = c.timing || null;
      const row = await store.saveSwing({
        video: c.blob,
        thumb,
        recordedAt: c.recordedAt,
        durationMs: c.durationMs,
        facing: c.facing,
        timing: had,
      });
      c.row = row;
      c.saved = true;
      if (c.timing && !had) saveTiming(c, row); // finished while we were saving
      const localThumb = thumb ? URL.createObjectURL(thumb) : null;
      gallery.addSaved(row, localThumb);
      setGalleryThumb(localThumb, true, c.facing);
      if (clip === c) toast('Saved on this phone', 'ok');
    } catch (e) {
      toast(e && e.name === 'QuotaExceededError' ? 'Your phone is out of space. Delete some swings.' : 'Couldn\'t save this swing. Try again.', 'err', 3500);
    } finally {
      c.saving = false;
      if (clip === c) {
        updateSaveButton();
        if (c.saved && !session) body.classList.remove('has-clip');
      }
    }
  });

  // ---------- Gallery button ----------
  function setGalleryThumb(url, fresh, facing) {
    galleryBtn.classList.toggle('mirror', facing !== 'environment' && !!settings.mirror);
    if (url) {
      galleryThumb.src = url;
      galleryThumb.classList.remove('hidden');
      galleryIcon.classList.add('hidden');
    } else {
      galleryThumb.removeAttribute('src');
      galleryThumb.classList.add('hidden');
      galleryIcon.classList.remove('hidden');
    }
    galleryBtn.classList.toggle('fresh', !!fresh);
  }

  galleryBtn.addEventListener('click', async () => {
    galleryBtn.classList.remove('fresh');
    await nav.ready;
    gallery.open();
    updateMetronome();
  });

  gallery.configure({
    onClosed: () => updateMetronome(),
    onDeleteFailed: () => { toast('Couldn\'t delete. Your swings are still in the gallery.', 'err', 3500); loadLatestThumb(); },
    getSettings: () => settings,
    setSetting: (k, v) => { settings[k] = v; saveSettings(); updateReplayInfo(); },
    onChanged: (latest, url) => setGalleryThumb(latest ? url : null, false, latest && latest.facing),
  });

  async function loadLatestThumb() {
    try {
      const latest = (await store.listLocal())[0];
      setGalleryThumb(latest && latest.thumb ? URL.createObjectURL(latest.thumb) : null, false, latest && latest.facing);
    } catch (_) {}
  }

  // Stop when the app goes to the background; restart camera on return.
  document.addEventListener('visibilitychange', () => {
    updateMetronome();
    if (document.hidden) {
      stopSession();
      stopCamera();
    } else {
      startCamera();
    }
  });

  // ---------- Settings UI ----------
  function applyMirror() { body.classList.toggle('mirror', isFront() && !!settings.mirror); }

  flipBtn.addEventListener('click', async () => {
    if (session) return;
    settings.facing = isFront() ? 'environment' : 'user';
    saveSettings();
    applyMirror();
    if (await startCamera()) toast(isFront() ? 'Front camera' : 'Back camera');
  });

  function renderSettings() {
    renderMetronome();
    renderMode();
    document.querySelectorAll('.row[data-key]').forEach((row) => {
      const key = row.dataset.key;
      const min = Number(row.dataset.min), max = Number(row.dataset.max);
      const unit = row.dataset.unit;
      const v = settings[key];
      row.querySelector('.val').textContent = unit === '×' ? `${v}×` : `${v}${unit}`;
      row.querySelector('.dec').disabled = v <= min;
      row.querySelector('.inc').disabled = v >= max;
    });
    document.querySelectorAll('.seg[data-key]').forEach((seg) => {
      const key = seg.dataset.key;
      seg.querySelectorAll('button').forEach((b) => {
        const on = String(settings[key]) === b.dataset.v;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', String(on));
      });
    });
    document.querySelectorAll('input[type=checkbox][data-key]').forEach((input) => {
      input.checked = !!settings[input.dataset.key];
    });
    $('triggerSeg').style.display = watcher.supported ? '' : 'none';
    // Only show what applies: no countdown in auto mode, no slow-mo speed without slow-mo.
    document.querySelector('.row[data-key=countdown]').classList.toggle('hidden', autoMode());
    const speedRow = document.querySelector('.seg[data-key=slowSpeed]').closest('.row');
    speedRow.classList.toggle('hidden', settings.slowmo === 'off');
  }

  document.querySelectorAll('.row[data-key]').forEach((row) => {
    const key = row.dataset.key;
    const min = Number(row.dataset.min), max = Number(row.dataset.max), step = Number(row.dataset.step);
    const change = (dir) => {
      const next = Math.round((settings[key] + dir * step) * 100) / 100;
      settings[key] = Math.min(max, Math.max(min, next));
      saveSettings();
      renderSettings();
    };
    row.querySelector('.dec').addEventListener('click', () => change(-1));
    row.querySelector('.inc').addEventListener('click', () => change(1));
  });

  const cameraKeys = new Set(['quality', 'fps']);
  let cameraDirty = false;

  function setSetting(key, val) {
    if (settings[key] === val) return;
    settings[key] = val;
    if (cameraKeys.has(key)) cameraDirty = true;
    saveSettings();
    renderSettings();
  }

  document.querySelectorAll('.seg[data-key]').forEach((seg) => {
    const key = seg.dataset.key;
    seg.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const raw = b.dataset.v;
      setSetting(key, isNaN(Number(raw)) ? raw : Number(raw));
    });
  });

  document.querySelectorAll('input[type=checkbox][data-key]').forEach((input) => {
    input.addEventListener('change', () => {
      settings[input.dataset.key] = input.checked;
      saveSettings();
      applyMirror();
      renderSettings();
    });
  });


  $('resetBtn').addEventListener('click', () => {
    const before = settings;
    const use = (next) => {
      if (next.quality !== settings.quality || next.fps !== settings.fps) cameraDirty = true;
      settings = next;
      saveSettings();
      renderSettings();
      applyMirror();
    };
    use({ ...DEFAULTS, facing: before.facing });
    undo.show('Settings reset', () => { use(before); $('resetBtn').focus({ preventScroll: true }); });
  });

  $('settingsBtn').addEventListener('click', async () => {
    if (session) return;
    await nav.ready;
    if (!settingsSheet.classList.contains('hidden')) return;
    cameraDirty = false;
    renderSettings();
    updateCamInfo();
    settingsSheet.classList.remove('hidden');
    nav.push('settings', async () => {
      settingsSheet.classList.add('hidden');
      undo.hide();
      if (cameraDirty) { cameraDirty = false; await startCamera(); }
    });
  });
  $('closeSettings').addEventListener('click', () => nav.back());

  // ---------- Boot ----------
  // Sign-in is gone; clear what earlier versions left on the phone.
  try { localStorage.removeItem('golfswing.session.v1'); } catch (_) {}
  applyMirror();
  renderSettings();
  updateSaveButton();
  startCamera();
  loadLatestThumb();
  updateReplayInfo();
  // Load the body tracker in the background so it's ready for the first swing.
  setTimeout(() => {
    if (autoMode()) watcher.prepare().catch(() => {});
    analyzer.prepare().catch(() => {});
  }, 1500);

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }

  // Exposed for automated testing only.
  window.__golfswing = {
    get settings() { return settings; },
    get swingCount() { return swingCount; },
    get clip() { return clip; },
  };
})();
