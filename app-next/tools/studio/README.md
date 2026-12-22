# The film studio

Films of Yavaya, from our own 3D scenes, with real light and our own sound. How to make a good one, step by step:
`.claude/skills/yavaya-film/SKILL.md`, at the root of the project. Nothing in this folder ships with the app.

| File | What it does |
|---|---|
| `films/*.ts` | The films: shots, titles, sounds |
| `film.ts` | What a film is made of, and how a camera moves |
| `shoot.mjs` | Sketches a film, writes its score, and puts it together |
| `set.ts` | The quick camera, in a browser, and the titles |
| `blender/film.py` | The big camera: matter, light, water, and the pictures |
| `blender/cast.ts`, `solids.ts` | Carry a machine of the app into Blender, finer and solid |
| `sound.py` | Plays the drops, the marimba, the metal and the night, and masters them |
| `call.json` | What GitHub's machines film next (`.github/workflows/film.yml`) |

```bash
export ESBUILD=<where esbuild is>            # from app-next; Playwright's Chromium and ffmpeg too
node tools/studio/shoot.mjs gota out --draft          # the whole film, sketched, in a minute
node tools/studio/shoot.mjs gota out --score          # where everything is at each picture
node tools/studio/blender/cast.ts tap out/cast/tap    # the tap, finely finished
python tools/studio/blender/film.py out/score.json out/cast out/big 45,130,300 --wide 432 --rays 32   # pip install bpy
node tools/studio/shoot.mjs gota out --over out/big   # titles and sound over the pictures of the big camera
```

## Films

- **La gota** (`gota`, 22 s, upright): a tap drips at night, once a second, and the drop is the beat of the music. It opens, comes
  apart, gets a new washer, and there is silence. 21 litres a day: 86,400 drops, 4,000 to the litre (US Geological Survey; see
  `docs/hogar/INSIDE.md`). A sample for the owner, 22 December 2026: not published.
