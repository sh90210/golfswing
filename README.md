# Golf Swing

A simple web app (PWA) for the driving range: set your phone up, tap start, and it loops hands-free:

**watches for your swing → clips it → replays it → watches again**, until you tap stop.

- **Auto mode** (default) spots full swings by itself. Timer mode is there for putts and short chips
- Front or back camera (button at the top right); front camera lets you watch the replay from where you stand
- Timer beeps so you know when recording starts
- Optional slow-motion replays (last replay or all, at ¼×, ½× or ¾×)
- **Metronome** (30-200 BPM), and each swing's own tempo measured from the video
- **Key positions** in the player: jump to address, top, impact or finish
- **Swing lines** on saved swings filmed down the line: head circle, back line and butt line, placed from your setup and draggable
- **Save** a swing during its replay; saved swings stay on the phone, no sign-in needed
- Works with no internet after the first load
- **Gallery** of saved swings grouped by day, with an in-app player (speed, scrub, frame by frame, pinch to zoom, loop, delete, swipe between swings)
- Adjustable timer, recording length, replays, pauses, video quality and frame rate
- Keeps the screen awake during a session

## How it's built

- Plain HTML/CSS/JavaScript, no build step. Hosted on GitHub Pages from `main`.
- `app.js`: camera, record/replay loop, settings
- `analyzer.js`: finds the hands in a finished clip (MediaPipe Pose, bundled) so `timing.js` can measure the tempo; also makes thumbnails
- `lines.js`: where the swing lines go, and drawing and dragging them
- `metronome.js`: the metronome
- `nav.js`: makes the phone's Back button step back inside the app
- `undo.js`: the Undo bar after deleting swings or resetting settings
- `timing.js`: start, top and impact from the hand positions, for the tempo number and key positions
- `watcher.js`: auto mode. Compresses the camera into a rolling buffer of the last few seconds and cuts an MP4 around each swing
- `pose-worker.js`: light body tracking on the live picture, off the main thread
- `detector.js`: decides from the hand positions when a swing happened (no browser code, easy to test)
- `store.js`: saved swings on the phone (IndexedDB)
- `vendor/`: bundled libraries and pose models, see `vendor/README.md`
- `gallery.js`: gallery and player
