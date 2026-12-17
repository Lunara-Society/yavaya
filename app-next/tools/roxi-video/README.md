# Roxi's video clips: how they were made (AX-D086)

Source: the owner's four videos of 17 Dec 2026 (appear, disappear, two idle takes). Her look is untouched;
only cuts and blends at the joins.

- `roxi-appear.mp4`: appear video from frame 34 (1.1 s of black removed); its last 12 frames blend into
  idle A frames 0–11, so it ends where the idle loop begins.
- `roxi-idle-loop.mp4`: idle A frames 12–348, then idle B frames 3–359, then back into idle A frames 0–11.
  The joins are 12-frame blends found by frame matching; the last frame leads straight into the first.
- `roxi-disappear.mp4`: the disappear video whole, starting from her standing pose. The app fades into it
  over 0.3 s from wherever the idle loop is.

`build.py` (frame-exact blending in native YUV, so colours are not shifted) and `frames.py` (frame matching)
reproduce the full-size masters; the paths at the top of `build.py` point to the owner's originals.
App copies: 720 × 1280, H.264; the idle loop at higher quality so its loop point stays invisible.

## Sound (17 Dec)
The owner had the music removed: roxi-appear.mp4 and roxi-disappear.mp4 had their audio track dropped with
`ffmpeg -i in.mp4 -map 0:v -c:v copy -an -movflags +faststart out.mp4` (video copied as-is, frame counts unchanged).
What replaces it (sound effect or a spoken greeting) is the owner's choice, still open.
