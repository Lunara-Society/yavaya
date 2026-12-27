# "¿Para cuántos me alcanza?" (27 December 2026)

Whoever sells food, piñatas or bracelets asks it every day: with 25 pounds of dough and 8 of pork, how many nacatamales come out, and what do I buy to make 100? They write what it takes
and what there is, and see how many come out, **what runs out first**, and what is missing for the number that they want. Free, without an account. It came from the list of the owner's assistant
(docs/roxi/SCHOOL.md): "calculate complete kits that share components".

- **Page:** `/alcanza`, open in the store's app too: there is nothing to pay here. Doors: "Pídele a Roxi" and `/roxi`.
- **Roxi in writing** and on WhatsApp (`writing/batch.ts`): "para 20 nacatamales uso 10 libras de masa y 5 de cerdo; tengo 25 de masa y 8 de cerdo", "uso 4 onzas de masa por tortilla y tengo 10 libras, ¿cuántas me
  salen?", "la receta es para 4 y lleva 2 tazas de arroz, somos 12". Her link opens the page with it already written. When they only say what there is, she asks what it takes, and puts both together.
- What is missing goes to WhatsApp, or to their list with Roxi.

## It costs nothing, and nothing of it leaves

It is worked out by the telephone (`src/ui/batch/sum.ts`). The link carries it after the "#", which a browser never sends to us, and names have only letters: no telephone and no address can travel on our page.

## Rules

- **What it takes is theirs.** No recipe is given and none is guessed. What the page opens with says that it is an example.
- **What is bought is never short, and what is left over is never said to be more than it is**: the first goes up and the second goes down, to the next quarter of a pound, a kilo, a litre or a cup, and to whole ones of the rest.
- Cups are not turned into pounds: a cup of flour and a cup of sugar do not weigh the same. What there is can only be written in the same kind of measure.
- Whatever has no "Tienes" is not counted for how many come out, and she says so.
- How many buses or tables are needed for so many people is another sum (`PEOPLE`): that one goes up where this one goes down, and it is not answered here.
- Never for medicines: "pastillas", "jarabe" and "dosis" are not read as a sum (`NOT_IT`).

## Checked by

`tests/unit/batch.test.ts` (the sums, the amounts, the link, what Roxi hears and what she must leave alone) and `tests/e2e/batch.cjs` (a phone; it only reads, so it runs on the live site too).
**Not known:** how it goes for somebody who sells food every day.
