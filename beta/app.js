(() => {
  'use strict';

  const store = window.GS.store;
  const watcher = window.GS.watcher;
  const beeper = window.GS.beeper;
  const tracer = window.GS.tracer;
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
    tempoOn: false,     // tempo beeper
    tempoKind: 'full',  // 'full' = 3:1, 'short' = 2:1
    tempoSpeed: 'medium', // smooth | medium | quick | fast
    tempoPause: 4,      // seconds of rest between rounds of beeps
    traceOn: true,      // show the club-head trace on replays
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
  const traceCanvas = $('traceCanvas');
  const statusEl = $('status');
  const swingCountEl = $('swingCount');
  const subEl = $('sub');
  const replayCountEl = $('replayCount');
  const replayTempoEl = $('replayTempo');
  const replayFill = $('replayFill');
  const beepBtn = $('beepBtn');
  const progressFill = $('progressFill');
  const mainBtn = $('mainBtn');
  const message = $('message');
  const messageText = $('messageText');
  const retryBtn = $('retryBtn');
  const settingsSheet = $('settings');
  const camInfo = $('camInfo');
  const toastEl = $('toast');
  const saveBtn = $('saveBtn');
  const galleryBtn = $('galleryBtn');
  const galleryThumb = $('galleryThumb');
  const galleryIcon = $('galleryIcon');
  const flipBtn = $('flipBtn');

  // ---------- State ----------
  let stream = null;
  let session = null;      // { cancelled: boolean, wakers: Set<fn> }
  let recorder = null;
  let sampler = null;
  let wakeLock = null;
  let audioCtx = null;
  let swingCount = 0;
  let clip = null;         // latest recording: { blob, url, sample, trace, tracing, recordedAt, durationMs, facing, saved, row }
  let detachTrace = null;

  // ---------- Helpers ----------
  // The big words. `go` turns the block lime: it means the phone is ready for you.
  function setStatus(text, { sub = '', go = false } = {}) {
    statusEl.textContent = text;
    statusEl.classList.toggle('one', text.length <= 2);
    subEl.textContent = sub;
    body.classList.toggle('go', go);
  }
  function showIdle() {
    setStatus('Ready?', { sub: autoMode() ? 'Prop the phone up, tap start, then just swing' : 'Tap start for the countdown', go: true });
  }

  function setMode(mode) {
    body.classList.toggle('recording', mode === 'recording');
    body.classList.toggle('replaying', mode === 'replaying');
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
      showMessage('This browser can\'t use the camera. Open the app in Chrome over https.', false);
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
      const denied = err && (err.name === 'NotAllowedError' || err.name === 'SecurityError');
      showMessage(
        denied
          ? 'Camera access is blocked. Allow camera for this site in Chrome (tap the icon left of the address), then try again.'
          : 'Couldn\'t start the camera. Close other apps using it and try again.',
        true
      );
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

  function showMessage(text, canRetry) {
    messageText.textContent = text;
    retryBtn.classList.toggle('hidden', !canRetry);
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
        // Grab a few frames for the thumbnail (cheap). The trace is worked out after recording.
        sampler = tracer.startSampler(preview, startedAt);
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

  function stopTrace() { if (detachTrace) { detachTrace(); detachTrace = null; } }

  // Show the trace on the replay screen if it's ready and switched on.
  function showTrace() {
    stopTrace();
    if (clip && clip.trace && settings.traceOn && body.classList.contains('replaying')) {
      detachTrace = tracer.attach(traceCanvas, playback, clip.trace);
    }
  }

  function updateReplayInfo() {
    if (!clip) return;
    if (clip.timing) {
      const b = document.createElement('b');
      b.textContent = clip.timing.ratio.toFixed(1);
      replayTempoEl.replaceChildren('Tempo', b);
    } else if (clip.tracing) replayTempoEl.textContent = `Tracing ${Math.round((clip.progress || 0) * 100)}%`;
    else replayTempoEl.textContent = clip.traceDone && !clip.trace && settings.traceOn ? clip.traceError || 'No trace' : '';
  }
  // Thin progress line under the replay.
  (function drawProgress() {
    if (body.classList.contains('replaying')) {
      const d = playback.duration;
      replayFill.style.width = d > 0 && isFinite(d) ? `${Math.min(100, (playback.currentTime / d) * 100)}%` : '0';
    }
    requestAnimationFrame(drawProgress);
  })();

  // Work out the club-head trace for a clip, frame by frame, in the background.
  let tracerWarned = false;
  function traceClip(c) {
    c.tracing = true;
    c.progress = 0;
    updateReplayInfo();
    const fps = (() => {
      const tr = stream && stream.getVideoTracks()[0];
      const fr = tr && tr.getSettings ? tr.getSettings().frameRate : 0;
      return fr || Number(settings.fps) || 30;
    })();
    c.tracePromise = tracer.analyzeClip(c.blob, {
      fps,
      durationSec: c.durationMs / 1000,
      onTiming: (t) => { c.timing = t; if (clip === c) updateReplayInfo(); },
      onProgress: (p) => { c.progress = p; if (clip === c) updateReplayInfo(); },
      isCancelled: () => c.cancelled,
    }).then((trace) => {
      c.trace = trace || null;
      if (!trace) c.traceError = tracer.lastError;
    }).catch(() => {
      c.trace = null;
      if (!tracerWarned) {
        tracerWarned = true;
        toast('Couldn\'t load the swing tracer. Connect to the internet once and reopen the app.', 'err', 4000);
      }
    }).finally(async () => {
      c.tracing = false;
      c.traceDone = true;
      if (clip === c) { updateReplayInfo(); showTrace(); }
      // If the swing was already saved, add its trace now.
      if (c.row) await saveFindings(c, c.row);
    });
  }

  // Trace and timing often finish after the swing was saved.
  async function saveFindings(c, row) {
    const patch = { trace: c.trace || null, timing: c.timing || null };
    Object.assign(row, patch);
    try { await store.updateSwing(row, patch); } catch (_) {}
  }

  async function replayClip(c, s) {
    setMode('replaying');
    updateSaveButton();
    updateReplayInfo();
    showTrace();
    const n = settings.replays;
    // Play the set number of replays. If the trace is still being worked out, keep
    // replaying until it's ready (up to ~25 s), so at least one replay shows it.
    const waitUntil = performance.now() + 25000;
    for (let i = 1; !s.cancelled; i++) {
      const withTrace = !!(c.trace && settings.traceOn);
      const slow = settings.slowmo === 'all' || (settings.slowmo === 'last' && i === n);
      const rate = slow ? Number(settings.slowSpeed) : 1;
      replayCountEl.textContent = i <= n ? `Replay ${i} of ${n}${slow ? ', ' + formatRate(rate) : ''}` : (c.tracing ? 'Replay, tracing…' : 'Replay with trace');
      await playOnce(c.url, rate, s);
      if (s.cancelled) break;
      if (i >= n) {
        const stillTracing = c.tracing && performance.now() < waitUntil;
        const traceJustArrived = !withTrace && c.trace && settings.traceOn;
        if (!stillTracing && !traceJustArrived) break;
      }
      if (settings.gap > 0) await sleep(settings.gap * 1000, s);
    }
    stopTrace();
    setMode('idle');
  }

  // ---------- Countdown ----------
  async function runCountdown(s) {
    for (let n = settings.countdown; n > 0 && !s.cancelled; n--) {
      setStatus(String(n), { sub: 'Get ready' });
      beep(880, 0.12);
      await sleep(1000, s);
    }
  }

  // ---------- Tempo beeper ----------
  const BEAT_WORDS = { back: 'Back', down: 'Down', hit: 'Hit' };
  let stopBeeper = null;
  function endBeeper() { if (stopBeeper) { stopBeeper(); stopBeeper = null; } }
  // rounds: how many times to play (nothing = until stopped)
  function startBeeper({ rounds, delay = 0, onBeat } = {}) {
    endBeeper();
    ensureAudio();
    if (!audioCtx) return;
    stopBeeper = beeper.play(audioCtx, { kind: settings.tempoKind, speed: settings.tempoSpeed, pause: settings.tempoPause, rounds, delay }, onBeat);
  }
  const tempoGoal = () => beeper.times(settings.tempoKind, settings.tempoSpeed);

  function toggleBeeper() {
    settings.tempoOn = !settings.tempoOn;
    saveSettings();
    renderBeeper();
    if (!settings.tempoOn) endBeeper();
    else if (session) { if (session.beepNow) session.beepNow(); }
    else startBeeper({ rounds: 1, onBeat: idleBeat });   // let them hear what they turned on
  }
  function idleBeat(b) {
    if (session) return;
    if (BEAT_WORDS[b]) setStatus(BEAT_WORDS[b], { go: true });
    if (b === 'rest') showIdle();
  }
  function renderBeeper() {
    const on = !!settings.tempoOn;
    beepBtn.classList.toggle('on', on);
    beepBtn.setAttribute('aria-pressed', String(on));
    $('beepState').textContent = on ? 'On' : 'Off';
    const t = tempoGoal();
    $('tempoNote').textContent = `Back ${t.back.toFixed(2)} s, down ${t.down.toFixed(2)} s`;
  }
  beepBtn.addEventListener('click', toggleBeeper);
  $('listenBtn').addEventListener('click', () => startBeeper({ rounds: 1 }));

  // ---------- Auto mode: wait for a swing ----------
  const WATCH = {
    away: ['Step\nin', 'I can\'t see you yet'],
    far: ['Step\nback', 'Fit your whole body in the picture'],
    ready: ['Swing\naway', ''],
  };
  function lastTempo() {
    const t = clip && clip.timing;
    return t ? `Last swing: tempo ${t.ratio.toFixed(1)}. Aim for ${tempoGoal().ratio.toFixed(1)}` : 'I\'ll record when you swing';
  }
  async function watchForSwing(s) {
    const abort = new AbortController();
    const wake = () => abort.abort();
    s.wakers.add(wake);
    let cued = false, now = '', got = false;
    const show = () => {
      if (got || !WATCH[now]) return;
      setStatus(WATCH[now][0], { sub: WATCH[now][1] || lastTempo(), go: now === 'ready' });
    };
    s.beepNow = () => {
      if (now !== 'ready' || got || !settings.tempoOn) return;
      startBeeper({
        delay: 0.8,
        onBeat(b) {
          if (got || now !== 'ready') return;
          if (BEAT_WORDS[b]) setStatus(BEAT_WORDS[b], { sub: lastTempo(), go: true });
          else if (b === 'rest') show();
        },
      });
    };
    setStatus('Loading', { sub: 'Getting the camera ready' });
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
              now = state;
              show();
              if (state !== 'ready') { endBeeper(); return; }
              if (!cued) { cued = true; beep(880, 0.12); }
              s.beepNow();
            },
            onSwing() { got = true; endBeeper(); setStatus('Got\nit', { sub: 'Replay coming up', go: true }); },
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
          got = false; endBeeper();
          setMode('idle');
          if (tries < 3) continue;   // another video format may work
          autoBroken = true;
          toast('Auto mode doesn\'t work on this phone. Using the countdown.', 'err', 4000);
          return null;
        }
      }
      return null;
    } finally {
      s.wakers.delete(wake);
      s.beepNow = null;
      endBeeper();
    }
  }

  // ---------- Session loop ----------
  async function startSession() {
    if (session || !stream) return;
    ensureAudio();
    requestWakeLock();
    if (!tracer.ready) tracer.prepare().catch(() => {});
    const s = { cancelled: false, wakers: new Set() };
    session = s;
    body.classList.add('running');
    body.classList.remove('has-clip');
    endBeeper();
    mainBtn.textContent = 'Stop';

    while (!s.cancelled) {
      if (autoMode()) {
        const rec = await watchForSwing(s);
        if (s.cancelled) break;
        setMode('idle');
        if (!rec) continue;
        swingCount++;
        swingCountEl.textContent = swingCount;
        swingCountEl.classList.remove('hidden');
        setClip(rec);
        traceClip(clip);
        beep(660, 0.12, 0.25);
        await replayClip(clip, s);
        continue;
      }

      await runCountdown(s);
      if (s.cancelled) break;

      swingCount++;
      swingCountEl.textContent = swingCount;
      swingCountEl.classList.remove('hidden');
      setStatus('Swing!', { sub: 'Recording', go: true });
      setMode('recording');
      if (settings.tempoOn) startBeeper({ rounds: 1, delay: 0.4, onBeat: (b) => { if (!s.cancelled && BEAT_WORDS[b]) setStatus(BEAT_WORDS[b], { sub: 'Recording', go: true }); } });
      beep(1320, 0.3, 0.45);
      const rec = await recordClip(s);
      endBeeper();
      setMode('idle');
      if (s.cancelled) { if (rec) { setClip(rec); traceClip(clip); } break; }

      if (!rec) { setStatus('Oops', { sub: 'That one didn\'t record. Trying again.' }); await sleep(1000, s); continue; }
      setClip(rec);
      traceClip(clip);
      beep(660, 0.12, 0.25);
      await replayClip(clip, s);
    }
  }

  function setClip(rec) {
    if (clip && clip.url) URL.revokeObjectURL(clip.url);
    if (clip && clip.tracing && !clip.saved && !clip.saving) clip.cancelled = true; // nobody will see it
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
    stopTrace();
    progressFill.classList.remove('run');
    setMode('idle');
    session = null;
    body.classList.remove('running');
    // Keep the Save button for the last swing after stopping.
    if (clip && !clip.saved) body.classList.add('has-clip');
    endBeeper();
    mainBtn.textContent = 'Start';
    showIdle();
    releaseWakeLock();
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
    saveBtn.textContent = done ? 'Saved' : busy ? 'Saving' : 'Save';
  }

  saveBtn.addEventListener('click', async () => {
    const c = clip;
    if (!c || c.saving || c.saved) return;
    c.saving = true;
    updateSaveButton();
    try {
      const thumb = await tracer.makeThumbnail(c.sample, c.trace, true);
      const usedTrace = c.trace || null;
      const row = await store.saveSwing({
        video: c.blob,
        thumb,
        recordedAt: c.recordedAt,
        durationMs: c.durationMs,
        trace: usedTrace,
        facing: c.facing,
        timing: c.timing || null,
      });
      c.row = row;
      c.saved = true;
      // Finished while we were saving? Add it now. Otherwise traceClip() does when it's ready.
      if (c.traceDone && !usedTrace) saveFindings(c, row);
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

  galleryBtn.addEventListener('click', () => {
    stopSession();
    galleryBtn.classList.remove('fresh');
    gallery.open();
  });

  gallery.configure({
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
    const ok = await startCamera();
    if (ok) toast(isFront() ? 'Front camera' : 'Back camera');
  });

  function renderSettings() {
    renderBeeper();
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
        b.classList.toggle('on', String(settings[key]) === b.dataset.v);
      });
    });
    document.querySelectorAll('input[type=checkbox][data-key]').forEach((input) => {
      input.checked = !!settings[input.dataset.key];
    });
    $('triggerSeg').style.display = watcher.supported ? '' : 'none';
    document.querySelector('.row[data-key=countdown]').style.opacity = autoMode() ? '0.4' : '1';
    // Slow-mo speed only matters when slow-mo is on.
    const speedRow = document.querySelector('.seg[data-key=slowSpeed]').closest('.row');
    speedRow.style.opacity = settings.slowmo === 'off' ? '0.4' : '1';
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
    if (settings.quality !== DEFAULTS.quality || settings.fps !== DEFAULTS.fps) cameraDirty = true;
    settings = { ...DEFAULTS, facing: settings.facing };
    saveSettings();
    renderSettings();
    applyMirror();
  });

  $('settingsBtn').addEventListener('click', () => {
    if (session) return;
    endBeeper();
    cameraDirty = false;
    renderSettings();
    updateCamInfo();
    settingsSheet.classList.remove('hidden');
  });

  $('closeSettings').addEventListener('click', async () => {
    settingsSheet.classList.add('hidden');
    endBeeper();
    showIdle();
    if (cameraDirty) { cameraDirty = false; await startCamera(); }
  });

  // ---------- Boot ----------
  applyMirror();
  renderSettings();
  updateSaveButton();
  startCamera();
  loadLatestThumb();
  showIdle();
  // Load the tracer in the background so it's ready for the first swing.
  setTimeout(() => {
    if (autoMode()) watcher.prepare().catch(() => {});
    tracer.prepare().catch(() => {});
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
