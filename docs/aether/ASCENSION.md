# Operation Maximum Ascension: what is built (app 0.10.0)

The owner's directive "YAVAYA OMNI — Operation Maximum Ascension" asks to push
the app to the limit of free, commercially usable, open-source and browser
technology, without waiting for Unreal, MetaHuman, NVIDIA ACE or the Roxi
Engine. This page records what was audited, what was chosen and why, what is
built, and what is not, with the states `platform/CLAUDE.md` requires.
Delivered on 5 December 2026.

## 01. Technology audit

Checked on the npm registry on 5 December 2026. A licence was read from the
package itself; "needs WebAssembly" was checked against the phone's engine.

**The deciding fact.** The app runs on Hermes (Expo SDK 58, React Native
0.88). Hermes has no WebAssembly. Every library whose fast path is
WebAssembly (physics, navigation meshes, compressed-texture and mesh
decoders, Gaussian splats, on-device speech models through ONNX in
JavaScript) cannot run inside the app as it is built today. Native modules
that would bring these back need a new Android build, and the free Expo
plan's builds for December are used up (they reset on 1 January 2027).

| Technology | Version | Licence | Verdict | Why |
|---|---|---|---|---|
| three.js | 0.187.0 | MIT | IN USE | Already the room's engine |
| react-three-fiber | 9.8.2 | MIT | IN USE | Already draws the room |
| GLSL (our own shaders) | — | ours | IN USE, EXTENDED | Atmosphere, light shaft, burst and the new glass are written here (below) |
| Drei | 10.7.9 | MIT | NOT ADDED | Its useful parts for us (environment maps, text, loaders) either need the DOM or duplicate what we wrote; it would add weight for little |
| postprocessing / @react-three/postprocessing | 6.39.6 / 3.2.2 | Zlib / MIT | DEFERRED | Full-screen passes (bloom, depth of field) cost a mid-range phone more than the room's whole budget; we get glow from additive materials instead. Revisit after real frame times on the Samsung |
| Lygia | 1.4.1 | Prosperity + Patron | REJECTED | Not free for commercial use. Must not be copied into the app |
| WebGPU / TSL / WGSL | — | — | DEFERRED | expo-gl is WebGL2 only. A WebGPU path needs `react-native-wgpu` (MIT, native), so a new build |
| PlayCanvas / SuperSplat | 2.24.3 | MIT | REJECTED | A second 3D engine next to three.js; the directive forbids redundant engines |
| Spark (Gaussian splats) | 2.4.0 | MIT | DEFERRED | Needs WebAssembly and workers |
| Rapier physics | 0.21.0 | Apache-2.0 | DEFERRED | WebAssembly. Our spring engine (`gravity.ts`, `motion.ts`) already covers what the room needs |
| cannon-es | 0.20.0 | MIT | NOT ADDED | Pure JavaScript and would run, but nothing in the room needs rigid-body physics today |
| Yuka | 0.7.8 | MIT | NOT ADDED | Steering agents; the worlds' walkers are deterministic paths, which is what we want |
| Recast navigation | 0.44.0 | MIT | DEFERRED | WebAssembly |
| XState / Zustand | 5.33.4 / 5.1.0 | MIT | NOT ADDED | Redundant: Roxi's behaviour, the choreography and the governor are pure, tested state machines already |
| three-vrm | 3.6.1 | MIT | NOT ADDED | VRM is an anime-avatar format; Roxi's body will come as glTF from MetaHuman or Blender |
| MediaPipe tasks | 1.3.0 | Apache-2.0 | DEFERRED | WebAssembly; also not needed for an app that never films the member |
| Mesh2Motion | — | MIT code, CC0 animations | USABLE AS A TOOL | Its free animations can be retargeted onto a rigged Roxi in Blender; nothing to install in the app |
| Mixamo | — | free commercial use | USABLE AS A TOOL | Animations may be used in a product; the raw files may not be redistributed, so they stay out of the repository |
| FreeMoCap | — | AGPL-3.0 | OFFLINE TOOL ONLY | Never linked into the app; its recorded motion (our data) can be used |
| glTF Transform | 4.5.1 | MIT | IN USE (build time) | `tools/avatar/optimize.mjs`: makes a body phone-ready (below) |
| meshoptimizer / Draco / KTX2 | 1.3.0 / 1.5.9 / — | MIT / Apache-2.0 | DEFERRED for the phone | Their decoders are WebAssembly. We use KHR_mesh_quantization instead, which three.js reads with no decoder |
| ONNX Runtime (React Native) | 1.24.3 | MIT | DEFERRED | Native module: next build |
| whisper.rn (Whisper.cpp) | 0.7.4 | MIT | DEFERRED | Native module: next build. On-device speech-to-text would make listening free |
| kokoro-js / Kokoro-82M | 1.2.1 | Apache-2.0 | DEFERRED | On-device voice; needs ONNX, so the next build. Roxi's voice stays the ElevenLabs agent until the owner chooses |

Every package added was checked before install for code that runs at install
time (Kenwea notary: none for the three glTF Transform packages).

## 02. Visual evolution (3D room)

| Capability | State | Where |
|---|---|---|
| Ultra-thin optical glass: edges bright and the centre clear (a thin Schlick edge), a studio reflection, the key light's highlight, and a faint thin-film colour | REAL | `nexus/world/vitrine.ts` |
| Photonic motes: up to 1,800 points of champagne light drifting through the room, moved entirely on the GPU | REAL | `nexus/world/atmosphere.ts` |
| Atmospheric depth: fog that swallows the far side of the ring | REAL | `nexus/NexusWorld.tsx` |
| Reactive light: the key light takes on the focused civilization's colour; a light shaft falls on the world in front of Roxi | REAL | `world/scene.ts` `ascend` |
| Reconstruction burst: when a world opens, light streams out of its glass and rises | REAL | `atmosphere.ts`, `scene.ts` |
| Cinematic transition: the camera pushes in and narrows a little while a world reconstructs | REAL | `scene.ts` |
| Light in her palm on the world she presents | REAL | `scene.ts` |
| Volumetric ray-marched light, screen-space reflections, bloom | NOT IMPLEMENTED: too costly for a mid-range phone with no measured frame times yet | — |

Checked in headless Chromium (SwiftShader) with the real gravity world and
all fifteen civilizations: the glass, motes, fog and shaft render, and the
room's Roxi renders pixel for pixel as before the avatar change. A phone's
real frame times could not be measured here (no device, no emulator).

## 06. Adaptive quality and thermal care

| Capability | State | Where |
|---|---|---|
| Three quality tiers (pixel ratio 2 / 1.5 / 1, 1,800 / 900 / 300 motes, shaft on or off) | REAL | `nexus/world/governor.ts` |
| Judged by the slow end of each 90-frame window (90th percentile), not the average | REAL | `governor.ts` (tested) |
| Steps down after two slow windows; up only after eight easy ones and a 20 s cool-down | REAL | tested |
| Thermal guard: after two step-downs in a session, the ceiling stays down until the app restarts | REAL | tested |
| Pauses (app in the background, a hitch over 250 ms) never count as slow drawing | REAL | tested |
| A phone already proven on this version starts high; a new one starts in the middle | REAL | `startTier`, `guard.ts` |
| Actual frame rates on the owner's Samsung | NOT MEASURED: no device or emulator reachable from here | — |

## 03. Roxi's interchangeable body

| Capability | State | Where |
|---|---|---|
| One avatar interface between the room and her body: place her (feet, height, opacity, materialise) and drive her (act, state of mind, clock) | REAL | `mobile/src/roxi/avatar/adapter.ts` |
| Her photograph is now one avatar behind that interface; the room no longer knows it is a photograph | REAL, unchanged on screen (pixel-identical render) | `roxi/avatar/puppet.ts` |
| A rigged glTF body (MetaHuman, Blender or Unreal export): each of her acts plays its clip, changes of act blend over 0.35 s, her gaze is added on top (head leads, body follows, nods, head lowered while examining), and the rig's own axes come from the manifest | REAL in tests and in Chromium; NOT ON THE PHONE (no rigged Roxi exists yet) | `roxi/avatar/skeletal.ts` |
| Which body appears is data: a manifest per body with its file, height, clip names per act, head bone and axes | REAL | `roxi/avatar/manifest.ts` |
| Identity lock in code: the home shows only a definitive body, and a 3D body can only be definitive with the owner's approval date; interim and test bodies are for previews | REAL (tested) | `manifest.ts` `avatarFor` |
| Her act reaches the 3D room each frame, so a rigged body knows what she is doing | REAL | `nexus/world/snap.ts`, `NexusStage.tsx` |
| Asset gate: refuses files that need a decoder the phone cannot run, quantizes geometry, checks the manifest's bone and clip names and the phone budget (60,000 triangles, 2,048 px textures) | REAL (build-time tool) | `tools/avatar/optimize.mjs` |
| Proven end to end with a neutral grey test mannequin made in Blender 4.5 (deliberately not Roxi): loaded through three.js's glTF loader, driven by the app's own code in four of her states; the optimised file (49% smaller) behaves identically | REAL (Chromium) | `tools/avatar/` |
| Loading a textured glTF on the phone | NOT VERIFIED: the phone decodes pictures only as PNG or JPEG (AX-D052) and the loader path has not run on the device | — |
| The rigged Roxi herself (face, hair, jacket with feathered shoulders, exact proportions) | BLOCKED: needs the digital-human route the owner has not yet approved (AX-D051; `OMNIS_II_IV.md`) | — |

Swapping her body later means: run the file through `optimize.mjs`, check it
with `tools/avatar/check`, add one manifest entry as `interim`, then mark it
`definitive` with the owner's approval date. The room, her behaviour and
Roxi Core do not change.

## 04 and 05. Districts and intelligence

The fifteen living worlds, Roxi's presenting and summoning, real activity and
the deterministic Roxi Core shipped in 0.9.0 and 0.9.1 (`OMNIS_II_IV.md`).
This release adds the atmosphere and light around them; no paid AI was added.

## Next native build (from 1 January 2027, or earlier with the owner's approval of Expo Starter)

1. `whisper.rn` for free on-device listening, and `onnxruntime-react-native` with Kokoro for an optional on-device voice: measured on the Samsung before any default changes.
2. `react-native-wgpu` only if real frame times show WebGL2 is the limit.
3. Measure the room's frame times on the Samsung (owed since AX-D029) and tune the governor's tiers to them.

## 0.10.1: less on the floor

The owner asked to remove the squares and rectangles and the dripping particles (AX-D066). Gone: the product boxes and floor plan projected on the floor, the Atlas floor's grid lines, the faint tiles below the floor, and the photonic threads (the dashes that ran down to Roxi's feet). The gold rings, the 3D motes and the small 2D lights stay.

## 0.10.2: glass miniatures

Chosen by the owner from a screen recording (AX-D067). The world cases are dark obsidian glass with a very fine champagne edge, no gold or orange outlines, and a warm pool of light inside. Every world has soft shadows under what stands on its ground and warm light from above, baked into the models (no per-frame cost). Servicios is now a real workshop; Negocios and Aprender gained a street and a schoolyard. The 2D fallback pictures of the worlds are unchanged.

## 0.10.3: Roxi presents the world

From the owner's second recording (AX-D068). The beige wedge between Roxi's legs is gone (the light shaft is removed and the wall behind her legs is shadowed), and so is the web of lines on the floor. The world in front rests between her hands, smaller, and the worlds behind stand in smokier glass. The "LO NUEVO" preview says plainly when a district has no posts yet and offers its publish page. The room follows the clock: golden mornings, warm evenings, glowing windows at night. The background's gold light bars are softer.

## 0.10.4: look inside, December

Every idea from the owner's third list except live weather (AX-D069). Tapping the world in front glides the camera into it, with a gold "Abrir" button; December brings trees, lights and lanterns, and fireworks at New Year's midnight; worlds hop and glow when a real new post arrives; the greeting follows the clock and Roxi nods; her edges take the colour of the world she holds; Diáspora, Salud, Trabajo and Animales gained detail; the front name is in gold Cinzel; the floor pool takes the world's colour.

## 0.10.5: two fixes from the owner's fourth recording

The owner's recording showed a tap that opened Mercadito instead of looking inside, then the 3D room coming back empty and falling to 2D (AX-D070). The tap landed while the swiped loop was still settling, when no world was "in focus" yet, so it went down the old "bring it forward, then open it" path. Now the world rising into place counts as the one in front (`gravity.ts` `frontNow`, tested), and a world called forward from the back is looked into instead of opened. For the empty room: the phone no longer changes the 3D view's pixel ratio (the suspected cause; react-three-fiber notes expo-gl draws only at the screen's own ratio), the first pixel check waits the length of the entry even when coming back (tested), and an empty room is closed and opened once more before the home falls back to 2D. Whether the empty room is fixed can only be confirmed on the phone.

## 0.10.6: one home, one 3D room

The owner reported that the 3D room lasts a short while, then the home turns 2D and stays 2D (AX-D071). Every recording agrees: the first 3D view of a run always draws, and every later one (coming back from a district, and 0.10.5's retry) draws nothing. Instead of guessing further at the phone's graphics driver, the app now never opens a second view. The scene host keeps one home mounted at the bottom for the whole run. Opening a place fades that same home out with its room still drawing, then rests it hidden and paused (no drawing, no animation, no checks). Coming back fades the same home in, already whole: the world that opened is back in its place (`gravity.ts` `comeBack`, tested). Checked in a browser build: three trips into Mercadito and back, plus Buscar and Atlas, kept the same 3D view every time, with no fallback and no errors. Roxi's "take me to" still opens the world she brings forward.

## 0.10.7: a calmer, bigger room

The owner approved the whole visual list proposed after the 0.10.6 recording (AX-D072). The light bars are fewer and softer and warmer; the sparks are a third of what they were; the neon rings on the floor are gone, so the studio's dark mirror floor shows; the gold corner brackets and the dashed circle are gone; the globe is champagne gold. The world in Roxi's hands is about one and a half times bigger and starts turning after a moment; the nearest worlds are larger and named, the ones behind are smaller, darker and unnamed. Roxi stands on the floor: a soft contact shadow under her boots, a clearer reflection, and her colours take a little of the room's light. Names no longer clip or run into the tagline: the front name shrinks to fit one line with its tagline under it, and the small names are quiet champagne capitals. Atlas reads "1 tienda", not "1 tiendas". Nexus, Atlas and Directo are now a slim switch under the YAVAYA wordmark, so only the app's bar is left at the bottom. Not done: a true blur of the worlds behind her. On the phone it needs a second full drawing pass every frame, so the worlds behind are hazier and darker instead. A MetaHuman Roxi needs a PC with Unreal Engine and is not part of this.

## 0.10.8: sound, touch and glass

The owner asked for five things (AX-D073). Each world now has its own short sound, played once, softly, as it comes to the front: a market murmur for Mercadito, birds and a rooster for Campo, bells for Santuario, a creek for Salud, a school bell for Aprender, and so on for all fifteen. They are 3.4 s, all at one quiet level, under the interface sounds, and silent when the member turns sound off, when Roxi speaks (ducked) and when the home is out of sight. Unlike the interface sounds, they come from ElevenLabs sound effects made on the owner's paid plan (480 credits). The prompts are kept in `tools/audio/make-world-sounds.py`. The phone also gives a tiny tick as each world passes the front during a swipe (at most one every 70 ms), and a firmer thump when a world opens. Product cards in a district catch the room's light: a slanted band of light crosses each card as it scrolls up the screen and is brightest a third of the way down. Production has no listings in any district today, so the cards show once there are real ones; it was checked in a browser with test items that never ship. For the 360° spin and "put it on your table": the fifteen worlds now export as real 3D models, 55–262 KB each, 35 cm across (`tools/3d/export-worlds.ts`). Android's Scene Viewer can place them on a table with no new app build, but the files and a small 3D page have to be on yavaya.lat first, which waits for the owner's approval. Turning a seller's photos into a 3D product needs a paid service and also waits for approval.

## 0.10.9: the design standard

The owner set a permanent design standard (DESIGN_STANDARD.md, AX-D074), with the instruction to use only what is truly excellent. Everything its absolute bans rule out was removed:
- **The 3D room:** the floating motes, the burst of points when news arrived, the New Year fireworks, the Servicios sparks, and the blinking and pulsing details in the worlds.
- **The stage:** the dust in the light and the floor patterns.
- **The globe:** the orbit ring, the wide halo and the dot pattern.
- **The start-up:** the points of light and rings.
- **Transitions:** the particle-assembly technique.
- **The interface:** every glowing dot and every glow shadow.

What replaced them is light and material only:
- Real news now lights its world from inside for 1.8 s.
- The globe is a lit sphere of dark sea, satin land and polished gold.
- The start-up is a soft light gathering in the dark.
- The gold button stands on a real shadow.
- The list bullets are short accent rules.

A test (`mobile/src/design/standard.test.ts`) now fails if any of it comes back.

## 0.10.10: sound and touch on Android

The owner heard no sounds and felt only some vibrations on their Samsung (AX-D075).
- **Sound:** the app asked the audio module to respect silent mode. On Android that module then refuses to play anything unless the ringer is set to sound, so a phone on vibrate stayed mute. On Android the app now plays at the media volume, like games and video apps; on iPhone the silent switch still mutes it.
- **World sounds:** they were 10 dB under the other app sounds, which is faint on a phone speaker. Now they are about 6 dB under.
- **Vibration:** Android pulses ran at 12 to 20 percent of the motor's strength, so the tick as worlds pass was never felt. They now use the phone's own vibration at its default strength, in short buzzes (14 ms for the tick).

Published over the air for the 0.8.2 APK's runtime `6de36af0…` (fingerprint matched) as update group `63d44628-1c7f-4696-ae19-e62d240e21d2`.

## 0.10.11: YavayaGo you can find

The owner could not find YavayaGo in the app (AX-D076). It is not one of the owner's fifteen worlds and lives inside Movilidad (AX-D064), but the link sat low on Movilidad's page, under the list of topics. Now:
- **On the home:** Movilidad's line reads "Transporte y YavayaGo".
- **On Movilidad's page:** a YavayaGo card in its own orange comes first, above "Explorar", and opens YavayaGo's page (trips, stores, orders, the live map, driving).
- **Unchanged:** Search, the menu and Roxi already reached it.

Published over the air for runtime `6de36af0…` (fingerprint matched) as update group `60a6e5a9-171e-470d-9d0d-95f5190545b8`.

## 0.11.0: YavayaGo, a world of its own

The owner asked for YavayaGo as its own world, with Roxi riding a delivery motorcycle, made in Blender (AX-D077).
- **On the home:** YavayaGo is the sixteenth world, after the owner's fifteen. It has its own sound: a retro motorcycle rolling past.
- **The world:** Roxi rides the YAVAYA delivery bike round a loop road. A low black and gold depot stands in the middle, with parcels at its door. The bike leans into the curve, the wheels turn with the road, and her hair moves in the wind.
- **The model:** made in Blender from the owner's two pictures. The bike is a black and gold retro motorcycle with chrome, gold rims, a round headlight and the black YAVAYA box. Roxi wears her black jacket with the gold piping and scaled shoulders, open over a black top, with cargo trousers, boots and her long blonde hair. She wears a black helmet with a gold stripe, like the rider in the owner's picture. No maker's name and no invented logo.
- **Movilidad:** back to transport only. Its line is "Vehículos y transporte", and a red car replaces the orange moto on its ring.

Published over the air for runtime `6de36af0…` (fingerprint matched) as update group `680328e2-f5c4-4f1d-bd3d-76e31824675d`.

## 0.12.0: a window to home, and Roxi free

The owner approved the new home (AX-D078).
- **The window:** the great arch behind Roxi opens onto the volcanoes of home: Agua on her left, Fuego and Acatenango on her right, under a sky that follows the phone's clock. Dawn is pink and gold, the day blue, dusk orange, and night dark blue with the volcanoes outlined. It is seen through smoked glass, and the polished floor reflects it faintly.
- **The wall:** the gold light bars are softer and the stone darker, so Roxi stands out. The window's light rims her edges, and a warm light from above falls on her hair and shoulders.
- **The worlds:** they stand on the floor in an oval round her feet, with the world in front at her feet. Her face, body and hands are no longer covered. Only the worlds at the front carry names.
- **The bottom card:** a world with no posts no longer says "Aún no hay publicaciones". Only the gold button to post first stays.

Published over the air for runtime `6de36af0…` (fingerprint matched) as update group `415a3854-2f43-46d0-976e-35db668c61db`.

## 0.13.0: a film to begin, and a room that breathes

The owner asked for all six cinematic ideas and a whole new intro (AX-D079).
- **The intro:** it starts where the phone's launch screen ends, with the small Guardian alone on black. The Guardian flies up to its place over YAVAYA and becomes the clear phoenix on the way. The sky in the window lights up, then the room. Roxi forms from her head down, the worlds rise from the floor one by one, the black film bars open, the header and the bar appear, and she nods. The full film (about 8 seconds) plays once; every later start plays a short version (under 3 seconds). A tap anywhere, or "Saltar", skips it. "Ver la introducción" in Más replays the full film.
- **Names:** world names appear only once the ring has stopped, and the worlds in front have more room.
- **The window:** the volcanoes have a lit side, a shaded side and crater notches. Fuego trails a slow plume, and soft clouds drift by. The window's light falls across the floor in a long soft patch.
- **Focus:** when a world stands in front, the room behind it softens slightly, as a camera would.
- **Opening a world:** the home glides into the world you touched while the screen fades through that world's colour, then its page arrives.

Published over the air for runtime `6de36af0…` (fingerprint matched) as update group `8442ec8d-9389-4080-ae8d-1347b0d8ab31`.

## 0.13.1: the intro, as the phone showed it

The owner sent a recording of the intro from the phone (AX-D080). It showed three faults the browser had not:
- **Roxi formed twice.** First with a green line of light, then with her face broken into squares, because the 3D room arrived in the middle of the film. The film now waits until the room is ready, and Roxi comes in one way only: a soft fade from her head down.
- **Two Guardians.** The phone's launch badge was still fading in the middle while the film's Guardian already flew up. The Guardian now holds still a moment first, at the same size the phone draws it.
- **"Saltar" over the bell.** It now leaves as the header comes in.

Published over the air for runtime `6de36af0…` (fingerprint matched) as update group `7de6e5e3-0ad1-4ad4-97de-82309efc24f7`.

## 0.13.2: Roxi's true colours

The owner saw Roxi's face still reddish on the phone (AX-D081). Her picture was being darkened twice in the 3D room, which made her skin orange-red. Her photograph now shows with its own colours, and the light from above her is nearly white instead of warm.

Published over the air for runtime `6de36af0…` (fingerprint matched) as update group `cd2300c5-0b12-482a-b4b8-0ca19a238c47`.

## 0.13.3: no outline, and Fuego at night

- **Roxi:** the thin green line around her is gone, everywhere (AX-D082).
- **The window at night:** Fuego's crater glows faintly orange and lights the smoke above it, as the real volcano does after dark. By day it is gone.

Published over the air for runtime `6de36af0…` (fingerprint matched) as update group `967c19d8-ec00-4494-9208-ec08aa5d442c`.

## 0.14.0: the sun comes into the room

- **Roxi's shadow:** the window behind her throws her shadow across the floor toward you: long and soft at sunrise and sunset, faint at night.
- **Sunbeams:** at the golden hours, soft shafts of light fall from the window past her. They are gone at midday and at night.
- **Crystal cases:** the world cases are now clear crystal that reflects the room: the gold columns, the ceiling light and the window's sky slide across the glass as the ring turns. Bevelled edges catch the light, and a fine gold band sets each case on its base.
- **The camera moves with the ring:** when you swipe, the camera drifts a little around Roxi, so the wall, Roxi and the worlds move at different speeds.
- **Flying into a world:** opening a world flies the camera through the glass, down into the miniature, before its page arrives.
- **The real sky of Guatemala:** the window follows today's true sunrise and sunset over Antigua, wherever you are. Live weather waits for the owner to accept the weather service's terms.
- **Names:** only the front world and its two nearest neighbours carry a name, so names no longer pile up at the sides.

Published over the air for runtime `6de36af0…` (fingerprint matched) as update group `61d727bd-e281-45bf-8a2f-fb4fc0fccfd9`.

## 0.14.1: stone and gold

The owner asked for the most luxurious choice that adds no clutter (AX-D084).
- **No more glass:** in the phone recording the glass cases put a grey film over the worlds and many thin lines around the room. Each world now stands on a pedestal of polished black volcanic stone with a fine gold inlay, and the close-up view shows the miniature clear and bright. The white ring that flashed on every tap is gone; a touched world still hops.
- **The camera breathes:** leave the home still for a few seconds and the whole room moves in a little, slowly, like a film shot. Any touch brings it back.

Published over the air for runtime `6de36af0…` (fingerprint matched) as update group `a492310d-e074-4524-a69c-e8828fab3b8f`.

## 0.15.0: Central America, built in Blender

The owner asked for all the worlds to be rebuilt in Blender as Central America of tomorrow (AX-D085).
- **Mercadito, rebuilt:** Chichicastenango tomorrow. Market stalls in woven colours under three white sails, Santo Tomás on its stone steps, an ochre colonial arcade, a garden tower, a great ceiba, flower sellers, a fountain, a delivery drone and a quetzal circling. It sits exactly on its stone pedestal.
- **The other worlds:** each has its own country and landmark planned (Guatemala, Belize, Honduras, El Salvador, Nicaragua, Costa Rica, Panama) and is being built; until each is finished it keeps its earlier model.
- **No black screen:** opening a world now shows its picture at once, dim, brightening as it arrives.
- **Close look:** Roxi steps out of the close-up view of a world, where only her boots showed.

Published over the air for runtime `6de36af0…` (fingerprint matched) as update group `eb27fc1f-365b-446e-b52d-18a868e7e9c7`.

## Delivery

0.10.0 changes no native code, so it reaches the phone as an over-the-air
update on the `preview` channel, for the 0.8.2 APK's runtime fingerprint
`6de36af0…`, the same way as 0.9.0 and 0.9.1 (`OMNIS_II_IV.md`, Delivery).
`eas fingerprint:compare` confirmed the match, and it was published as update
group `a8f21822-65be-46ea-9e6b-3e9418a1a629`.
