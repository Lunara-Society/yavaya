# "¿Qué bus me lleva?" (26 December 2026)

Whoever is in Managua says where they are and where they are going. The page says which bus to take, where to get on, where to get off, how long it takes and what it costs, and then rides with them and says when
to get off. No account is needed, and after the first time it works without internet.

- `/bus` looks for the way. `/bus#de=UCA&a=Huembes` opens with the answer; what comes after the `#` never reaches the server.
- `/bus/110` is the page of a route: its map, both ways, its hours, its fare, every stop, and which other routes stop there. There are 46.
- Roxi in writing: "¿qué bus me lleva de la UCA al Huembes?", "¿qué ruta va al Mayoreo?" (she asks from where), "¿qué rutas pasan por Metrocentro?", "¿por dónde pasa la 110?", "¿a qué hora es el último bus de la 114?".
- It is not under `/roxi`, so the store's app opens it too: there is nothing to pay here.

## Where it comes from

**OpenStreetMap.** Its volunteers in Nicaragua drew the 46 urban routes of Managua and Ciudad Sandino in both directions, with 1,709 stops, their fares and their hours, and they edited nearly all of them during 2026. The
licence (ODbL) asks for two things, and both are on the pages: the words "© colaboradores de OpenStreetMap" with their link, and that a database made from theirs stays under the same licence. The files in `public/bus/` say so
inside.

`node scripts/bus-data.mjs` makes the three files again. It is run by hand, a few times a year: Overpass is a public service that asks for a minute between large questions.

| File | What is in it | Sent |
|---|---|---|
| `managua.json` | routes, stops, roads, fares, hours, the lake and the lagoons | 53 KB |
| `managua-lugares.json` | 3,898 places that people name: barrios, markets, hospitals, churches, traffic lights | 69 KB |
| `managua-negocios.json` | 6,407 shops, only when nothing else has that name | 98 KB |

**After making them again:** run `tests/unit/bus.test.ts`. It goes over every line from end to end, and over every pair of twelve known places.

## What it does not know, and says

- **Where a bus is right now.** Nobody publishes that. The minutes are our own sum: 8 of waiting, the time on the road in proportion to the whole route, 70 metres a minute on foot.
- **Whether a street is closed today.** The page says the date of the map, and "si dudas, pregúntale al chofer".
- **Other towns, and the buses between towns.** Asked for Estelí, she says that she only knows the urban ones of Managua and Ciudad Sandino.
- How the fare is paid (the card) is not told: we have not read a source for it.

## How people say where they are

In Managua an address is a known place and so many cuadras: "de la rotonda Bello Horizonte, 2 cuadras al lago y 1 arriba". So the page reads cuadras and varas, "al lago" is north, "arriba" is where the sun comes up, and the
answer is told the same way. A name with mistakes is found as well ("belo horisonte"), and so are the names that a place had before (`ALSO` in the script).
The map has the lake on top and no name of streets, because nobody uses them.

## Which way is best

Each bus that passes near both ends is tried first, and then changing once. Changing has to save at least 12 minutes. Buses that leave from the same stop and arrive with a difference of 6 minutes are one answer: "toma la
105, la 102 o la 168, la que pase primero". A route that no longer passes at this hour goes last, and says so.

## "Avísame dónde bajarme"

The telephone says where it is to the page and to nobody else. It counts the stops that are left, and rings, shakes and speaks two stops before, at the last one, and when it is time to get off. **It only works with the
screen on**, because a browser does not let a page watch with the telephone locked: the page keeps the screen on and says it. A point far from the road is a mistake of the telephone until it happens four times.

## What is kept

Nothing on our side. The telephone keeps the last 5 places that were chosen (they are erased with one press) and the page with its map, for when there is no internet. What is written to Roxi reaches us, like any other
question. It is on the privacy page, "Si buscas un bus".

## Not tried yet

Nobody has ridden a real bus with it. The ride was tried with a telephone that a computer moves along the road.

| Part | Where |
|---|---|
| The numbers | `BUS_RULES` in `src/config/business-rules.ts` |
| The words | `src/i18n/dictionaries/bus.ts` |
| Opening the map, finding a place, finding the way, telling it | `src/ui/bus/network.ts`, `places.ts`, `plan.ts`, `tell.ts`, `say.ts` |
| Riding | `src/ui/bus/ride.ts`, `riding.tsx` |
| The drawing | `src/ui/bus/draw.ts`, `map.tsx` |
| The pages | `src/app/bus/` |
| Without internet | `src/ui/keep-pages.ts`, `public/sw.js` |
| Roxi | `src/server/domains/roxi/writing/bus.ts`, `reply-bus.ts`, `src/server/domains/bus/data.ts` |
| Tests | `tests/unit/bus.test.ts`, `tests/e2e/bus.cjs` |
