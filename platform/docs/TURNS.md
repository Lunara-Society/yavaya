# "Reserva tu turno" (26 December 2026)

Whoever attends people by the hour (a barber, nails, a mechanic) puts their week and what they do. Whoever wants a turn picks a free time from a link.
Nobody calls, nobody waits for an answer, and two people never get the same time.

- **For whoever wants a turn:** `/turno` finds who takes turns in their town; `/turno/<name>` is the door of one shop; `/turno/t/<code>` is their slip.
- **For whoever attends:** `/turno/agenda` is their day; `/turno/agenda/cartel` is a sign with a QR, to print.
- It is not under `/roxi`, so the store's app opens it too: there is nothing to pay here.
- **Roxi in writing:** "quiero cortarme el pelo mañana en Managua", "soy barbero, abro de lunes a sábado de 8 a 6 y cobro 150 el corte" (she opens the sheet with it
  filled in, and they look at it before saving), "¿qué turnos tengo hoy?". They are also in "¿qué tengo hoy?".

## Whoever wants a turn needs no account

A name and a telephone are enough. In return they get **a slip** whose address nobody can guess: with it they see the turn, change the hour, give it back or put it in
the calendar of their telephone, with an alarm. The telephone keeps the slips by itself. With an account they are also told the day before, an hour before, and if anything changes; without one, the page
says honestly that nobody will tell them, and offers the calendar and WhatsApp.

A shop that somebody plays jokes on can ask for an account, and can refuse a number (and take them all back). From here comes also: three turns to come for one telephone with one shop, eight in all, and a limit of turns
that one shop may be given in a day. That one is counted by what **was booked**, not by what was tried: otherwise anybody could close a shop by hammering at its door.

## Two people, one chair

The shop's row is locked before looking at the hours, so forty people pressing at once get one turn between them (there is a test that does it). A page that stayed open for a while
still works: what is checked is whether that time fits now, not whether it was on the list.

Hours are kept as minutes of the day in the clock of the shop's town, and the turns as instants. The names of the days begin on Sunday.

## What is kept, and for how long

| What | How | Until when |
|---|---|---|
| Name, telephone and note of whoever books | sealed; only the shop opens them | a week after the day of the turn |
| The code of the slip | sealed, and a mark of it to find it | the same |
| A number that the shop refused | only a mark of it, made with our key | the shop takes them back, or closes its account |
| Name of the shop, where it is, hours, prices, WhatsApp | public: it is its door, and the form says so | the shop closes its account |

A mark is not a secret from us: telephones are short and whoever has our key could try them all. So no page says that "nobody can read it".

**Notices to the shop never carry the name of the customer**: a telephone on a counter is read by whoever passes.

Closing an account tells the other side first, then erases (`closeTurnsOf`). A shop that somebody reported is taken down, not erased, until the team has looked.

## Left out on purpose

- **No health trades** (doctor, dentist, psychologist, laboratory). An appointment with one of them says something about somebody's health, and that is another kind of data, another law
  and another decision: the owner's, with a lawyer.
- **One agenda is one person who attends.** A barber's shop with three chairs is three agendas for now.
- **No "take a number"** for places that attend by order of arrival.
- **No payment and no deposit.**

| Part | Where |
|---|---|
| The numbers | `TURN_RULES` in `src/config/business-rules.ts` |
| The words | `src/i18n/dictionaries/turns.ts`, and "Si reservas o das un turno" on the privacy page |
| Gaps, times and the sheet's hours | `src/ui/turns/times.ts`, `say.ts` |
| The clock, the picker, the slips | `src/ui/turns/dial.tsx`, `picker.tsx`, `slips.tsx`, `calendar.ts` |
| The server | `src/server/domains/turns/` (`shop.ts`, `customer.ts`, `clock.ts`) |
| Roxi | `src/server/domains/roxi/writing/turns.ts`, `reply-turns.ts` |
| The job | `turns-upkeep`, every 15 minutes |
| Tests | `tests/unit/turns.test.ts`, `tests/integration/turns.test.ts`, `tests/e2e/turns.cjs` |

## Still not known

No real shop has used it, nor has it been on a real telephone. Whether a barber keeps it open between one customer and the next is what matters most, and only one of them can tell.
