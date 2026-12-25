# "Hoy cerca de ti": work and food for today

Somebody needs a hand to carry boxes at two. Somebody has twelve nacatamales left at six. Tomorrow neither is of any use, so it cannot wait in a list: the telephones of
the neighbours who asked to be told ring at once, and the notice goes by itself at its hour. Ideas 3 ("Chambita hoy") and 21 ("Últimos del día"), with the owner's yes of
25 December 2026.

**State: REAL.** Tested against a database and in a browser with two people. Nobody has really used it yet, and no notice of it has rung on a real telephone.

## How it goes

- `/hoy` shows what there is where they live, with a bar that empties until its hour. The blackboard says how many there are, and it is the true number.
- "Poner un aviso": what, how much, until what time, in which town. Free. With an account, a confirmed email and a WhatsApp number.
- "Que me avise": of work, of food, in the towns that they choose. A town includes its villages, and a village hears its town.
- Said to Roxi ("necesito a alguien para cargar una mudanza hoy, pago 400", "me quedaron 12 nacatamales a 30") she writes the notice and hands it over; **they** look at it and put it up. It
  travels after the "#" of the address, so it reaches no server before that.
- They talk on WhatsApp. Yavaya takes no part in the agreement, charges nothing and holds no money.

## What protects them

- Work without pay does not go up. A notice that asks for money, a code or details, or has a link, is refused: it is read by the same part that tells a fraud (`writing/scam.ts`).
- The telephone is only seen by somebody with an account. Who they are is shown with since when they are here.
- Two people who blocked each other neither see nor are told of each other.
- Any notice can be reported, to `/admin/app`. "Actuar" takes it down.
- Under the page: nobody who gives work asks for money first, and "Avísame cuando llegues" (NEAR.md) for whoever goes where they do not know.
- Three open at once and six a day for each person; ten calls a day for each neighbour. Nothing is left of a notice two days after its hour.

The numbers are `TODAY_RULES`: Yavaya's own, flagged in CONFIGURATION.md.

## Where it is

| What | Where |
|---|---|
| Putting up, ringing, listing, erasing | `src/server/domains/today/service.ts` |
| What Roxi understands and answers | `roxi/writing/today.ts`, `reply-today.ts` |
| The page, its form and the sign | `src/app/hoy/` |
| Words | `src/i18n/dictionaries/today.ts` |
| Erasing by the clock | the job `today-upkeep` |

## Checked by

`tests/unit/today.test.ts`, `tests/integration/today.test.ts`, `tests/e2e/roxi-fourth.cjs`.
