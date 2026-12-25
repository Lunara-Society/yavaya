# Dates that Roxi remembers by herself

"Mi licencia se vence el 3 de marzo." She says it back, and with a yes she tells them two months before and a week before. And the morning after an
interview, an exam or an appointment that they had asked to be reminded of, she asks "¿cómo te fue?". Ideas 10 and 11, with the owner's yes of 25 December 2026.

**State: REAL.** Tested against a database and in a browser. No notice of it has rung on a real telephone yet.

## What runs out

- Anything with a date on it: cédula, passport, licence, insurance, a warranty, a contract. "En marzo de 2028" is enough: she keeps the month and says the month.
- `EXPIRY_RULES.daysBefore` is 60, 7 and 1 days; of those that are still to come, the first two. At nine in the morning of where they live.
- It goes on being known after the last notice: "¿cuándo se me vence la cédula?" and "¿qué papeles se me vencen?" have an answer. A new date takes the place of the old one.
- Under the answer goes the guide with the price and what to bring, where there is one (`guideOfPaper`).
- They are on `/roxi/memory#paper`, where they can also be written with a form.
- **Never the number of a document**: `never-keep.ts` refuses it. What the paper is, is sealed with ROXI_KEY; only the date is in the clear, to be able to tell them.
- Without an account she offers the calendar of their telephone.

"¿Qué hago si se me vence la cédula?" is a question for the guides and not a date to keep (`OTHERWISE` in `writing/dates.ts`).

## How it went

- Only after a reminder that does not repeat and is about something to tell (`EVENTS`): "entrevista", "examen", "cita". "Comprar el regalo de la boda" is an errand and is not asked about.
- One question a day. By a notice at ten in the morning, and once when they open the page. It goes away by itself after two days, and when they answer.
- "Bien" and "mal" have their answer. A story of more than five words goes to the brain (BRAIN.md), which is told what it was about only if they gave the general permission and it is not
  delicate.
- What is private is asked without naming it.

## Where it is

| What | Where |
|---|---|
| What they mean | `src/server/domains/roxi/writing/dates.ts` |
| What she answers | `writing/reply-dates.ts`, words in `i18n/dictionaries/dates.ts` |
| When | `roxi/expiry.ts`, `EXPIRY_RULES` (flagged in CONFIGURATION.md) |
| Kept and told | `roxi/items.ts` (kinds `paper` and `after`), `alerts/service.ts` |

## Checked by

`tests/unit/dates.test.ts`, `tests/integration/dates.test.ts`.
