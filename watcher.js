// Watches the camera for a swing and cuts out just that part.
//  - Every camera frame is compressed into a rolling buffer that only remembers the last few seconds.
//  - Several times a second a small copy goes to the body tracker (pose-worker.js).
//  - When detector.js sees a swing, the frames around it become an MP4 clip.
(() => {
  'use strict';

  const BASE = new URL('vendor/mediapipe/', document.baseURI).href;
  const KEY_EVERY = 0.5;          // seconds between frames a clip can start on
  const POSE_GAP = 0.05;          // at most 20 body checks a second
  const POSE_HEIGHT = 448;
  const CODECS = [
    ['avc1.64002a', 'avc'], ['avc1.4d002a', 'avc'], ['avc1.42002a', 'avc'],
    ['vp09.00.41.08', 'vp9'],
  ];

  const supported = 'VideoEncoder' in window && 'VideoFrame' in window && 'Worker' in window &&
    'requestVideoFrameCallback' in HTMLVideoElement.prototype;

  // ---------- Body tracker ----------
  let worker = null;
  let workerPromise = null;
  let onPose = () => {};
  function prepare() {
    if (!supported) return Promise.reject(new Error('unsupported'));
    if (workerPromise) return workerPromise;
    workerPromise = new Promise((resolve, reject) => {
      const w = new Worker('pose-worker.js');
      const fail = (m) => { w.terminate(); worker = null; workerPromise = null; reject(new Error(m)); };
      w.onerror = (e) => fail(e.message || 'worker');
      w.onmessage = ({ data }) => {
        if (data.type === 'ready') { worker = w; resolve(data.delegate); }
        else if (data.type === 'failed') fail(data.message);
        else onPose(data);
      };
      w.postMessage({ type: 'init', base: BASE });
    });
    return workerPromise;
  }

  // ---------- Rolling recorder ----------
  let codecIndex = 0;             // remembers the first codec that works on this phone
  async function pickCodec(width, height, fps, bitrate) {
    for (; codecIndex < CODECS.length; codecIndex++) {
      const [codec, mux] = CODECS[codecIndex];
      const config = { codec, width, height, bitrate, framerate: fps, latencyMode: 'realtime' };
      try { if ((await VideoEncoder.isConfigSupported(config)).supported) return { config, mux }; } catch (_) {}
    }
    throw new Error('no video encoder');
  }

  async function createRing(video, { seconds, fps, bitrate, onError }) {
    const width = video.videoWidth & ~1, height = video.videoHeight & ~1;
    if (!width || !height) throw new Error('no camera picture');
    const { config, mux } = await pickCodec(width, height, fps, bitrate);
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext('2d', { alpha: false });
    const TW = 240, TH = Math.round(TW * height / width);

    let chunks = [];              // { t, key, data } with t in seconds
    let thumbs = [];              // { t, canvas }
    let decoderConfig = null;
    let lastKey = -Infinity, lastT = -Infinity, dead = false;
    const encoder = new VideoEncoder({
      output(chunk, meta) {
        if (meta && meta.decoderConfig) decoderConfig = meta.decoderConfig;
        const data = new Uint8Array(chunk.byteLength);
        chunk.copyTo(data);
        const t = chunk.timestamp / 1e6;
        chunks.push({ t, key: chunk.type === 'key', data });
        // Forget old frames, but always start on a key frame.
        let cut = 0;
        for (let i = 1; i < chunks.length && chunks[i].t <= t - seconds; i++) if (chunks[i].key) cut = i;
        if (cut) chunks.splice(0, cut);
      },
      error(e) {
        if (dead) return;
        dead = true;
        codecIndex++;             // try the next codec next time
        onError(e);
      },
    });
    encoder.configure(config);

    return {
      add(t) {
        // If the phone can't keep up, skip a frame rather than fall behind.
        if (dead || t <= lastT || encoder.encodeQueueSize > 6) return;
        if (video.videoWidth < 2) return;
        lastT = t;
        ctx.drawImage(video, 0, 0, width, height);
        const frame = new VideoFrame(canvas, { timestamp: Math.round(t * 1e6) });
        const keyFrame = t - lastKey >= KEY_EVERY;
        if (keyFrame) lastKey = t;
        try { encoder.encode(frame, { keyFrame }); } finally { frame.close(); }
        if (!thumbs.length || t - thumbs[thumbs.length - 1].t >= 0.2) {
          const c = document.createElement('canvas');
          c.width = TW; c.height = TH;
          c.getContext('2d').drawImage(canvas, 0, 0, TW, TH);
          thumbs.push({ t, canvas: c });
          while (thumbs[0].t < t - seconds) thumbs.shift();
        }
      },
      // Cut from..to (seconds) into an MP4. Starts on the key frame at or just before `from`.
      async clip(from, to) {
        await encoder.flush();
        lastKey = -Infinity;
        let a = 0;
        chunks.forEach((c, i) => { if (c.key && c.t <= from) a = i; });
        const part = chunks.slice(a).filter((c) => c.t <= to);
        if (part.length < 2 || !part[0].key || !decoderConfig) return null;
        const t0 = part[0].t, step = (part[part.length - 1].t - t0) / (part.length - 1);
        const { Muxer, ArrayBufferTarget } = window.Mp4Muxer;
        const muxer = new Muxer({ target: new ArrayBufferTarget(), fastStart: 'in-memory', video: { codec: mux, width, height } });
        part.forEach((c, i) => {
          const next = i + 1 < part.length ? part[i + 1].t : c.t + step;
          muxer.addVideoChunkRaw(c.data, c.key ? 'key' : 'delta', Math.round((c.t - t0) * 1e6), Math.round((next - c.t) * 1e6),
            i === 0 ? { decoderConfig } : undefined);
        });
        muxer.finalize();
        const durationSec = part[part.length - 1].t + step - t0;
        return {
          blob: new Blob([muxer.target.buffer], { type: 'video/mp4' }),
          startedAt: t0,
          durationSec,
          frames: part.length,
          sample: { durationSec, thumbs: thumbs.filter((x) => x.t >= t0 && x.t <= to).map((x) => ({ t: x.t - t0, canvas: x.canvas })) },
        };
      },
      close() { dead = true; chunks = []; thumbs = []; try { encoder.close(); } catch (_) {} },
    };
  }

  // ---------- Watch for one swing ----------
  // opts: { length, fps, bitrate, onState('away' | 'far' | 'ready'), onSwing(), signal }
  // Resolves with a clip, or null if the signal was aborted. Rejects if this phone can't do it.
  async function watch(video, opts) {
    await prepare();
    const { signal } = opts;
    if (signal.aborted) return null;
    const before = opts.length * 0.65, after = opts.length * 0.35;
    const detector = window.GS.detector.create();
    let failed = null, finish = () => {};
    const ring = await createRing(video, {
      seconds: opts.length + 2.5, fps: opts.fps, bitrate: opts.bitrate,
      onError(e) { failed = e; finish(); },
    });
    let hit = null, busy = false, lastPose = -Infinity, lastSeen = null, state = '', alive = true, now = 0;
    const setState = (s) => { if (s !== state && !hit) { state = s; opts.onState(s); } };

    onPose = ({ lm, t }) => {
      busy = false;
      if (!alive || hit) return;
      const p = window.GS.detector.measure(lm, video.videoWidth / video.videoHeight, t);
      if (p) lastSeen = p;
      if (p) setState(p.wholeBody || state === 'ready' ? 'ready' : 'far');
      else if (!lastSeen || t - lastSeen.t > 1.5) setState('away');
      hit = detector.push(p);
      if (hit) opts.onSwing();
    };

    try {
      await new Promise((resolve) => {
        finish = resolve;
        signal.addEventListener('abort', resolve, { once: true });
        const onFrame = (ts, meta) => {
          if (!alive) return;
          now = ts / 1000;
          if (signal.aborted) return resolve();
          try { ring.add(now); } catch (e) { failed = e; return resolve(); }
          if (hit && now >= hit.impact + after) return resolve();
          if (!busy && !hit && now - lastPose >= POSE_GAP) {
            busy = true; lastPose = now;
            const t = now;
            const h = Math.min(POSE_HEIGHT, video.videoHeight);
            createImageBitmap(video, { resizeHeight: h, resizeWidth: Math.round(h * video.videoWidth / video.videoHeight) })
              .then((bitmap) => { if (alive && worker) worker.postMessage({ type: 'frame', bitmap, t }, [bitmap]); else bitmap.close(); })
              .catch(() => { busy = false; });
          }
          video.requestVideoFrameCallback(onFrame);
        };
        video.requestVideoFrameCallback(onFrame);
      });
      if (failed) throw failed;
      if (signal.aborted || !hit) return null;
      const clip = await ring.clip(hit.impact - before, hit.impact + after);
      if (clip) clip.impact = hit.impact - clip.startedAt;
      return clip;
    } finally {
      alive = false;
      onPose = () => {};
      ring.close();
    }
  }

  window.GS = window.GS || {};
  window.GS.watcher = { supported, prepare, watch, _setWorker(w) { worker = w; workerPromise = Promise.resolve('test'); w.onmessage = ({ data }) => onPose(data); } };
})();
