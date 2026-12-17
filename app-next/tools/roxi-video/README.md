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
The owner had the music removed, then chose option C: a soft effect every time, and her spoken greeting once a day.
Made with ElevenLabs on the owner's account (flow Bji4HGWmiefbIfXXHSJg, about 158 credits in all; the other takes are kept there).
Takes were picked by their loudness shape (no listening possible here): smooth swell or fade, no spikes.

- roxi-appear.mp4: picture copied unchanged (686 frames) + one mono AAC track: "Soft warm magical shimmer swelling gently"
  (sound effects v3, take 3, +12 dB) at 1.8 s, as the gold ring appears; "Delicate crystalline sparkles twinkling softly"
  (take 1, +15 dB) at 8.0 s, as she forms from gold.
- roxi-disappear.mp4: picture unchanged (300 frames) + "Soft airy whoosh fading away" (take 1, +14 dB) at 3.8 s, as she dissolves.
- roxi-idle-loop.mp4: silent.
- roxi-greeting.mp3: her agent's voice (ElevenLabs "Cristina - Premium Spanish Female", voice 1CeqBeXMOqCleeQjfYfO, eleven_v3),
  "[warmly] ¡Hola! Soy Roxi. Qué gusto verte por aquí." take 1, 2.6 s, -2 dB. The app plays it at 18.5 s into the
  appear clip, only on the opening greeting and at most once a calendar day (src/roxi/greeting.ts).

The effects were mixed in with ffmpeg (adelay + amix, `-c:v copy`), so they stay in time with the picture on any phone.
