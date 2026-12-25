# "¿A cuánto está?": what basic things cost

"¿A cuánto está el arroz?" "¿Subió la cebolla?" "¿Cuánto cuesta la canasta básica?" Roxi answers with the official price of the country, its
month and who says it. The shopping list tells what it will cost before leaving home, and `/a-cuanto-esta` shows every price, how it moved
and the last months. Built on 25 December 2026, for nothing: the sources are public.

**State: REAL** for Nicaragua (38 prices and the whole basket), El Salvador, Costa Rica, Panama, Guatemala (by the quintal) and Mexico
(tortillas in five cities). **Honduras has none**: its last official prices are of July 2026, too old to be told as today's.

## Where the prices come from

| Country | Source | What it gives |
|---|---|---|
| Nicaragua | INIDE, the Excel file of the basic basket on https://www.inide.gob.ni/Home/canasta | 34 things of the shop, the average of the country, each month |
| Nicaragua by the quintal, and all the others | FAO, GIEWS FPMA (`fpma.fao.org`), which gathers what each ministry or institute publishes | The average of each month |

- FAO's data is under **CC BY 4.0**: it has to be said that it comes from there, and it is, in each answer and on the page.
- Nicaragua's shops are not read from FAO because it writes "pound" where INIDE's own file says "litre" (milk and oil).
- Read on 25 December 2026 and not used: MIFIC has no list that a program can read; Honduras' SIMPAH did not answer; WFP's file (CC BY-IGO)
  has the same offices as FAO and arrives later.

## How it is read

`src/server/domains/prices/`. The job `food-prices` asks each source once a day (`FOOD_PRICE_RULES.refreshHours`), three questions at a time,
and keeps one row for each thing, place and month (`food_prices`). Nobody who asks ever waits for an office, and nothing about them leaves Yavaya.
All of it has three minutes (`FOOD_PRICE_RULES.runMaxMs`): past them it asks no more, keeps what it read, and goes on the next day.

- **`sheet.ts` opens the Excel file** without a library: a zip, its texts and its cells, and never more bytes than it was told.
- The name **and the unit** have to be the ones that are known. If the pound became a kilo, that thing is not read.
- The month comes from inside the file. If the link says another one, the file is not believed.
- A price four times higher or lower than the month before is taken for a mistake of whoever typed it, and the month before is told.
- A price older than `forgetAfterDays` is not told at all. She says that she does not know it.
- A source that fails is tried again the next day; what was kept is still true. `food_price_sources` says when each one was asked and how it went.

## What she says

- `foodAsked` (`foods.ts`) hears the question only when there is nothing else in the sentence. "¿A cuánto vendo el queso?" is the price sum,
  "me subió el azúcar" is health, and "una camisa naranja" is a shirt.
- "¿Y la leche?" and "y en Costa Rica" go on with the same question.
- Without a country she asks for it, with buttons that already say the whole question.
- By the quintal only when there is no price of the shop, and then she says so.

## On the shopping list

`estimate.ts` runs on the telephone too, so it works without signal: the page carries the prices of every country inside.

- "2 libras", "media libra", "un kilo", "una cajilla" are counted for what they are. With no amount it counts one, and says so. "Una bolsa de arroz" and
  "3 cebollas" cannot be reckoned, and are left out.
- "Aceite de oliva" is not the oil of the basket: it gets no price.
- The price that they wrote always wins over the official one. It always says of how many of the things it speaks.

## To add a country or a thing

A thing: `FOODS` (how it is called), its name in `src/i18n/prices/`, and its line in `inide.ts` or `fao.ts`. A country that FAO has: `COUNTRIES` in `fao.ts`.

## Checked by

`tests/unit/food-prices.test.ts`, `tests/integration/food-prices.test.ts`, and the real sources by hand on 25 December 2026: 618 prices in 45 seconds.
