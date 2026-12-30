// After a clip is recorded, finds the golfer's hands in it and works out the swing's
// timing (see timing.js): when it started, reached the top and hit the ball.
// Also makes the small picture shown for a saved swing.
(() => {
  'use strict';

  // Bundled with the app, so it works with no internet.
  const BASE = new URL('vendor/mediapipe/', document.baseURI).href;

  // The model needs every timestamp to be later than the last.
  let lastTs = 0;
  const nextTs = () => { lastTs = Math.max(Math.floor(performance.now()), lastTs + 1); return lastTs; };

  // ---------- Body-tracking model (loaded once, on demand) ----------
  let posePromise = null;
  let pose = null;
  function prepare() {
    if (posePromise) return posePromise;
    posePromise = (async () => {
      const lib = await import(`${BASE}vision_bundle.mjs`);
      const files = { wasmLoaderPath: `${BASE}vision_wasm_internal.js`, wasmBinaryPath: `${BASE}vision_wasm_internal.wasm` };
      let lastErr;
      for (const delegate of ['GPU', 'CPU']) {
        try {
          pose = await lib.PoseLandmarker.createFromOptions(files, {
            baseOptions: { modelAssetPath: `${BASE}pose_landmarker_lite.task`, delegate },
            runningMode: 'VIDEO',
            numPoses: 1,
            minPoseDetectionConfidence: 0.4,
            minPosePresenceConfidence: 0.4,
            minTrackingConfidence: 0.4,
          });
          // The first look is slow; do it on an empty picture so no real swing pays for it.
          const blank = document.createElement('canvas');
          blank.width = 180; blank.height = 320;
          blank.getContext('2d').fillRect(0, 0, 180, 320);
          pose.detectForVideo(blank, nextTs());
          return pose;
        } catch (e) { lastErr = e; }
      }
      throw lastErr;
    })();
    posePromise.catch(() => { posePromise = null; });
    return posePromise;
  }

  const visible = (p) => p && (p.visibility === undefined || p.visibility > 0.3);
  const once = (el, evt, ms) => new Promise((resolve) => {
    const done = () => { clearTimeout(t); el.removeEventListener(evt, done); resolve(); };
    const t = setTimeout(done, ms);
    el.addEventListener(evt, done);
  });

  // Where the hands are, and how big the golfer is (S = torso length), in pixels.
  function readHands(lm, W, H) {
    if (!lm) return null;
    const pts = [15, 16, 19, 20].map((i) => lm[i]).filter(visible);
    if (!pts.length || !lm[11] || !lm[12] || !lm[23] || !lm[24]) return null;
    const hx = pts.reduce((s, p) => s + p.x, 0) / pts.length * W;
    const hy = pts.reduce((s, p) => s + p.y, 0) / pts.length * H;
    let S = Math.hypot((lm[11].x + lm[12].x - lm[23].x - lm[24].x) / 2 * W, (lm[11].y + lm[12].y - lm[23].y - lm[24].y) / 2 * H);
    // The torso looks short when bent over at address; a share of full height is steadier.
    const ank = [27, 28].map((i) => lm[i]).filter(visible);
    if (visible(lm[0]) && ank.length) S = Math.max(S, 0.28 * (Math.max(...ank.map((p) => p.y)) - lm[0].y) * H);
    return S > 8 ? { hx, hy, S } : null;
  }

  // Play the video from..to at `rate`, finding the hands in as many frames as this phone manages.
  async function follow(v, ctx, { from, to, rate, limitMs, isCancelled }) {
    const { width: W, height: H } = ctx.canvas;
    const out = [];
    let cost = 0, checks = 0;
    v.pause();
    if (from > 0) {
      const seeked = once(v, 'seeked', 2000);
      v.currentTime = from;
      await seeked;
    }
    await new Promise((resolve) => {
      let done = false;
      const finish = () => { if (!done) { done = true; clearTimeout(guard); resolve(); } };
      const guard = setTimeout(finish, limitMs);
      v.addEventListener('ended', finish, { once: true });
      v.addEventListener('error', finish, { once: true });
      const look = (t) => {
        if (isCancelled()) return finish();
        if (!out.length || t > out[out.length - 1].t) {
          const began = performance.now();
          try {
            ctx.drawImage(v, 0, 0, W, H);
            const res = pose.detectForVideo(ctx.canvas, nextTs());
            const p = readHands(res && res.landmarks && res.landmarks[0], W, H);
            if (p) out.push({ t, ...p });
          } catch (_) {}
          if (checks++ > 0) cost += performance.now() - began; // the first one is always slow
        }
        if (t >= to) finish();
      };
      const next = () => {
        if (done) return;
        if (v.requestVideoFrameCallback) v.requestVideoFrameCallback((_, meta) => { if (!done) { look(meta.mediaTime); next(); } });
        else requestAnimationFrame(() => { if (!done) { look(v.currentTime); next(); } });
      };
      next();
      v.playbackRate = rate;
      const p = v.play();
      if (p && p.catch) p.catch(finish);
    });
    v.pause();
    return { points: out, msPerCheck: cost / Math.max(1, checks - 1) };
  }

  // Returns the swing's timing, or null if there's no clear swing (or it was cancelled).
  async function measureClip(blob, { durationSec = 4, isCancelled = () => false } = {}) {
    if (!pose) await prepare();
    const url = URL.createObjectURL(blob);
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto';
    v.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0.01;pointer-events:none;z-index:-1';
    document.body.appendChild(v);
    v.src = url;
    try {
      await once(v, 'loadeddata', 8000);
      if (!v.videoWidth || isCancelled()) return null;
      const canvas = document.createElement('canvas');
      canvas.width = Math.min(360, v.videoWidth);
      canvas.height = Math.round(canvas.width * v.videoHeight / v.videoWidth);
      const ctx = canvas.getContext('2d');

      let first = await follow(v, ctx, { from: 0, to: Infinity, rate: 1, limitMs: durationSec * 1000 + 6000, isCancelled });
      if (isCancelled()) return null;
      let timing = window.GS.timing.measure(first.points);
      if (!timing && first.points.length < durationSec * 12) {
        // Too few looks to tell (a slow or busy phone): try once more, slower.
        first = await follow(v, ctx, { from: 0.001, to: Infinity, rate: Math.max(0.2, Math.min(0.5, 50 / (first.msPerCheck * 1.6))), limitMs: 22000, isCancelled });
        if (isCancelled()) return null;
        timing = window.GS.timing.measure(first.points);
      }
      if (!timing) return null;

      // The downswing lasts about a quarter of a second. If this phone only caught a few
      // moments of it, go over that part again slowly enough to see every frame.
      const near = first.points.filter((p) => p.t > timing.top - 0.1 && p.t < timing.impact + 0.12);
      const gap = near.reduce((g, p, i) => (i ? Math.max(g, p.t - near[i - 1].t) : 0), 0);
      if (gap <= 0.045 && near.length >= 6) return timing;
      const rate = Math.max(0.0625, Math.min(0.5, 33 / (first.msPerCheck * 1.6)));
      const { points } = await follow(v, ctx, { from: Math.max(0.001, timing.top - 0.35), to: timing.impact + 0.3, rate, limitMs: 9000, isCancelled });
      if (isCancelled()) return null;
      if (!points.length) return timing;
      const a = points[0].t, b = points[points.length - 1].t;
      const merged = first.points.filter((p) => p.t < a || p.t > b).concat(points).sort((p, q) => p.t - q.t);
      return window.GS.timing.measure(merged) || timing;
    } finally {
      v.pause();
      v.removeAttribute('src');
      v.load();
      v.remove();
      URL.revokeObjectURL(url);
    }
  }

  // ---------- The golfer at address, for the swing lines ----------
  // Its own copy of the model, because this one also outlines the body.
  let outlinePromise = null;
  function prepareOutline() {
    if (!outlinePromise) {
      outlinePromise = (async () => {
        const lib = await import(`${BASE}vision_bundle.mjs`);
        return lib.PoseLandmarker.createFromOptions(
          { wasmLoaderPath: `${BASE}vision_wasm_internal.js`, wasmBinaryPath: `${BASE}vision_wasm_internal.wasm` },
          { baseOptions: { modelAssetPath: `${BASE}pose_landmarker_lite.task`, delegate: 'CPU' }, runningMode: 'IMAGE', numPoses: 1, outputSegmentationMasks: true });
      })();
      outlinePromise.catch(() => { outlinePromise = null; });
    }
    return outlinePromise;
  }

  // Looks at the given moments in turn until the golfer is found.
  // Returns { width, height, body } where body is { landmarks, mask }, or null if nobody was found.
  async function findBody(blob, times) {
    const model = await prepareOutline();
    const url = URL.createObjectURL(blob);
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto';
    v.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0.01;pointer-events:none;z-index:-1';
    document.body.appendChild(v);
    v.src = url;
    try {
      await once(v, 'loadeddata', 8000);
      const width = v.videoWidth, height = v.videoHeight;
      if (!width) throw new Error('unreadable');
      const canvas = document.createElement('canvas');
      canvas.width = Math.min(480, width);
      canvas.height = Math.round(canvas.width * height / width);
      const ctx = canvas.getContext('2d');
      for (const t of times) {
        const seeked = once(v, 'seeked', 2000);
        v.currentTime = Math.max(0.001, t);
        await seeked;
        ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
        const res = model.detect(canvas);
        const m = res.segmentationMasks && res.segmentationMasks[0];
        const mask = m ? { data: m.getAsFloat32Array().slice(), width: m.width, height: m.height } : null;
        if (res.close) res.close();
        if (res.landmarks[0]) return { width, height, body: { landmarks: res.landmarks[0], mask } };
      }
      return { width, height, body: null };
    } finally {
      v.removeAttribute('src');
      v.load();
      v.remove();
      URL.revokeObjectURL(url);
    }
  }

  // ---------- Thumbnails ----------
  // Grab a few small frames while recording (cheap).
  function startSampler(video, t0) {
    const vw = video.videoWidth || 720, vh = video.videoHeight || 1280;
    const TW = 240, TH = Math.round(TW * vh / vw);
    const thumbs = [];
    let last = -1, stopped = false;
    const grab = () => {
      if (stopped) return;
      const t = (performance.now() - t0) / 1000;
      if (t >= 0 && t - last >= 0.25) {
        last = t;
        try {
          const c = document.createElement('canvas');
          c.width = TW; c.height = TH;
          c.getContext('2d').drawImage(video, 0, 0, TW, TH);
          thumbs.push({ t, canvas: c });
        } catch (_) {}
      }
      if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(grab);
      else requestAnimationFrame(grab);
    };
    grab();
    return {
      finish(durationSec) { stopped = true; return { thumbs, durationSec }; },
      cancel() { stopped = true; },
    };
  }

  // The frame at the top of the backswing, or 40% in if that isn't known yet.
  function makeThumbnail(sample, timing) {
    if (!sample || !sample.thumbs.length) return Promise.resolve(null);
    const target = timing ? timing.top : sample.durationSec * 0.4;
    let pick = sample.thumbs[0];
    sample.thumbs.forEach((f) => { if (Math.abs(f.t - target) < Math.abs(pick.t - target)) pick = f; });
    return new Promise((res) => pick.canvas.toBlob((b) => res(b), 'image/jpeg', 0.78));
  }

  window.GS = window.GS || {};
  window.GS.analyzer = { prepare, get ready() { return !!pose; }, measureClip, findBody, startSampler, makeThumbnail };
})();
