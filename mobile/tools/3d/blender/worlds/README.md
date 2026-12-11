# The sixteen worlds, built in Blender (AX-D085)

Each district of Yavaya has a miniature world that stands on a black stone pedestal on the
home screen. Since 0.15 they are modelled in Blender from Python scripts in this folder, packed
into TypeScript by `tools/3d/pack-worlds.mjs`, and drawn by `packedWorld` in
`src/nexus/world/dioramas.ts`.

## Direction: Central America, tomorrow

All of Central America, not one country: Guatemala, Belize, Honduras, El Salvador, Nicaragua,
Costa Rica and Panama each give the worlds their landmarks. Each world is that place a little
in the future: the tradition kept (colonial stucco, terracotta, Maya stone, volcanoes, ceibas,
woven colour) and the future built in as architecture (white tensile sails, garden towers,
solar glass, maglev lines, drone pads, wind, clean water, electric vehicles).

It should read as a luxury architect's presentation model, never a toy:

- **One hero** per world: a landmark with a strong silhouette, readable from the home ring
  where the world is small. Then a ring of supporting buildings, then fine detail that
  rewards the close look (people, lamps, planters, benches, produce, signs).
- **Fill the hexagon.** No large empty floor. The ground itself is designed: paving, gardens,
  water, paths, a stone rim. Grass and gardens soften the edge.
- **Calm palette, one accent.** The kit's palette is warm and natural; the world's accent
  colour (below) appears in a few places only.
- **Height at the back, openness at the front.** The viewer looks from the front (-y), a
  little above. Tall things stand at the back and sides so they never hide the middle.
- **Life, quietly.** One to three moving parts: a drone or a bird circling, a turbine or gear
  turning, a flag or a boat. Warm light only from windows and lamps (`lit=True`).

`docs/aether/DESIGN_STANDARD.md` holds: no particles, sparks, embers, fireflies, dust, glitter,
confetti, snow or fireworks; no floating or glowing dots, decorative circles or constant
pulsing; no neon, no excessive glow, no purple gradients, no random glowing borders. A lamp is
a lamp; a lit window is a window. Nothing floats without a reason (a drone, a bird).

## Space and rules

- Blender metres, z up. `k.hexbase(...)` lays the ground: a hexagon of circumradius 0.97,
  corners on +y (back) and -y (front), flat sides on left and right. Its half-width at y = 0
  is 0.84; at y = ±0.6 it is about 0.64; at y = ±0.75 about 0.38. `k.hexpoints(r)` gives a
  matching hexagon outline for paving and gardens.
- Nothing past radius 0.97 except orbiting parts; top under 0.95; under 8000 triangles outside
  December (`export` warns; it refuses more than 10000).
- Fronts face -y. The `-close.png` preview is the three-quarter view the close look uses.
- Moving and lit parts: see the notes at the top of `wkit.py`. December-only pieces use
  `part="december"` (only Mercadito, Comunidad, Barrio and Santuario have them; Campo must not).
- Use the kit's helpers and palette; a world may define its own helpers in its own script.

Run a world: `<blender python> <id>.py -- <out folder>` writes `<id>.json`, `<id>.png` and
`<id>-close.png`. Pack them all: `node tools/3d/pack-worlds.mjs <out folder>`.

## The worlds

| id | country, place | the hero and the story | accent |
|---|---|---|---|
| mercadito | Guatemala, Chichicastenango | stalls under white sails, Santo Tomás on its steps, a garden tower, the ceiba | #3FD69B |
| yavayago | Honduras, a logistics hub | the YAVAYA depot of tomorrow, the loop road Roxi rides, parcel lockers, a drone tower | #FF8C4A |
| services | El Salvador, Suchitoto | a makers' workshop with open doors, gears turning, a robot arm, a service van | #6FB2FF |
| work | Panama, Panama City | towers on the bay, one twisting, lit windows, a crane at work, the bay walk | #EBC062 |
| community | Nicaragua, Granada | the plaza with its bandstand and fountain, the yellow cathedral, neighbours | #F27DA9 |
| sanctuary | Honduras, Comayagua | the white cathedral with its clock tower, candles at the door, a quiet garden | #F4E9CF |
| animals | Costa Rica, the cloud forest | a meadow with a dog house and pond, a vet pavilion, macaws circling, a sloth | #9DDB63 |
| violeta | El Salvador, Lake Coatepeque | a protected garden under a lattice dome by the crater lake, lotus, jacarandas | #B48CE0 |
| hogar | Costa Rica, tropical modern | a house building itself: finished wing, timber frame, a module being lifted in | #D9A27E |
| movilidad | Panama, the Canal | a lock with a ship, the arch bridge, a maglev line, an electric bus at the light | #4FD4F0 |
| salud | Belize, the Caribbean coast | a clinic on a white veranda, a healing garden, a medical drone pad, the sea | #8CEFD6 |
| aprender | Honduras, Copán | a library of tomorrow beside the Maya stelae and the glyph stairway, children | #FF7584 |
| negocios | Costa Rica, San José | the Teatro Nacional's columns and gold, a glass hub beside it, a plaza | #A9BDD3 |
| campo | Nicaragua, Ometepe | the twin volcanoes, coffee terraces, crop rows, a finca, a turbine | #DDE07A |
| barrio | Guatemala, Antigua | the street to the yellow Santa Catalina arch, coloured houses, Volcán de Agua | #E58BEA |
| diaspora | Belize, the cayes | a terminal on the sea with a turning gold globe, a plane, a pier and a boat | #4FAFA3 |
