// Saved swings: gallery grouped by day, and an in-app player.
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const store = () => window.GS.store;
  const analyzer = () => window.GS.analyzer;
  const nav = () => window.GS.nav;
  const undo = () => window.GS.undo;

  const galleryEl = $('gallery');
  const bodyEl = $('galleryBody');
  const countEl = $('galleryCount');

  const playerEl = $('player');
  const pVideo = $('pVideo');
  const pLabel = $('pLabel');
  const pDelete = $('pDelete');
  const pPlay = $('pPlay');
  const pLoop = $('pLoop');
  const pSeek = $('pSeek');
  const pTime = $('pTime');
  const pDur = $('pDur');
  const pLoading = $('pLoading');
  const pSpeed = $('pSpeed');
  const pStrip = $('pStrip');
  const pTempo = $('pTempo');
  const SPOTS = [...pStrip.querySelectorAll('button')];

  let rows = [];
  let thumbUrls = {};
  let current = -1;
  let objectUrl = null;
  let rate = 1;
  let loop = true;
  let duration = 0;
  let loadToken = 0;
  let getSettings = () => ({ mirror: true });
  let setSetting = () => {};
  let onChanged = () => {};
  let onClosed = () => {};
  let onDeleteFailed = () => {};
  let measuring = null;      // the saved swing being measured right now
  const mirrored = (r) => (r.facing || 'user') !== 'environment' && !!getSettings().mirror;

  // ---------- Dates ----------
  function dayKey(d) { return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; }
  function dayTitle(d) {
    const today = new Date();
    const y = new Date(); y.setDate(today.getDate() - 1);
    if (dayKey(d) === dayKey(today)) return 'Today';
    if (dayKey(d) === dayKey(y)) return 'Yesterday';
    const diff = (new Date(today.getFullYear(), today.getMonth(), today.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000;
    if (diff < 7) return d.toLocaleDateString(undefined, { weekday: 'long' });
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric' });
  }
  function daySub(d, n) {
    return `${d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })} · ${n} swing${n === 1 ? '' : 's'}`;
  }
  function timeLabel(d) { return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); }
  function fmt(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  }
  // Swings are over in a second or two, so the player shows hundredths.
  function fmtFine(sec) {
    const cs = Math.max(0, Math.round((isFinite(sec) ? sec : 0) * 100));
    return `${Math.floor(cs / 6000)}:${String(Math.floor(cs / 100) % 60).padStart(2, '0')}.${String(cs % 100).padStart(2, '0')}`;
  }
  function fmtMB(bytes) {
    const mb = bytes / (1024 * 1024);
    return mb < 10 ? mb.toFixed(1) : String(Math.round(mb));
  }

  function el(tag, attrs = {}, children = []) {
    const e = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => {
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v);
    });
    children.forEach((c) => c && e.appendChild(c));
    return e;
  }

  // ---------- Gallery ----------
  async function open() {
    if (!galleryEl.classList.contains('hidden')) return;
    galleryEl.classList.remove('hidden');
    nav().push('gallery', close);
    await refresh();
  }
  function close() { galleryEl.classList.add('hidden'); finishDeleting(); onClosed(); }

  function renderMessage(title, text) {
    bodyEl.replaceChildren(el('div', { class: 'g-empty' }, [el('strong', { text: title }), el('span', { text })]));
  }

  async function refresh() {
    if (!rows.length) renderMessage('Loading…', '');
    let local;
    try {
      local = await store().listLocal();
    } catch (_) {
      renderMessage('Couldn\'t open your swings', 'Chrome may be blocking storage for this app. Close it and open it again.');
      return;
    }
    local.forEach((r) => { if (r.thumb && !thumbUrls[r.thumb_path]) thumbUrls[r.thumb_path] = URL.createObjectURL(r.thumb); });
    setRows(local.filter((r) => !removed.some((x) => x.id === r.id)));
  }

  function setRows(next) {
    const playing = rows[current];
    rows = next.sort(store().newest);
    // Keep the open swing open, even if the list around it changed.
    if (playing) current = rows.findIndex((r) => r.id === playing.id);
    render();
    onChanged(rows[0] || null, rows[0] && rows[0].thumb_path ? thumbUrls[rows[0].thumb_path] : null);
  }

  function render() {
    countEl.textContent = rows.length ? `${rows.length} swing${rows.length === 1 ? '' : 's'}` : '';
    if (!rows.length) {
      renderMessage('No saved swings yet', 'During a replay, tap Save to keep that swing on this phone.');
      return;
    }
    const groups = [];
    rows.forEach((r, i) => {
      const d = new Date(r.recorded_at);
      const k = dayKey(d);
      let g = groups[groups.length - 1];
      if (!g || g.key !== k) { g = { key: k, date: d, items: [] }; groups.push(g); }
      g.items.push({ r, i, d });
    });
    const frag = document.createDocumentFragment();
    groups.forEach((g) => {
      const grid = el('div', { class: 'grid' });
      g.items.forEach(({ r, i, d }) => {
        const btn = el('button', { class: `thumb${mirrored(r) ? ' mirror' : ''}`, 'aria-label': `Play swing from ${timeLabel(d)}`, onclick: () => play(i) });
        const url = r.thumb_path && thumbUrls[r.thumb_path];
        if (url) btn.appendChild(el('img', { src: url, alt: '', loading: 'lazy' }));
        btn.appendChild(el('span', { class: 'dur', text: fmt((r.duration_ms || 0) / 1000) }));
        btn.appendChild(el('span', { class: 'time', text: timeLabel(d) }));
        grid.appendChild(btn);
      });
      frag.appendChild(el('section', { class: 'day' }, [
        el('div', { class: 'day-head' }, [el('h3', { text: dayTitle(g.date) }), el('span', { text: daySub(g.date, g.items.length) })]),
        grid,
      ]));
    });
    const total = rows.reduce((s, r) => s + (Number(r.size_bytes) || 0), 0);
    frag.appendChild(el('p', { class: 'g-foot', text: `Using ${fmtMB(total)} MB on this phone` }));
    bodyEl.replaceChildren(frag);
  }

  // ---------- Player ----------
  async function play(index) {
    if (index < 0 || index >= rows.length) return;
    current = index;
    const r = rows[index];
    const token = ++loadToken;
    playing = null;
    renderLines();
    const opening = playerEl.classList.contains('hidden');
    playerEl.classList.remove('hidden');
    if (opening) nav().push('player', closePlayer);
    resetFrames();
    playerEl.classList.remove('controls-hidden');
    playerEl.classList.toggle('mirror', mirrored(r));
    const d = new Date(r.recorded_at);
    pLabel.textContent = dayKey(d) === dayKey(new Date()) ? timeLabel(d) : `${dayTitle(d)}, ${timeLabel(d)}`;
    pVideo.pause();
    pVideo.removeAttribute('src');
    pLoading.classList.remove('hidden');
    duration = (r.duration_ms || 0) / 1000;
    pDur.textContent = fmtFine(duration);
    showTime(0);
    pSeek.value = 0;

    let blob;
    try {
      blob = await store().getVideo(r);
      if (token !== loadToken) return;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      objectUrl = URL.createObjectURL(blob);
      pVideo.src = objectUrl;
      await waitFor(pVideo, 'loadedmetadata', 8000);
      await fixDuration();
      if (token !== loadToken) return;
    } catch (_) {
      if (token !== loadToken) return;
      pLoading.textContent = 'Couldn\'t load this swing.';
      return;
    }
    pLoading.classList.add('hidden');
    pLoading.textContent = 'Loading…';
    playing = { r, blob };
    renderLines();
    pVideo.loop = loop;
    pVideo.playbackRate = rate;
    pVideo.defaultPlaybackRate = rate;
    renderTempo(r);
    showSpot(null);
    try { await pVideo.play(); } catch (_) {}
    if (!r.timing && !r.noTiming) measureSaved(r, blob); // wasn't measured before it was saved
    pVideo.playbackRate = rate;
    updatePlayIcon();
  }

  function waitFor(target, evt, ms) {
    return new Promise((resolve) => {
      const done = () => { clearTimeout(t); target.removeEventListener(evt, done); resolve(); };
      const t = setTimeout(done, ms);
      target.addEventListener(evt, done);
    });
  }

  // Recorded WebM files don't store their length; this makes the browser work it out.
  async function fixDuration() {
    if (isFinite(pVideo.duration) && pVideo.duration > 0) { duration = pVideo.duration; pDur.textContent = fmtFine(duration); return; }
    await new Promise((resolve) => {
      const done = () => { clearTimeout(t); pVideo.removeEventListener('durationchange', check); resolve(); };
      const check = () => { if (isFinite(pVideo.duration)) done(); };
      const t = setTimeout(done, 3000);
      pVideo.addEventListener('durationchange', check);
      try { pVideo.currentTime = 1e6; } catch (_) { done(); }
    });
    if (isFinite(pVideo.duration) && pVideo.duration > 0) duration = pVideo.duration;
    try { pVideo.currentTime = 0; } catch (_) {}
    await waitFor(pVideo, 'seeked', 1500);
    pDur.textContent = fmtFine(duration);
  }

  async function measureSaved(r, blob) {
    if (measuring) return;
    measuring = r;
    renderTempo(r);
    const open = () => rows[current] === r && !playerEl.classList.contains('hidden');
    try {
      const timing = await analyzer().measureClip(blob, { durationSec: (r.duration_ms || 4000) / 1000, isCancelled: () => !open() });
      if (timing) { r.timing = timing; store().updateSwing(r, { timing }).catch(() => {}); }
      else if (open()) r.noTiming = true;
    } catch (_) { r.noTiming = true; }
    measuring = null;
    if (open()) { renderTempo(r); renderLines(); }
    else if (!playerEl.classList.contains('hidden')) play(current); // moved to another swing meanwhile
  }

  // ---------- Key positions and tempo ----------
  function spotTimes(r) {
    const t = r && r.timing;
    if (!t) return null;
    const last = Math.max(0, (duration || t.finish) - 0.05);
    return { address: Math.max(0, t.start - 0.05), top: t.top, impact: t.impact, finish: Math.min(t.finish, last) };
  }

  function renderTempo(r) {
    const t = r.timing;
    pTempo.textContent = t ? `Tempo ${t.ratio.toFixed(1)}` : measuring === r ? 'Measuring…' : '';
    pTempo.classList.toggle('hidden', !pTempo.textContent);
    pStrip.classList.toggle('hidden', !t);
  }

  function showSpot(k) {
    SPOTS.forEach((b) => b.classList.toggle('on', b.dataset.k === k));
  }

  pStrip.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    const times = b && spotTimes(rows[current]);
    if (!times) return;
    pVideo.pause();
    pending = null;
    pVideo.currentTime = Math.max(0.001, times[b.dataset.k]);
    showSpot(b.dataset.k);
  });

  // ---------- Swing lines ----------
  const LINES = { head: 'lineHead', back: 'lineBack', butt: 'lineButt' };
  const lineBtns = [...document.querySelectorAll('.p-lines [data-l]')];
  const pLinesBtn = $('pLinesBtn');
  const pLinesReset = $('pLinesReset');
  const pLinesNote = $('pLinesNote');
  let playing = null;        // the swing on screen, once its video has loaded: { r, blob }
  let finding = null;        // the swing whose golfer is being looked for
  let note = null;           // { r, text }
  const overlay = window.GS.lines.create($('pLines'), {
    onGrab: () => pVideo.pause(),
    onTap: () => toggleControls(),
    onMoved: (next) => { if (playing) { keepLines(playing.r, next); renderLines(); } },
  });
  function keepLines(r, next) {
    r.lines = next;
    if (note && note.r === r) note = null;
    store().updateSwing(r, { lines: next }).catch(() => {});
  }

  function renderLines() {
    const s = getSettings();
    const r = playing && playing.r;
    const on = !!s.lines;
    pLinesBtn.setAttribute('aria-pressed', String(on));
    lineBtns.forEach((b) => {
      b.classList.toggle('hidden', !on);
      b.setAttribute('aria-pressed', String(!!s[LINES[b.dataset.l]]));
    });
    const lines = (on && r && (r.lines || r.draftLines)) || null;
    overlay.only({ head: s.lineHead, back: s.lineBack, butt: s.lineButt });
    overlay.show(lines);
    pLinesReset.classList.toggle('hidden', !(lines && lines.moved));
    // The timing says when address is, so wait for it if it's still being measured.
    const waiting = !!r && measuring === r;
    if (on && r && !lines && !waiting) findLines(playing);
    const text = !on || !r ? '' : !lines ? 'Finding you…' : note && note.r === r ? note.text : '';
    pLinesNote.textContent = text;
    pLinesNote.classList.toggle('hidden', !text);
  }

  async function findLines({ r, blob }) {
    if (finding) return; // the next one starts when this one is done
    finding = r;
    const t = r.timing;
    const times = t ? [t.start - 0.05, t.start - 0.3, t.start + 0.1] : [0.1, 0.5, 1];
    try {
      const { width, height, body } = await analyzer().findBody(blob, times);
      const next = body && window.GS.lines.place(body, width, height);
      if (next) {
        keepLines(r, next);
        if (next.faceOn) note = { r, text: 'These lines work best when you film from behind, down the target line.' };
      } else {
        r.draftLines = window.GS.lines.standard(width, height);
        note = { r, text: 'Couldn\'t find you in this video. Drag the lines into place.' };
      }
    } catch (_) {
      r.draftLines = window.GS.lines.standard(pVideo.videoWidth || 720, pVideo.videoHeight || 1280);
      note = { r, text: 'Couldn\'t place the lines. Drag them into place.' };
    }
    finding = null;
    renderLines();
  }

  pLinesBtn.addEventListener('click', () => { setSetting('lines', !getSettings().lines); renderLines(); });
  lineBtns.forEach((b) => b.addEventListener('click', () => {
    const key = LINES[b.dataset.l];
    setSetting(key, !getSettings()[key]);
    renderLines();
  }));
  // Back to where the app put them.
  pLinesReset.addEventListener('click', () => {
    if (!playing) return;
    const { r } = playing;
    r.draftLines = null;
    keepLines(r, null);
    renderLines();
    pLinesBtn.focus({ preventScroll: true });
  });

  function closePlayer() {
    loadToken++;
    playing = null;
    renderLines();
    pVideo.pause();
    pVideo.removeAttribute('src');
    pVideo.load();
    if (objectUrl) { URL.revokeObjectURL(objectUrl); objectUrl = null; }
    playerEl.classList.add('hidden');
  }

  function updatePlayIcon() {
    const paused = pVideo.paused;
    pPlay.classList.toggle('paused', paused);
    pPlay.setAttribute('aria-label', paused ? 'Play' : 'Pause');
    if (!paused) { pending = null; showSpot(null); }
  }

  pPlay.addEventListener('click', () => {
    if (pVideo.paused) {
      if (duration && pVideo.currentTime >= duration - 0.05) pVideo.currentTime = 0;
      pVideo.play().catch(() => {});
    } else pVideo.pause();
  });
  pVideo.addEventListener('play', updatePlayIcon);
  pVideo.addEventListener('pause', updatePlayIcon);
  pVideo.addEventListener('ended', updatePlayIcon);
  pVideo.addEventListener('timeupdate', () => {
    showTime(pVideo.currentTime);
  });

  let seeking = false;
  pSeek.addEventListener('input', () => {
    seeking = true;
    showSpot(null);
    pVideo.pause();
    if (duration) pVideo.currentTime = (pSeek.value / 1000) * duration;
    pending = null;
    showTime(pVideo.currentTime);
  });
  pSeek.addEventListener('change', () => { seeking = false; });

  function showTime(sec) {
    pTime.textContent = fmtFine(sec);
    pSeek.setAttribute('aria-valuetext', `${sec.toFixed(2)} seconds`);
    if (!seeking && duration) pSeek.value = Math.round((sec / duration) * 1000);
  }

  // ---------- Frame by frame ----------
  // Phones record at 30 or 60 fps, not always steadily, so the gap between frames is
  // learned from the video as it plays.
  let gaps = [], shown = null, frameNo = 0, pending = null;
  function resetFrames() { gaps = []; shown = null; pending = null; }
  function frameGap() {
    if (gaps.length < 5) return 1 / 30;
    return [...gaps].sort((a, b) => a - b)[gaps.length >> 1];
  }
  function onFrame(_, meta) {
    if (shown !== null) {
      const gap = (meta.mediaTime - shown) / (meta.presentedFrames - frameNo);
      if (!pVideo.paused && gap > 0.004 && gap < 0.1) { gaps.push(gap); if (gaps.length > 61) gaps.shift(); }
    }
    shown = meta.mediaTime;
    frameNo = meta.presentedFrames;
    if (pending !== null && Math.abs(pending - shown) < frameGap() * 1.5) pending = null; // the step has landed
    if (!pVideo.paused) showTime(shown);
    pVideo.requestVideoFrameCallback(onFrame);
  }
  if (pVideo.requestVideoFrameCallback) pVideo.requestVideoFrameCallback(onFrame);

  function step(dir) {
    if (!duration) return;
    pVideo.pause();
    showSpot(null);
    const gap = frameGap();
    // Aim for the middle of the frame, so small timing differences don't skip or repeat one.
    const from = pending !== null ? pending
      : shown !== null && Math.abs(shown - pVideo.currentTime) < 0.2 ? shown + gap / 2 : pVideo.currentTime;
    pending = Math.min(Math.max(gap / 2, from + dir * gap), Math.max(0, duration - gap / 2));
    pVideo.currentTime = pending;
    showTime(pending);
  }
  $('pPrev').addEventListener('click', () => step(-1));
  $('pNext').addEventListener('click', () => step(1));

  // Each tap: normal, half, quarter speed.
  const RATES = [1, 0.5, 0.25];
  pSpeed.addEventListener('click', () => {
    rate = RATES[(RATES.indexOf(rate) + 1) % RATES.length];
    const name = { 1: '1×', 0.5: '½×', 0.25: '¼×' }[rate];
    $('pSpeedLabel').textContent = name;
    pSpeed.setAttribute('aria-label', `Speed, ${name}`);
    pSpeed.classList.toggle('on', rate !== 1);
    pVideo.defaultPlaybackRate = rate;
    pVideo.playbackRate = rate;
  });

  pLoop.addEventListener('click', () => {
    loop = !loop;
    pVideo.loop = loop;
    pLoop.classList.toggle('on', loop);
    pLoop.setAttribute('aria-pressed', String(loop));
  });

  // Delete: one tap, with Undo offered until you leave the gallery or the app.
  // Until then the swings are only hidden, so nothing is lost if the app closes unexpectedly.
  let removed = [];          // hidden, waiting to be deleted for good; oldest first
  const latestChanged = () => onChanged(rows[0] || null, rows[0] && rows[0].thumb_path ? thumbUrls[rows[0].thumb_path] : null);

  function offerUndo() {
    if (!removed.length) { undo().hide(); return; }
    undo().show(removed.length === 1 ? 'Swing deleted' : `${removed.length} swings deleted`, undoDelete);
  }

  pDelete.addEventListener('click', () => {
    const r = rows[current];
    if (!r) return;
    removed.push(r);
    rows.splice(current, 1);
    render();
    latestChanged();
    offerUndo();
    if (rows.length) play(Math.min(current, rows.length - 1));
    else { loadToken++; current = -1; nav().back(); }
  });

  // Brings back the last one deleted, and shows it. Undo again for the one before.
  function undoDelete() {
    const r = removed.pop();
    if (!r) return;
    const watching = !playerEl.classList.contains('hidden');
    rows.push(r);
    rows.sort(store().newest);
    render();
    latestChanged();
    const i = rows.indexOf(r);
    if (watching) { play(i); pDelete.focus({ preventScroll: true }); }
    else {
      const thumb = bodyEl.querySelectorAll('.thumb')[i];
      thumb.scrollIntoView({ block: 'nearest' });
      thumb.focus({ preventScroll: true });
    }
    offerUndo();
  }

  async function finishDeleting() {
    if (!removed.length) return;
    const gone = removed;
    removed = [];
    undo().hide();
    const results = await Promise.allSettled(gone.map((r) => store().deleteSwing(r)));
    if (results.some((x) => x.status === 'rejected')) onDeleteFailed();
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) finishDeleting(); });

  // Tap the video to hide/show the controls, like a normal video player.
  const toggleControls = () => {
    if (swiped) { swiped = false; return; }
    playerEl.classList.toggle('controls-hidden');
  };
  pVideo.addEventListener('click', toggleControls);
  pLoading.addEventListener('click', toggleControls);
  let swiped = false;

  // Swipe between swings (left = older, right = newer)
  let touchX = null, touchY = null;
  // While zoomed in, a finger moves around the picture instead.
  const vv = window.visualViewport;
  const zoomed = () => !!vv && vv.scale > 1.01;
  if (vv) vv.addEventListener('resize', () => playerEl.classList.toggle('zoomed', zoomed()));
  playerEl.addEventListener('touchstart', (e) => {
    swiped = false;
    if (e.touches.length > 1 || zoomed() || e.target.closest('.p-bottom, .p-top, .hit')) { touchX = null; return; }
    touchX = e.touches[0].clientX; touchY = e.touches[0].clientY;
  }, { passive: true });
  playerEl.addEventListener('touchend', (e) => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    const dy = e.changedTouches[0].clientY - touchY;
    touchX = null;
    if (Math.abs(dx) > 25 || Math.abs(dy) > 25) swiped = true;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      if (dx < 0 && current < rows.length - 1) play(current + 1);
      if (dx > 0 && current > 0) play(current - 1);
    }
  }, { passive: true });

  $('pClose').addEventListener('click', () => nav().back());
  $('galleryBack').addEventListener('click', () => nav().back());

  // Let the main app know a swing was just saved so the gallery is fresh next time.
  function addSaved(row, localThumbUrl) {
    rows.unshift(row);
    if (row.thumb_path && localThumbUrl) thumbUrls[row.thumb_path] = localThumbUrl;
  }

  window.GS = window.GS || {};
  window.GS.gallery = {
    open,
    close,
    refresh,
    addSaved,
    get isOpen() { return !galleryEl.classList.contains('hidden'); },
    get playerOpen() { return !playerEl.classList.contains('hidden'); },
    closePlayer,
    configure(o) {
      if (o.getSettings) getSettings = o.getSettings;
      if (o.setSetting) setSetting = o.setSetting;
      if (o.onChanged) onChanged = o.onChanged;
      if (o.onClosed) onClosed = o.onClosed;
      if (o.onDeleteFailed) onDeleteFailed = o.onDeleteFailed;
    },
  };
})();
