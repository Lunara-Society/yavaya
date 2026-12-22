# "Por dentro": the toilet, the tap and the gas cylinder

Tool `inside`, in Hogar. Addresses: `/app/hogar/inside`, `?with=toilet|tap|gas`, a guide (`?with=flapper`), a step of it (`?with=dye.3`),
or a page of its own (`?with=drops|weigh|smell`). Everything stays on the phone.

The idea comes from two free skills seen in a video the owner sent on 22 December 2026: **Teardown** and **Anatomy Reveal** (both MIT).
From them we took the principles, not code: a machine that works and can be taken apart, one thing at a time that drives it, true
proportions, and the piece that matters is the one that moves. The look, the engine and the words are ours.

## Rule

**No advice is added or changed without a source that was read.** With gas there is one more: we show how to find a leak and what to do
then, never how to repair it.

## Where each thing comes from (read on 22 December 2026)

| What we say | Source |
|---|---|
| Names of the toilet's pieces; dye test, 15 minutes, do not flush; close the valve clockwise, flush, clean the seat, take the old flapper to the shop; streaks on the finger mean a dead flapper; water half to one inch under the mouth of the tube; screw on the arm or clip on the tube; chain neither short nor long; tighten the nut of the handle; low water, weak flush | City of Portland Water Bureau, "Cómo encontrar y reparar una fuga en el inodoro" (portland.gov/es/water/water-efficiency-programs/fixatoiletleakespanol) and its English page |
| Flapper at least every 5 years; a worn flapper loses thousands of gallons a year; flush after the dye test; old washers are the usual cause of a dripping tap | US EPA WaterSense, "Fix a Leak Week" (epa.gov/watersense/fix-leak-week) |
| "Sapito, sapo, sello"; a cracked float fills with water and no longer floats | Profeco, told by Infobae México, 30 September 2023 |
| Lift the float: if the water stops, adjust or change it; if not, the inlet valve is at fault | California Water Service (es.calwater.com/help/how-to-check-for-toilet-leaks) |
| Coffee instead of food colouring | City of Mountain Home, "Toilet leaks" |
| Changing the washer, every step and tool: close, open fully, cap, screw, handle, nut while holding the arm, stem, brass screw, same washer, put back with the tap open; if it still drips the seat is worn and a plumber evens it; do not shut a tap too hard. Also: a pierced float; dye in the tank | Banco Interamericano de Desarrollo, *Manual para la construcción y mantenimiento de vivienda en barrios populares de Tegucigalpa*, pages 60 to 63 |
| Water by the handle: with the water on, tighten the nut a quarter turn, then an eighth; do not force it | Van Franey Plumbing, "Llave de manguera exterior que gotea" |
| No own stop valve: close the one of the whole house | Milenio, 14 July 2026 |
| A drop is a quarter of a millilitre, 4,000 to the litre | US Geological Survey, Water Science School (water.usgs.gov/edu/activity-drip.html). EPA counts bigger drops, so ours is the lower figure |
| Gas: upright, ventilated, away from the stove and sockets; refuse it with a leak, without its seal or in bad shape; only trained people repair it; hose and regulator every 2 years, clamps on both ends; soapy water on regulator and hose after connecting; heavier than air; smell: open, light nothing, no switches, fire brigade | Instituto Nicaragüense de Energía, *Guía de prevención: manejo seguro del GLP* (ine.gob.ni) |
| Regulator every year; shut its lever when leaving; no garden hose; no knife on the seal, it can pierce the rubber; never look for a leak with a match; no phone inside | Tropigas El Salvador (grupotropigas.com.sv/Seguridad) |
| Change it with the valve shut and no flame near; all out; do not touch switches | Zeta Gas Guatemala (grupozetagas.com.gt/seguridad-en-casa) |
| Close the supply when it smells | Cuerpo de Bomberos de El Salvador, told by TCS, 20 November 2026 |
| Weight minus tare is the gas; 25 lb are 11,340 g and may lack 150 g | ACODECO Panamá, told by Telemetro, 9 August 2026 |
| Check the seal and that the amount is what was paid; complaints: DIACO 1550 | Ministerio de Energía y Minas de Guatemala, 18 November 2026 |
| Complaints: 910 (El Salvador), 2277-4040 (Nicaragua, INE) | Diario El Salvador, 12 March 2022; the INE guide |

Ours, and only a judgement: up to one pound missing is told as "may be the scale", because the scales of shops and houses are not exact.
The cylinder is drawn four fifths full when full: that is how they are filled, and it is only the drawing.

## How it is built

- `src/engine/insideScene.ts` is the stage for any machine: studio, black glass, the blade that cuts, taking apart, what a finger touches,
  light on what is wrong. `insideToilet.ts`, `insideTap.ts`, `insideGas.ts` are the machines. `insideWater.ts` is water, drops, foam, chain.
- `src/inside/insideFacts.ts` knows where one is in a guide and does the sums, with tests. The words and the guides are data in
  `src/words/inside.ts`: each step says what changes in the machine (`pose`), what is seen close (`part`) and what gives off light (`glow`).
- To look at it: `tools/scene-check/inside.mjs` (`WHAT=toilet|tap|gas`) and `tools/screen-check/inside.mjs`.

## Adding another machine (a fan, a stove burner, a water pump, a lock)

1. **Read first.** Find a source from here or from an official body for how it fails and how it is mended. No source, no guide.
2. **Real proportions.** Write down the measures; one unit is about its height. Pieces are built in the place they have when all is put
   together, and `make` says how far each one is from there. A piece that turns, turns around its real hinge (`swing`).
3. **It has to work.** One or two numbers in `rest` drive everything else: water rises because the valve is open, not because it was
   told to. Test with `run` that it does what the real one does.
4. **The cut.** `blade` says where it stops; `section` draws what was cut with `cutWall` (gold edge, slanted strokes) and what is inside.
   Shells that are cut carry `shell: true`. What is inside must be seen at first sight.
5. **Apart.** Pieces leave along the way they are really taken out, in order, and none covers another. Its `apart` seat leaves a quarter
   of the view free on each side for the names.
6. **Seats.** One for each part, close enough that it fills a third of the view.
7. **Words, then guides.** One action per step, in the order of the source; water or gas is shut before anything comes off (there is a test).
8. Dividing by `dt`? The first frame of a phone can last nothing.
