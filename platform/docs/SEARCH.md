# The search that understands (27 December 2026)

People write "busco una refri que no sea usada, hasta 5 mil córdobas". Until now the search asked for each of those words in the ad, "busco" and "hasta" too,
and found nothing. Now it reads the sentence. It came from the owner's assistant (docs/roxi/SCHOOL.md): "understand what is meant", "expand synonyms", "correct
typing mistakes", "respect limits and exclusions". It needs no model and costs nothing: it is lists and rules on our own server, and nobody else sees what is asked.

**Where:** Mercadito, the boards of the districts (Hogar, Movilidad and the rest), Roxi in writing, on WhatsApp and by voice, what she waits for ("avísame cuando
haya…"), saved searches and alerts, the price check, the phone app and the connector for assistants. They all read `src/server/search`.

## What it understands

| They write | It reads |
| --- | --- |
| refri, nevera, fridge | the same thing, by any name in Central America or in English (`names.ts`) |
| labadora, cosina, selular | how people spell. It works both ways: the mistake may be in the ad (`letters.ts`) |
| camas, cocinera, casita | one or several, him or her, a small one |
| hasta 5 mil córdobas, entre 100 y 200 dólares, US$800, 3000 o menos | a price, in the currency that was said |
| que no sea usada ni rota, -honda | what it must not be |
| nueva, de segunda mano, 0 km | the state that the seller marked, and if none was marked, what the ad says |
| barato | the cheapest first |
| del 2015 al 2020 | any of those years |
| casa en Masaya | a house that is there, whether or not the ad says so again |
| a54, 128 gb | just that: a model or a number is never bent |
| ¿cuánto cuesta una refri?, ¿dónde venden refris? | a fridge: the words that only ask are not looked for (`LITTLE`, since 1 January 2027; "cuánto" was read as "cuarto") |

What an ad has "sin" (sin fiador, sin muebles) is something that the ad says, so it is looked for and not left out.

## It says what it did

Over the results stand the limits that it read, each with a cross to take it off, and the other names that it looked for. When nothing fits it goes on step by
step (`seek.ts`), and **says which step it was**. What is close is never shown as if it were what they asked for:

1. all of it, here and then in the department and the country;
2. with a typing mistake put right: "No encontré «refrigradora». Busqué «refrigeradora»";
3. at any price: "A ese precio no hay";
4. that same thing, the closest first: "Justo eso no hay. Esto es lo que más se parece".

The phone app only shows a list, so it gets steps 1 and 2. An assistant that uses the connector is told in `note`. An alert only rings for step 1.

## Rules

- **Prices in two currencies are never compared.** There is no exchange rate here. A number without a currency is the money of the place that is being looked at, and
  "barato" puts together the ads of each currency. On the boards and in the offers of work the price is free text: it is not compared, and the page says so.
- **Paid places stay labelled and first only among what fits.** In "the closest" they do not go before what is closer.
- **What the database finds and what a notice tells of are the same**: `fits` (SQL) and `isFor` (JavaScript) read the same patterns, and `tests/integration/search.test.ts` asks
  both the same questions. Change one, change the other.
- **A name of a thing** goes in `names.ts`: one line, one thing. `tests/unit/search.test.ts` checks that each name finds each other. A word that means two things may be in two
  lines ("coche"). A kind of a thing goes after ">": "ropa" finds a blouse, and "blusa" does not find all clothes. A thing that is also an everyday word stays out:
  "solar" is land in some places, and here it is mostly a panel.
- Nothing about what is searched is kept, but for what somebody saves.

## Everywhere at once (1 January 2027)

The one box of the home page (docs/LOOK.md, "The box") looks through every district with the same words (`server/domains/discovery/everywhere.ts`),
so that nobody has to know first which one has what. It asks each district's own list, with that list's own rules about who may see what:

- Mercadito, Trabajo, the boards, the open shops of YavayaGo and the animals that look for a home: for anybody.
- What is asked for in Servicios: only for members. It says what is broken in somebody's house and where that is.
- What is told in Comunidad: never. People write there about themselves.

All of them take the same step together: while one has exactly what was asked for, the others do not offer something that only looks like it. First
where they chose to look, and when there is nothing there, everywhere, **and it says so**. Three things of each place and five places at most; the same
thing published twice is shown once. In a word that has a page of its own ("plomero"), only what is exactly that stands beside it.

It is not given the sentence but the thing in it, which Roxi has already told from the words around it (`wishOf` in `discovery/at-once.ts`); where she does not
exist, the words that only ask are taken off both ends (`wantedIn`). Beside an answer, and for a question, only the first step is taken: a typing mistake is put right
in the name of a thing, and never in "¿cuánto cuesta…?". "Trabajo en casa" looks only in Trabajo, and "adoptar un perro" only among the animals.

It adds one reading of each list to each pause of whoever writes, so it waits 0.42 seconds after the last letter and a request that is not
wanted any more is let go (`RATE_LIMITS.askBox`).

## How much it can carry

Every open ad is read again for each search. With 10,000 ads it took 0.2 seconds, and 0.7 when nothing fits and it has to try all the steps (this machine, 27 December 2026).
From about there on the compared text should be kept in a column of its own, with an index (`pg_trgm`).

## Checked by

`tests/unit/search.test.ts` (words, prices, exclusions, names, steps), `tests/integration/search.test.ts` (a small market, both readers), `tests/integration/at-once.test.ts` (everywhere at once), `tests/integration/roxi-writing.test.ts` (what she answers) and
`tests/e2e/search.cjs` (a phone; it only reads, so it runs on the live site too). **Not known:** what people really look for and do not find. No search is counted yet.
