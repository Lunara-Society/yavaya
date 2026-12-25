# "¿Será una estafa?"

Somebody pastes the message that they were sent, or shares it from another app of the phone, and Roxi says what it has in common with
the ones that take people's money, why each thing is a sign, and what to do. For everybody, without an account, on the page and on
WhatsApp. Built on 25 December 2026.

**State: REAL.** It reads by exact words, on our server, without any AI and without cost. The message is read and forgotten; what stays
for 30 days are marks that cannot be read, to warn whoever gets the same one (`SHIELD.md`).

## What she says

| Level | When | What is seen |
|---|---|---|
| `stop` | Two signs together, or one that is enough by itself (a code, a password, a payment that cannot be returned) | A stop sign: "Esto parece una estafa" |
| `careful` | One sign | A triangle, and she asks what it wants of them |
| `yours` | A code of their own that a machine sent | A triangle: "Ese código es tuyo, y no es para nadie más" |
| `none` | Nothing of the most common | That she sees none, **that this does not make it safe**, and the same question |

The question is "¿te piden dinero, un código o tus datos?". A trick that nobody has seen yet still ends in one of those three, so what
they answer decides more than her words do. Whoever already paid or gave a code gets what to do now.

- **She never says that a message is safe.** A test looks for it in both languages.
- **A kidnapping or a threat** gives the number of the police of their country at once.
- **The link** is read, never opened: she says where it really leads, and whether it hides it.
- "Avisar a mi familia" opens WhatsApp with a warning written. They send it.

## How good it is

| Measured on 25 December 2026 | Right |
|---|---|
| Messages like the ones that go around, used to write the words | all of them |
| Honest messages of neighbours, schools and shops, used to write the words | left in peace |
| `LAST` in `tests/fixtures/scam-messages.ts`: 8 frauds that it had never seen | warns of 5 |
| `LAST`: 6 honest messages that it had never seen | a mild caution on 1 |

So **three of eight new ones pass without a warning**, and that is why she asks instead of saying that all is well. Never copy a
message of `LAST` into `scam.ts`: those are the exam. In English she knows far fewer phrases than in Spanish.

## Where the signs come from

The police of Guatemala, the FTC, WhatsApp's own help and the press of Honduras, El Salvador and Panama: `SCAM_SOURCES`
(`guides/facts.ts`), shown under each answer. A sign or an advice is not added or changed without a source that was read.

## Sharing to her

`/roxi/compartir` receives what is shared from another app when Yavaya is installed on the phone (`manifest.ts`, `share_target`). It
answers with the address of the chat and the message after the "#", which no server sees. The browser sends it to us once in the body
of that request; nothing of it is written anywhere. Not in Google Play's app, where `/roxi` is closed.

## Checked by

`tests/unit/roxi-scam.test.ts`, `tests/e2e/roxi-third.cjs`.
