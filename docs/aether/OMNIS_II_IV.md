# Omnis chapters II, III and IV: what is built (app 0.9.0)

Operation Maximum Ascension (app 0.10.0) builds on this page: see `ASCENSION.md`.

The owner's chapters II (Fifteen living civilizations), III (Genesis of Roxi)
and IV (Roxi Core) are delivered on 5 December 2026, as far as they can be
built with free tools on a phone, without a GPU and without paid services.
Each capability carries its state, as `platform/CLAUDE.md` requires.

## Chapter II: fifteen living civilizations

| Capability | State | Where |
|---|---|---|
| The fifteen civilizations in the owner's order, in one registry: world, colour, entry point, wings, real search scopes, live-event mapping, words | REAL | `mobile/src/civilizations/registry.ts` |
| YavayaGo is no longer a ring portal. It lives inside Movilidad: Movilidad's world shows its moto and van, its district screen links to it, Search and Roxi still reach it | REAL | registry `wings`, `screens/District.tsx` |
| One event line for focus, open, activity and Roxi's acts | REAL | `civilizations/events.ts` |
| An independent 3D world per civilization, with its own moving parts | REAL (low-poly, procedural) | `nexus/world/dioramas.ts` |
| Movilidad as a transport network: ring road, avenue, bus waiting at the light, YavayaGo's van and moto, a stop with a screen, route pulses | REAL | `dioramas.ts` |
| Campo as a farm ecosystem: crops in the wind, a windmill, a volcano, a tractor working the field, grazing cattle | REAL | `dioramas.ts` |
| People in the worlds (0.9.1): shoppers walking between Mercadito's stalls; someone coming up Hogar's path, with smoke from its chimney and a fence; neighbours and a dog in Barrio's street | REAL | `dioramas.ts` (`walker`) |
| A district page shows "● N novedades hoy" from real events only (Movilidad counts YavayaGo; YavayaGo counts itself) | REAL | `arrange.ts` `todayFor`, `screens/District.tsx` |
| Roxi summons a world: asked on her screen ("llévame a Campo"), she returns to the home, the world swings to her hand, and it opens | REAL | `events.ts` `requestSummon`, `NexusStage.tsx` |
| Levels of detail: worlds behind Roxi or faded stand still; the focused one runs at full life | REAL | `world/living.ts` |
| Contextual activity: a light column over a world, and "● N hoy" under its name, only for real events in the last 24 hours (`/api/live`, non-demo) | REAL | `civilizations/arrange.ts`, `world/vitrine.ts` |
| Interactive objects: a tapped world hops; the glass ripples at the contact point | REAL | `vitrine.ts`, `scene.ts` |
| Roxi examines the world in front of her (it turns slowly in its glass while her head lowers over it); a chosen world goes to her hand, to the member, and opens | REAL | `living.ts`, `choreo.ts` |
| Adaptive arrangement: positions never move; the places used most stand full size; the wheel opens on the most relevant place; real activity lifts a place; all fifteen stay in Search and the lists | REAL | `arrange.ts`, `gravity.ts` (`scale`) |
| Blender and Unreal environments for every civilization | BLOCKED: GPU quota refused by AWS (case 179640096300499); Blender CPU renders work but are stills, so live 3D stays procedural | — |
| Asynchronous asset packs, texture atlases, instancing at scale | NOT IMPLEMENTED: the worlds are built from code at a few hundred triangles each, so there is nothing heavy to load yet | AX-D032 has the design |

## Chapter III: Genesis of Roxi

| Capability | State | Where |
|---|---|---|
| Identity lock: her definitive photograph, unchanged; only its mesh bends | REAL | `nexus/roxiPuppet.ts` |
| One behaviour state machine (idle, attending, anticipating, examining, acknowledging, listening, thinking, speaking), with priorities and hysteresis so she never twitches | REAL | `roxi/behavior.ts` (9 tests) |
| Intention before movement: her gaze turns first; her body follows a beat later (0.22 s) | REAL | `behavior.ts` |
| Breathing, weight shift, head turn and tilt, lean, nod, head lowered while examining | REAL | `roxiPuppet.ts` |
| Restrained emotions (calm, warm, focused, concerned) as small changes to sway, tilt and lean | REAL | `behavior.ts` |
| The same body in 2D, in the 3D room and on her own screen | REAL | `NexusStage.tsx`, `world/scene.ts`, `render/RoxiHologram.tsx` |
| Walking, arm and hand movement, gripping, blinking, eye movement, facial micro-expressions, lip-sync | BLOCKED: a single photograph cannot do these without changing her. They need a rigged 3D Roxi (MetaHuman or a 3D artist) or identity-checked AI video. Both need the owner's approval: paid tools and a GPU | AX-D051 |

### Digital human production plan (waiting on the owner's approval)

1. Build a MetaHuman from her reference in MetaHuman Creator, checked against `docs/aether/IDENTITY_SPEC.md`: face, proportions, golden-blonde hair with about 30% black, jacket with feathered shoulders, approved top, trousers, belt and boots. The owner recognises her, or it is rejected.
2. Do clothing and hair in Blender. Export with mobile levels of detail (glTF/KTX2) for the phone's three.js room.
3. In Unreal, use Control Rig and IK Rig for reaching and holding, and motion matching for locomotion. Bake clips for the phone and drive them with `roxi/behavior.ts`, which already names every act.
4. Lip-sync from the visemes of her voice (ElevenLabs), on the rigged face.
5. Use the cloud GPU (g6.xlarge, about $0.80 an hour, auto-stop) only during production. The phone never needs it.

NVIDIA ACE is not justified now. It streams a server-rendered or server-animated digital human, which needs GPU servers running all the time. Yavaya's members are on mid-range Android phones, and a per-conversation GPU cost would exceed the value of most conversations. Revisit when there is a rigged Roxi and measured demand.

## Chapter IV: Roxi Core

| Capability | State | Where |
|---|---|---|
| Perception of words, local and deterministic: open a place, find in a place, greeting, home, urgent need, question | REAL | `roxi/core/intent.ts` |
| Orchestration through layers (perception, context, intention, reasoning, emotion, action, communication) into one plan | REAL | `roxi/core/router.ts` (13 tests) |
| Cost-aware routing: navigation, greetings and searches stay on the phone at no cost; only real questions go to the conversational agent (paid) | REAL | `router.ts` |
| Deterministic action validation: Roxi reads, finds, opens and prepares; she never publishes, pays or sends; unknown places and scopes are refused | REAL | `router.ts` `validate` |
| Contextual behaviour: "busco trabajo de chofer" searches Trabajo; "llévame a Campo" opens Campo; an urgent need says how to reach emergency services and opens the right place, inventing nothing | REAL | `screens/Search.tsx` |
| When to speak: silent while the member types; one short line when they send | REAL | `router.ts` |
| Memory with consent: places used most and the last searches, only on the phone, under one switch in Ajustes (erased when off). On by default because it never leaves the device; the owner can make it off by default | REAL | `civilizations/usage.ts`, `roxi/core/memory.ts`, `screens/Settings.tsx` |
| Hand-off of a question from Search to Roxi's voice (sent once the member starts her voice; never started by itself) | REAL | `screens/RoxiScreen.tsx` |
| Typing to Roxi without starting her voice (0.9.1): Roxi Core answers routine requests on the phone, free; questions wait for her voice | REAL | `screens/RoxiScreen.tsx` |
| Perception at the start of a conversation: she is told, without a turn, where the member was and (with memory allowed) their last searches | REAL | `roxi/core/perception.ts`, `RoxiVoiceProvider.tsx` (`sendContextualUpdate`) |
| Tool calling with the member's session, memory on the server, world and community summaries | REAL (existing) | `roxi/tools.ts`, `platform/src/app/api/roxi/*` |
| Streaming speech recognition and low-latency synthesis | REAL (existing, ElevenLabs agent) | `roxi/RoxiVoiceProvider.tsx` |
| Viseme lip-sync on her face | BLOCKED: needs the rigged face (chapter III) | — |
| Learning and adaptation beyond usage and recent searches | NOT IMPLEMENTED: anything more personal needs the owner's decision on consent and server storage | — |

## Delivery

The free Expo plan's 15 Android builds for December are used up (they reset
on 1 January 2027). 0.9.0 changes no native code, so it reached the phone as
an over-the-air update on the `preview` channel (update group
`7e0f4ba2-8d43-41fc-b7cb-45f16fb79adb`). It is published for the 0.8.2 APK's
runtime fingerprint `6de36af0…`, which `eas fingerprint:compare` confirmed
matches. To publish it, the `package.json` test list was set back to 0.8.2's
for that command only (scripts are part of the fingerprint). The repository
keeps the full list. A phone still on 0.8.1 or older must install the 0.8.2
APK first. The next native build will carry everything.
