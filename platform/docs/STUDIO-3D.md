# Yavaya Estudio 3D

Our own 3D studio, for everybody. The owner's words, 24 December 2026: "Open
our 3D Studio for everyone. Do not open Muse 2 for anyone. Just our own 3D
rendering so people can create something, ads etc. $2 per month. To access it".
The same day, before it opened, he changed the price: "instead of $2 we will do
$5".

`/estudio/3d`. A member chooses a set, puts their photos and their words, and
gets a video (or a picture) ready to post.

## It is made on the member's telephone

Before, "our 3D studio" was a program that we ran from the code
(`app-next/tools/studio`): slow, with Blender, and for us alone. This one is
the same idea made small enough for a telephone:

- **The camera** (`src/ui/estudio3d/lens.ts`). Each picture is 10 or 28
  exposures (96 for a still) laid over each other in light. At each one the
  shutter, the lens, every lamp and the sky are a little elsewhere. What comes
  out has soft shadows, depth and motion, as if the light had been traced.
- **The sets** (`src/ui/estudio3d/sets/`): billboard, letters, photos on a
  table, showcase, parcel, bag, jar and bottle. Every surface is arithmetic
  (`matter.ts`); there is nothing to download but our letters' outlines
  (`public/estudio/letters.json`, made by `tools/estudio/letters.py`).
- **The sound** (`music.ts`): three tunes of ours, played by the telephone, and
  the member's own voice if they record it.
- **The file** (`make.ts`): H.264 and AAC in an MP4, written by the browser's
  own encoder with `mediabunny` (MPL-2.0).

So it costs us nothing per video, there are no credits, and **photos, voice
and video never reach us**. The page says so, and it has to stay true.

## Who gets in

`src/server/domains/studio-3d/pass.ts`:

- **The founder and the team** (whoever holds a role other than member): free.
- **Everybody else**: US$5 a month (`src/config/studio-3d.ts`), by card on
  Stripe's page. It renews by itself; stopping keeps it to the end of what was
  paid. Renewals are learned by the `film-studio` job. A deleted account stops
  its pass at Stripe.
- With Stripe's test keys only an administrator can take it.
- **Never sold in the app from Google Play**: `/estudio` is in `SHOPS`
  (`STORE-VISIT.md`).

**It does not open Muse** or any other outside engine. Those are another door
(`film-studio/access.ts`, `/estudio` and `/admin/estudio`), still the
founder's alone; whoever opens `/estudio` without being him is brought here.

What Stripe keeps of each US$5 is 48 to 61 cents (its prices of December 2026:
2.9 % + 30 cents, 0.7 % for renewals, and for a card from another country
1.5 % more, with 1 % if the currency is changed), so US$4.39 to US$4.52 is
left. One payment for a whole year would leave more, because 30 cents of each
charge are fixed. That is the owner's to decide.

## What it needs

WebGL 2 with half-float buffers, and a browser that can write video (Chrome,
Edge, Safari 26; Safari from 16.4 without sound is not enough). Without them
the page says so. Where there is no AAC encoder (Chrome on Linux, Firefox) the
sound is Opus, which WhatsApp may not read: the page says that too.

**Not measured on real telephones yet.** Here it was only run without a
graphics card. The page works out how long is left from the first pictures.

## Adding a set

1. A file in `sets/` that gives back a `Stage`: the scene, what happens at each
   second, where the camera is, its lamps and what is heard.
2. Its key in `SET_KEYS` and `SET_OF`, its words in `src/i18n/studio-3d/`, and
   its picture in `public/estudio/`.
3. Everything a function of the second, never of a clock: the exposures of a
   picture have to agree with each other.
