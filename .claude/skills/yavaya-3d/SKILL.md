---
name: yavaya-3d
description: Build or improve a 3D model, scene or machine for the Yavaya app or its films, so that it looks real up close and still runs on a cheap phone. Use for any new 3D object, material, light, cutaway, or when something in 3D looks fake.
---

# 3D in Yavaya

One model, two lives: in the app (`app-next/src/engine/`, on a phone that costs 80 dollars) and in films
(`app-next/tools/studio/`, with real light). Build it once, in numbers, and both are the same thing.

## Before the first shape

1. **Look at the real one.** A photo, a cut drawing from a manual, a repair video. A machine made up from a sentence always comes
   out generic. Write down its real sizes first; everything else is a part of them.
2. **Say what it does,** in one line, and which piece does it. That piece is the hero: it moves, it is cut open, it gets the light.
3. **One number drives it.** Water level, angle of the handle, how open: every piece takes its place from that (`make(bench)` in
   the machine's file). Nothing is moved by hand, so the app, the sketch and the film cannot disagree.

## Building (`forge.ts`)

- Turned things on the lathe (`turned`), bent things as pipes, what was poured as ribs under a skin. Almost any object of a house
  is these three.
- No real edge is sharp. In films `finish.fine` rounds each one by itself; in the app, give the profile one more point.
- Nuts have six flat sides (`turned(…, 6)`), threads are V-shaped, castings are thicker where they join. These three details are
  what tells a real thing from a toy.
- If two pieces run into each other, change a number. Never hide it with the camera.
- Every piece casts with its own part number, so that it can be lit, chosen and taken off alone.

## Matter

- Metal has almost no colour of its own: it is what it mirrors, plus how rough it is. Vary the roughness, not the colour.
- Old things are darker in their corners and shinier where hands touch. That one rule is most of "real".
- The eye reads a surface at three sizes: the shape, the wear, the grain. If one is missing it looks like plastic.
- Water is seen by what it bends and what shines on it, not by blue.
- Rubber, enamel, chrome, brass, steel and cut metal are ready: `film.py` for films, tint, gloss and metal in `forge` for the app.

## Light

- `studioLight.ts` is the studio, the same lamps in both: a long warm one from the upper left, one behind that draws the edge, a
  cool strip on the right, a wall behind whoever looks. Judge a model only under it.
- If it looks flat, turn it until an edge catches the lamp behind. If metal looks black, it has nothing to mirror.
- Contact shadows always. What does not touch the floor does not weigh anything.

## Opening it

- Cut with the blade (`shell`, `section`), and give the walls that were cut their own look: strokes, and a bright edge.
- For films the metal has to be solid and hollow at once: `blender/solids.ts` says what is poured, what is drilled out of it, and
  where water stands. Blender melts the poured shapes into one casting with round joints.
- Take it apart in the order a hand would, along the axis each piece really comes off by, and keep them in line.

## Checking

- `tools/scene-check/check.mjs` draws it here; read `tools/scene-check/inside.mjs` for a plan. Look from the front, the side, above
  and very close, and at each state it can be in. Then the film camera, closer still: what survives there is good.
- Compare with the photo of the real one, side by side.
- On the phone: it has to hold its speed (`Too slow` in the phone check's log says when it does not), stand still for whoever asked
  for less movement, and have a flat picture for phones without 3D.

## Adding a machine

`docs/hogar/INSIDE.md` says how, step by step. Then `tools/studio/stages.ts` so that it can be filmed, and `blender/solids.ts` if
it will be cut open in a film. No advice about gas, water, electricity or health without a source that was read.

Ideas taken from Teardown and Anatomy Reveal (MIT) and img2threejs (Apache-2.0); no code of theirs is here.
