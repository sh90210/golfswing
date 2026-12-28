# Bundled libraries (so the app works with no internet)

- `mediapipe/vision_bundle.mjs`, `vision_wasm_internal.*`: `@mediapipe/tasks-vision` 0.10.14 from npm. Apache-2.0, Google.
- `mediapipe/pose_landmarker_{lite,full}.task`: Google's pose models from the `@mediapipe/pose` 0.5.1675469404 npm package
  (`pose_detection.tflite` + `pose_landmark_{lite,full}.tflite`), zipped uncompressed in the `.task` layout. Apache-2.0, Google.
- `mp4-muxer.js`: `mp4-muxer` 5.2.2 from npm. MIT, see `mp4-muxer.LICENSE`.
- `fonts/`: Anton and Figtree (Latin), from the `@fontsource` npm packages. SIL Open Font License, see the `.LICENSE` files.
