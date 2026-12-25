# "El escudo de todos"

When several people bring Roxi almost the same suspicious message, she tells the next one. Number 16 of the 25 ideas that the
owner approved on 25 December 2026. It goes with "¿Será una estafa?" (`SCAMS.md`), and it is what can warn of a trick that her
signs do not know yet: three of eight new ones pass them without a warning.

**State: REAL, and quiet while few people use it.** Nobody hears of others until between 4 and 7 other people have brought the
same message within a month. Without cost and without AI.

## What she says

| What the others did | What changes |
|---|---|
| Between 4 and 7 brought it (`SHIELD_RULES`) | One more line: "Varias personas más me enseñaron casi el mismo mensaje…". From 20 on, "muchas" |
| Two or more of them were asked for money | The same, "A algunas les pidieron dinero", and a caution even where she sees no sign |
| Two or more were asked for a code or their details | "Esto parece una estafa", as with a code that she sees herself |

What the others were asked for is what they press when she asks "¿te piden dinero, un código o tus datos?".

- She never says that a message is safe, nor accuses anybody: telephones are not compared, so nobody can have a number pointed out.
- She never says how many exactly, nor what another person's message said.
- "Lo que anda esta semana", on the page and in her greeting: kinds of messages, when there were 10 or more in 7 days, counting only
  messages that at least two people brought.

## What is kept, and why it cannot be used against anybody

| Kept for 30 days | What it is |
|---|---|
| `shield_messages.marks` | 24 numbers made of its pairs of words (MinHash, `writing/alike.ts`), each sealed with `SIGNAL_PEPPER`. The words cannot be read back |
| `shield_messages.site` | Where its link leads, sealed. Not for places of everybody (Facebook, WhatsApp, Google…) |
| `shield_messages.kind` | What it tries: a prize, a parcel… |
| `shield_people.who` | The account, the network or the WhatsApp conversation, sealed **together with the message**: it counts each person once, and two messages of the same person cannot be joined |
| `shield_people.told` | Money, a code or nothing |

**Nobody can use it to find out whether somebody asked for help.** Whoever sends a threat to one person and then brings it here himself,
to see whether they asked about it, hears nothing: she speaks only when there are several, each message has its own number between 4
and 7, made with the server's key, and she says "varias". A message with a code of their own (`yours`) is not kept at all.

The privacy page says all of this (`i18n/site`). If what is kept changes, that page changes first.

## How well it tells them apart

Measured on the 64 messages of `tests/fixtures/scam-messages.ts` (they are ours, and not real ones that people received):

| | |
|---|---|
| Two different messages taken for the same one | 0 of 2,016 pairs |
| The same with another greeting, another ending, another amount, capitals or no accents | all |
| With two words changed | 57 of 63 |
| With four words changed | 22 of 63 |

Messages of fewer than 8 words are not compared, unless they carry a link.

## The page

`/roxi/escudo` (`src/app/roxi/escudo/`): the box to paste the message, a shield with ten plates, what goes around, and ten traps with
what gives each away. The examples are written by us and say so; a test reads each with `scam.ts` and fails if what is marked is not what
she would see. The box works without JavaScript: it goes the way of what is shared from another app (`/roxi/compartir`). Not in Google
Play's app, where `/roxi` is closed.

## Checked by

`tests/unit/roxi-shield-words.test.ts`, `tests/integration/roxi-shield.test.ts`, `tests/e2e/roxi-shield.cjs`. The job `shield-upkeep` erases.
**Never seen working with real people:** that needs several of them with the same message.
