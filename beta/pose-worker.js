// Runs the light body-tracking model off the main thread, so the preview stays smooth.
let pose = null;
let lastTs = 0;

async function init(base) {
  const lib = await import(`${base}vision_bundle.mjs`);
  const fileset = { wasmLoaderPath: `${base}vision_wasm_internal.js`, wasmBinaryPath: `${base}vision_wasm_internal.wasm` };
  let err;
  for (const delegate of ['GPU', 'CPU']) {
    try {
      pose = await lib.PoseLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: `${base}pose_landmarker_lite.task`, delegate },
        canvas: delegate === 'GPU' ? new OffscreenCanvas(1, 1) : undefined,
        runningMode: 'VIDEO',
        numPoses: 1,
        minPoseDetectionConfidence: 0.5,
        minPosePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });
      return delegate;
    } catch (e) { err = e; pose = null; }
  }
  throw err;
}

self.onmessage = async ({ data }) => {
  if (data.type === 'init') {
    try { self.postMessage({ type: 'ready', delegate: await init(data.base) }); }
    catch (e) { self.postMessage({ type: 'failed', message: String((e && e.message) || e) }); }
    return;
  }
  // { type: 'frame', bitmap, t }
  let lm = null;
  try {
    lastTs = Math.max(lastTs + 1, Math.round(data.t * 1000));
    const res = pose.detectForVideo(data.bitmap, lastTs);
    lm = (res && res.landmarks && res.landmarks[0]) || null;
  } catch (_) {}
  data.bitmap.close();
  self.postMessage({ type: 'pose', lm, t: data.t });
};
