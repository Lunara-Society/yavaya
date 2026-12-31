# "Compremos juntos": a whole sack between several neighbours

A hundred pounds of beans cost less by the pound than ten bags of ten, and hardly anybody can pay for a hundred pounds. Somebody says what they want to buy, what all of it costs and into
how many parts; the neighbours take parts until none is left, and then they agree on WhatsApp. Idea 20 of the 25 that the owner approved on 25 December 2026.

**State: REAL.** Tested against a database and in a browser with two people. Nobody has really used it yet.

## How it goes

- `/juntos` shows what is looking for neighbours where they live, each with its sack: full up to where the parts have an owner, empty where they are free, and gold where whoever looks is
  choosing. Its colour is that of what is in it (red beans, rice, maize).
- "Empezar una compra": what, what all of it costs, into how many parts, how many are theirs, how long to wait (3, 7 or 14 days), in which town. While they write, the sack shows what each
  part is. When what they wrote says how much there is ("1 quintal", "2 cajillas"), it says how many pounds each one takes home; when it does not ("un saco"), it says only the money.
- When it is one thing whose official price is known (docs/roxi/PRICES.md), it says what the pound comes to next to what the office saw in the shops, with who says it and of which month:
  **also when it is not worth it**.
- "Que me avise": the telephones of the neighbours who asked for it, in that town, ring. It is the same ear as "Hoy cerca de ti" (TODAY.md), and the same limit a day.
- Each time somebody joins or leaves, whoever began it is told. When nobody else is needed, everybody is. If the day comes first, everybody is told that it was not complete, and by how much.
- Whoever began it can keep what is left, say that it is bought, or call it off (and then the others are told). Whoever joined can take more, fewer or none.
- Said to Roxi ("quiero comprar un quintal de frijoles entre 10, cuesta 2600") she does the sum and prepares it; **they** look at it and put it up. It travels after the "#" of the address, so
  it reaches no server before that.

## What protects them

- **Yavaya holds no money, takes none and sells nothing.** Under the page: do not send money before you see the sack; go together, or pay when you are given your part.
- A notice that asks for money in advance, a code or details, or has a link, is refused (`writing/scam.ts`). So is one of medicines: nobody takes what was prescribed to somebody else.
- The telephone of whoever began it is seen by somebody with an account. The name and telephone of whoever joins, **only by whoever began it**. The others see how many parts are left, and no names.
- Two people who blocked each other do not see each other's, are not told, and cannot join.
- The last part cannot go to two people who press at once: the row is locked.
- What each one pays is rounded up to the cent, so that whoever pays all of it does not lose.
- Any can be reported, to `/admin/app`. "Actuar" takes it down.
- Two open at once and four a day for each person; eight joined at once. Nothing is left a week after its day, unless somebody is looking at a report of it.
- Whoever closes their account frees their parts, and whoever waited for a sack of theirs is told that there is none.

The numbers are `TOGETHER_RULES`: Yavaya's own, flagged in CONFIGURATION.md.

## Where it is

| What | Where |
|---|---|
| Beginning, joining, leaving, ending, listing, erasing | `src/server/domains/together/service.ts` |
| Its sums, without reading anything (the page uses them too) | `src/server/domains/together/parts.ts` |
| What Roxi understands and answers | `roxi/writing/together.ts`, `reply-together.ts` |
| The page, the sack and its forms | `src/app/juntos/` |
| Words | `src/i18n/dictionaries/together.ts` |
| Its day, and erasing by the clock | the job `together-upkeep` |

## Checked by

`tests/unit/together.test.ts`, `tests/integration/together.test.ts`, `tests/e2e/together.cjs`.
