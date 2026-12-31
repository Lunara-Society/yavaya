# La calle: the pictures of "la plaza"

The fifteen painted houses, their walls, the things of every day, the sky, the volcano and Roxi's window
(`platform/public/calle`) are made here, in Blender, by daylight. What they are for and what they have to
respect is in `platform/docs/LOOK.md`.

They are pictures of a street that does not exist, and the site says so in its foot. No real place, brand,
advert or person is in them. Roxi's window has no Roxi in it: her opening is transparent, and the page puts
her approved portrait behind it (`platform/src/ui/plaza/window.tsx`).

## Where the pieces come from

Everything that is not built in `kit.py` comes from [Poly Haven](https://polyhaven.com), which gives its
models, textures and skies away under CC0: plasters, planks, clay tiles and pavements; fruit, crates, sacks,
plants, chairs, a wheelchair, tools. `kit.py` downloads each one the first time and keeps
it in `cache/` (not in the repository). The doors, roofs, boards, the bus stop, the papers, the maize and the
beans are built here from nothing.

## Making them again

```bash
pip install bpy                                         # Blender as a Python module
python doors.py mercadito closed out.png 1040 1600 96   # a house: closed | open | still (the wall of its page), and -night after any of them
python things.py turno out.png 720 64                   # one thing of every day
python sky.py day out.png 2400 1000 64                  # the sky and the volcano far behind
python window.py day out.png 1800 710 96                # Roxi's window: day | night
node derive.mjs <folder with the pictures>              # cuts, shrinks and writes platform/public/calle (AVIF and WebP)
```

A house takes minutes on an ordinary computer, by day and by night: the last time (31 December 2026) they were
made on GitHub's machines, with a workflow that was taken away afterwards.

Three rules that the pages lean on:

- The sun is at the upper left. Shadows fall to the lower right, in the pictures and in the CSS.
- The board over each door is empty: its name is written by the page, so that it can be read, translated and
  searched. The colour of the board in the sun is `BOARD_COLOUR` in `platform/src/ui/plaza/houses.ts`.
- `sign`, `wall` and `night` of each house are in that same file, and a test checks that letters read on them.
