---
name: yavaya-film
description: Make a Yavaya film (Short, Reel, ad, product film) at the highest quality from our own 3D scenes, with our own music, sound and titles, for free. Use whenever a video of Yavaya has to be planned, filmed, scored, checked or changed.
---

# Yavaya films

The studio is in `app-next/tools/studio/`. A film is one file, `films/<name>.ts`: shots, titles, sounds, all in seconds. Two
cameras read that file, so the sketch and the film can never disagree:

| | Quick camera (`shoot.mjs`) | Big camera (`blender/film.py`) |
|---|---|---|
| What it is | the app's own scenes, in a browser | Blender (Cycles): every ray of light is followed |
| How long | a minute for the whole film | 1 to 4 minutes for each picture; shared by many machines |
| For | timing, framing, titles, sound | the film |

It costs nothing: no paid service, no licence, no stock sound. **Never publish a film without the owner's OK.**

## The steps

1. **One sentence.** What does the viewer see happen, that only Yavaya could show? If another brand could say it, start again.
2. **Write `films/<name>.ts`.** Start from `films/gota.ts`. Sound first: decide the beat, and put cuts and events on it.
3. **Sketch:** `ESBUILD=<path> node tools/studio/shoot.mjs <name> <out> --draft`. Fix the story here, where a change costs a minute.
4. **Stills with the big camera,** one or two for each shot, small: `--score`, then `cast.ts`, then
   `film.py score.json cast out 45,130,300 --wide 432 --rays 32`. Look at each one. Most of the quality is made in this step.
5. **Titles over the stills:** `--letters 45,130,300`. Can it be read on a phone, with the thumb over the lower fifth?
6. **First pass, whole and small,** on GitHub's machines: write `call.json` (`wide` 540, `rays` 40), push to the branch
   `claude/film`. Watch it as pictures (below), correct, and only then the final pass (`wide` 1080, `rays` 96 or more).
7. **Send it to the owner.** Say what could not be checked: nobody here can hear.

`film.yml` runs only for a change of `call.json`, and a film does not start a new build of the app. GitHub gives a public
project these machines for its own work: films of Yavaya made by hand are that; do not turn it into a service for other things.

## What makes it good

**The idea**
- The viewer watches something happen. Show the proof, then say the thing in three words, or do not say it.
- Each shot is the cause of the next. The last one answers the first: same framing, one thing changed.
- 15 to 25 seconds. The first picture already has the thing in it, and something moves in the first half second.
- One thing to look at in each picture, in a world that is built. No labels, counters, arrows, frames or progress bars.
- Every number has a source that was read, and is true of what is on the screen (a drop a second, and one does fall each second).

For the commercial, read first `docs/roadmap/COMMERCIAL-REFERENCE.md`: the effects the owner likes, and what we leave.

**When there are people in it** (a Short with actors, or drawn)
- One small scene everybody has lived, two people, one of them wrong in a funny way. No voice explaining.
- It gives one thing that is useful even to who never opens Yavaya. Yavaya comes last, for two seconds, as what the other one used.
- Said the way it is said here, in a place from here. Never a real person's story, and never a made-up user or result.

**The camera**
- Long lenses: 12 to 14 degrees for what is small, 20 to 24 for the whole. A wide lens makes it look like a toy.
- It is always moving a little, slowly, and it goes *around* things (`between` in film.ts), never through a straight line.
- Focus is a decision: `open` 0.01 to 0.02, and `sharp` on what matters. Half the shutter open (`SHUTTER`), always.
- Look at the first and the last picture of each move: nothing important cut by an edge, and room for the title from the start.

**The light**
- Dark, but never nothing: metal and chrome are only what they mirror. Give them a room (`studio()`), not more lamps.
- To say "look here", take the light away from the rest (`dim`), do not add an arrow.
- Glow is small and has a cause. Strong emission turns pink or white: keep it under about 2 and move the colour towards orange.
- Put ivory letters on the dark part of the picture. If there is none, move the camera, not the title.

**Movement**
- What arrives slows down (`ease.arrive`), what leaves speeds up (`ease.leave`), the camera does both. Titles 0.6 s in, 0.26 s out,
  words a little apart. Almost nothing fades; things come from somewhere and go somewhere.
- Nothing is ever quite still, and there is one planned silence (0.6 to 1.5 s) just before what matters.

**The sound** (`sound.py`)
- It is half of the film. One sound can be the story (the drop is the beat; when the tap is mended there is no beat).
- Real sounds have a touch, a body and a room. One key for everything with a note. Not every movement gets a sound.
- Silence before the ending. Crickets or a room tone under it, so that it is a night and not a fault.
- The desk brings it to -14 LUFS and under -1 dB by itself.

**Never:** particles, sparks, dust, confetti, floating dots, neon, purple gradients, heavy glow (docs/aether/DESIGN_STANDARD.md);
Roxi redrawn or retouched; our name typed in a font (use `sign`: the owner's own letters from the logo); invented numbers,
people or reviews; a slogan in three parts; somebody else's look, music or footage.

## Looking at a film without watching it

- A sheet with every fifth picture, in order, read like a comic: is the story clear with the sound off?
- Around every cut and every quick move, each picture. Things that jump, flash or pass through each other show only there.
- One picture of each shot at full size: noise, stains of the cleaner (OIDN), edges of titles, faces of shapes seen from close.
- `ffprobe` for size, length and sound; `ebur128` for loudness; `blackdetect` and `freezedetect` for pictures that died.

## Things that cost an hour once

- `bmesh` only exists after `import bpy`.
- A cut (`without`) keeps the matter of the tool that cuts, so walls that were cut can have their own. The quick solver
  (`MANIFOLD`) needs closed shapes; shapes with few flat sides go with `EXACT`.
- A drop that falls in a pool needs a hole in the floor under the pool, or its crater is hidden.
- In a mirror of water, waves of a tenth of a millimetre are already a lot when it is seen from the side.
- `AmbientOcclusion` and `Bevel` with one or two samples are enough: the rays of the picture average them.
- The AgX look takes colour from what is bright. Our name is laid on at the end so that its gold stays the owner's.

## Where this comes from

Read in December 2026 and taken as ideas, not code: Motionmaxxing (Apache-2.0: timings measured in real films), Cinetic (MIT:
proof before slogans), Anidoodle (Apache-2.0: a picture depends only on its number; sound in layers), Huashu Motion (MIT: many
exposures for one picture), LottieFiles motion-design-skill (MIT), Teardown and Anatomy Reveal (MIT: machines that open).
