# "Mi gente": arriving well, and "¿estás bien?"

"Voy para Estelí, llego a las 6, avísale a mi gente." At six Yavaya asks "¿Ya llegaste a Estelí?" with two buttons on the telephone itself. If half
an hour later nobody answered, the people that they chose are told, and they call. After a strong earthquake near them it asks "¿Estás bien?",
and one touch tells everybody at once, when the networks are full. Built on 25 December 2026, from the owner's yes to ideas 4 and 5.

**State: REAL.** Tested against a database, in a browser with two people, and with a year of real earthquakes. **Nobody has used it on a real
journey, and no alert of it has rung on a real telephone.**

## How it goes

- `/llego` is for whoever travels: where, at what time, "Ya voy saliendo". The same can be said to Roxi, and she says back what she understood
  before anybody is told anything.
- `/llego/<code>` is the link that they give to their people, by WhatsApp, once. It opens **without an account** and always shows the same thing: on
  the way, has not said so, arrived, or not travelling. With an account, "Avisarme en mi teléfono" makes it ring by itself.
- Their people are those that came in by that link, and those that already look after them in "Buenos días" (SUNRISE.md).
- On the notice: "Ya llegué", "30 minutos más", "Estoy bien", "Necesito ayuda" (this one opens the page, with the emergency numbers).
- Each one reads the hour of where they live.

## What it must never become

- **A way to follow somebody.** It never asks for a place and there is no map. Whoever travels begins it, sees who is told, takes anybody away and
  can change the link. Nobody can ask Yavaya for the journey of another: "avísame cuando llegue mi hija" is answered with how she can do it.
- **A diary.** The place is sealed with ROXI_KEY, and the journey is erased the day after it ends.
- **A false calm.** Every page says that it is not an emergency service. When somebody stops being told, they are told so.
- **A fright.** After an earthquake their people are not told that something may have happened: only what the person answers. If they open the
  link, it says that there was one, that they were asked, and that there is no answer yet.

## The earthquakes

`near/quakes.ts` looks at the public feed of the U.S. Geological Survey every two minutes. It arrives some 15 or 20 minutes after they happen, so it is a
question and **never a warning**. Only from magnitude 5.2, only near the place of their profile (50 km for one of 5.2, 350 km for one of 7), only to
whoever has somebody to tell, and each one once. In the twelve months before it was built, 58 in all the region would have asked somebody.

**Not built:** storms. The feeds of the U.S. hurricane centre are "experimental" and say not to be used for decisions of life or death; a storm
is better opened by a person.

## Where it is

| What | Where |
|---|---|
| The journey, the link, the people, "estoy bien" | `src/server/domains/near/service.ts` |
| Who is told when an account closes or two people block each other | `near/close.ts` |
| Earthquakes | `near/quakes.ts` |
| By the clock | `alerts/clock.ts` every 20 seconds, and the job `near-upkeep` |
| What Roxi understands and says | `roxi/writing/journey.ts`, `reply-journey.ts` |
| The pages, and the road with its bus | `src/app/llego/` |

The numbers are `NEAR_RULES`. They are Yavaya's own, flagged in CONFIGURATION.md.

## Checked by

`tests/unit/near.test.ts`, `tests/integration/near.test.ts`, `tests/e2e/roxi-fourth.cjs`.
