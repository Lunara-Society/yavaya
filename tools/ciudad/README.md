# La ciudad: the picture of Granada by night

The city of the night look (`platform/public/ciudad`) is made here, in Blender: the whole picture, the pool of light
of each place, the fifteen miniatures and the parts in which they rise. What it is for and what it has to respect is
in `platform/docs/LOOK.md`.

## What is real in it, and what is not

- **Real:** the streets, blocks, squares and shore of the centre of Granada, from
  [OpenStreetMap](https://www.openstreetmap.org/copyright) (`geo/granada.json.gz`, 1 January 2027); the heights of the
  Mombacho and the hills behind, from the open [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (SRTM of NASA;
  `geo/heights.npz`). The cathedral and the municipal market are built after the real ones, by hand, without copying any photograph.
- **Real too, since the evening of 1 January 2027:** where four of the places of Yavaya stand (`view.py`). Santuario is the cathedral,
  Mercadito the municipal market, Comunidad the central park, and Trabajo an office building on the corner of the Plaza de la
  Independencia, where the real town has one. No name or sign of anybody is on it.
- **Real as well:** the names of the streets of the centre (`geo/nombres.json.gz`, from the same map, 1 January 2027). Less than half of the
  pieces of street have one there, and the others say nothing: none is guessed.
- **Changed on purpose:** the lake is nearer than it is, and the volcano is turned fourteen degrees (it was thirty), as on the maps
  that are drawn for visitors, so that the city, the lake and the volcano are seen together.
- **Imagined:** every house, and the other eleven places of Yavaya, which stand where there is room for them, off the streets. Nobody's
  business, home, car or face is in it, and no light of it is a person or a sale.

The foot of the site says it: "© colaboradores de OpenStreetMap". The data is under the
[ODbL](https://opendatacommons.org/licenses/odbl/): whoever takes `geo/granada.json.gz` or `geo/nombres.json.gz` from here takes it under that licence
too, with that credit. Nothing else comes from outside: walls, roofs, trees, cars, market, signs are all built here.

## The files

| File | What it does |
| --- | --- |
| `plan.py` | The plan: streets, blocks and water, with the distance to the lake made shorter |
| `view.py` | From where the city is seen, where each place stands in it, and where that falls in the picture. It needs no Blender: `python view.py` prints `CAMERA` and `PLACES` |
| `houses.py`, `church.py`, `green.py`, `places.py` | The houses, the cathedral, trees and palms, and the fifteen places of Yavaya |
| `kit.py`, `mats.py` | The pieces that they are all built with, and what those are made of |
| `city.py` | Puts it together, lights it and draws it |
| `model.py` | One of the fifteen places by itself, on nothing. Santuario is the cathedral of `church.py`, small |
| `look.py` | Reads the layers that Blender writes, cleans them (Intel's Open Image Denoise, inside Blender) and mixes them |
| `join.py`, `finish.py`, `lights.py`, `models.py` | From the layers to finished pictures |
| `derive.py`, `share.cjs` | From those to the files of the site, each lit window (`windows.ts`), and the picture of a shared link |
| `red.py` | The real streets along which the traffic goes, in metres, with their names (`streets.ts`). It needs no Blender |
| `day.py` | The same city by day, from the layers of `city.py … day=1`: everything in the light of the sky, and what three suns give it |
| `gente.py` | The sheet of who goes along them (`gente.avif`): cars, buses, carriages, boats and people, each drawn here from nine sides |
| `draw.yml`, `call.json` | The workflow that drew it on GitHub's machines, and its order |

## Drawing it again

```bash
pip install bpy==5.3.1 shapely==2.2.0 scipy pillow openexr   # Blender as a Python module
python city.py out.png 960 682 24                      # a quick look: a few minutes
```

The whole picture (3840 × 2726) takes some five hours of one of GitHub's machines. Cut in twenty pieces, with the places and the
miniatures beside it, everything was ready in 37 minutes (1 January 2027): copy `draw.yml` to `.github/workflows/` in a branch that is not published, say in `call.json` what is
wanted, push, and download the run's files. Then:

```bash
python join.py run city.npz && python finish.py city.npz out/city.png
python lights.py run out/lights && python models.py run out/models
python derive.py out ../../platform/public/ciudad
node share.cjs out/share-base.png
```

By day it takes eight minutes on one machine with four processors, because there are no lamps:

```bash
python city.py day.exr 3200 2272 52 day=1 && python day.py day.exr out
python derive.py out ../../platform/public/ciudad day
```

Afterwards `platform/tests/unit/ciudad.test.ts` checks that every file is there, how much each one weighs and that the page knows
their sizes, and the numbers that `view.py` prints go into `places.ts`; `derive.py` and `red.py` write `windows.ts` and `streets.ts` themselves. The names over the
roofs (`label`) are put by hand: none may hide another, the cathedral or the market.

**To move a place:** change it in `SITES` (`view.py`), in metres from 11.9299 N 85.9537 W, between the park and the cathedral (x to the east, y to the
north), and draw again. It has to be inside a block and off the streets; `plan.py` knows both.

## Three rules that the pages lean on

- The picture is dark at the top and where the box lies over it, and no letter stands on a lit part of it: names have their
  own dark paper.
- Light means something: gold is Yavaya and mint is what can be touched. What is lit in the city itself is lit as a town is,
  by lamps and windows. The streets had a mint line along their kerbs; the owner asked whether it was needed, and it was not.
- The still picture is the city. What moves (`platform/src/ui/ciudad/engine.ts`) is laid over it and may never be needed.
