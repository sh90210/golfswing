# Golf Swing

A simple web app (PWA) for the driving range: set your phone up, tap start, and it loops hands-free:

**watches for your swing → clips it → replays it → watches again**, until you tap stop.

- **Auto mode** (default) spots full swings by itself. Countdown mode is still there for putts and short chips
- Front or back camera (flip button next to settings); front camera lets you watch the replay from where you stand
- Countdown beeps so you know when recording starts
- Optional slow-motion replays (last replay or all, at ¼×, ½× or ¾×)
- **Club-head trace**, worked out automatically after every swing: red on the backswing, green on the downswing. Toggle it on/off during replays and in the player
- **Save** a swing during its replay; saved swings stay on the phone, no sign-in needed
- Works with no internet after the first load
- **Gallery** of saved swings grouped by day, with an in-app player (speed, scrub, loop, delete, swipe between swings)
- Adjustable countdown, recording length, replays, pauses, video quality and frame rate
- Keeps the screen awake during a session

## How it's built

- Plain HTML/CSS/JavaScript, no build step. Hosted on GitHub Pages from `main`.
- `app.js`: camera, record/replay loop, settings
- `tracer.js`: club-head tracer. After recording, the clip is played through once at half speed.
  MediaPipe Pose (hidden, bundled with the app) finds the hands and the swing timing.
  The camera must be still: a median background is subtracted, the thick part (the golfer) is
  removed, and the far end of the thin piece reaching out from the hands is the club head.
  A dynamic-programming pass picks one sighting per frame, anchored at the address position at
  impact, with the backswing path guiding the downswing where the club is a blur.
- `watcher.js`: auto mode. Compresses the camera into a rolling buffer of the last few seconds and cuts an MP4 around each swing
- `pose-worker.js`: light body tracking on the live picture, off the main thread
- `detector.js`: decides from the hand positions when a swing happened (no browser code, easy to test)
- `store.js`: saved swings on the phone (IndexedDB)
- `vendor/`: bundled libraries and pose models, see `vendor/README.md`
- `gallery.js`: gallery and player
- `supabase.js`: tiny Supabase client (GitHub sign-in, only for swings saved to the cloud by earlier versions)

### Supabase

- Project `golfswing` (Seoul region)
- Table `public.swings`: one row per clip (`recorded_at`, `video_path`, `thumb_path`, `duration_ms`, `size_bytes`, `trace`, `facing`)
- Private bucket `swings`: files at `<user_id>/<YYYY-MM-DD>/<HH-MM-SS-mmm>.webm` (+ `.jpg` thumbnail)
- Row-level security: each signed-in user can only read, add and delete their own rows and files
