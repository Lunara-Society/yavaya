# Writing to Roxi

*25 December 2026. Asked for by the owner: "Even if Roxi can't speak now and ElevenLabs isn't connected, doesn't mean we
can't significantly improve Roxi's skills and capabilities", and "Continue improving Roxi's skills and capabilities".*

Roxi understands and answers **in writing on Yavaya's own server**. No model is called, nothing is paid for and nothing of a
conversation is kept. She is on the page **`/roxi/chat`** ("Escríbele a Roxi"), for everybody, and she answers on **WhatsApp**
whenever ElevenLabs gives no answer. Before this, whoever wrote on WhatsApp got silence, a member on the site got an error,
and a visitor had no Roxi at all.

She is not a language model and does not pretend to be one: she knows a hundred things to do, recognises thousands of ways of
asking for them, and says "no te entendí" when it is none of them. In exchange she never makes anything up: every number,
price and telephone comes from the same places as on the pages.

| Part | State |
|---|---|
| Understanding, conversation, sums, papers, guides, prices, ads, emergencies | REAL |
| Everyday arithmetic, what day it is and how many are left | REAL |
| Reminders and what to remember, for a member with their yes | REAL |
| WhatsApp when ElevenLabs is silent | REAL on the server and in tests; live once published |
| English | She understands the common ways; the lessons are mostly in Spanish |
| Voice notes and photos, without ElevenLabs | NOT IMPLEMENTED: she says that she cannot hear or see them now |

## How a message is answered

`src/server/domains/roxi/writing/`

1. **`hear.ts`: what do they want?** First the exact words of danger (`FIRST` in `intents.ts`): violence, wanting to die, a
   medical emergency, gas, a crime. Those are never left to a statistic. Then what she learned: a softmax regression over
   words by their sound, pieces of words, words that mean the same in different countries (`SAME`) and the cues of the
   guides. It gives a few likely things and how sure she is, in under a millisecond.
2. **`read.ts`: what facts are in it?** Amounts in digits or words, "9 mil", "a la quincena", dates, hours, countries.
3. **`sums-in-words.ts`**: which of those facts each sum can use, and which one to ask for next.
   `math.ts` does the sums of every day ("el 15 % de 800"), only when the message is nothing else.
4. **`talk.ts`: what to say.** A pure function over the last messages of the person (`REMEMBERED`), gone over again each
   time. So there is no conversation in any database, and the site and WhatsApp talk the same way. In this order: danger,
   the button that was pressed, the yes or no to what she asked, the answer to her question, another subject, or a
   correction of a finished sum. Sure (≥ 0.5) she goes ahead; doubtful, she asks "¿es alguna de estas?"; otherwise she says
   that she did not understand.
5. **`reply.ts`: the answer.** The only part that touches the database: looks for ads (`called.ts` has the other names of a
   thing: refri, nevera), works out the sum and always says with which numbers, prepares the paper with the amount in it,
   keeps a reminder. `asText` writes the same answer for WhatsApp.

The words are in `src/i18n/writing/{es,en}.ts`. The website says "tú"; she understands "vos".

## Teaching her

Add real ways of asking to the lines in `phrases-*.ts`, then:

```
npx tsx --conditions=react-server scripts/roxi-learn.ts          # a minute; writes learned.json
npx tsx --conditions=react-server scripts/roxi-learn.ts --check  # also measures on phrases kept out
```

`tests/unit/roxi-writing.test.ts` fails if the phrases changed and she was not taught again. **Never copy a question of
`ASKED_LAST`** (`tests/fixtures/roxi-everyday.ts`) into a lesson: those 70 are the exam.

| Measured on 25 December 2026 | First | Among three |
|---|---|---|
| `ASKED_LAST`, the word search of the guides page | 38 of 70 | 54 of 70 |
| `ASKED_LAST`, Roxi in writing | 60 of 70 | 67 of 70 |
| `ASKED_LAST`, when she is sure (55 of them) | 51 right | |
| Phrases kept out of the lessons (made hard on purpose) | 63 % | 82 % |

It moves two or three questions up or down each time that she is taught, so the test asks for 56 and 64.

## Rules

- **Danger first, and by exact words.** The numbers come at once, with or without the country, and nothing before them. No
  first aid is explained: `docs/salud` and its sources are the place for that. For gas, the one line of the guide that has a source.
- **Health:** never what to take nor what somebody has. She says who can tell them.
- **She does not know** the weather, the news, results or the exchange rate, and says so.
- **She is not the seller, a shop nor a lawyer**, and says who is. Many who write on WhatsApp think that Yavaya sells the thing in the ad.
- **"No me escriban más"** is heard however it is said, in the middle of anything. On WhatsApp she then stays out of the conversation.
- **She is a program**, and says it when asked and at the foot of the page.
- **Nothing is kept.** The messages come in the body of the request, never in an address (a question that comes from another
  page goes after the "#", which no server sees), and are not written to any log or table. On the phone they live in that
  tab. What stays is only a reminder or a fact that a **member** said yes to, or allowed once (MEMORY.md); what is never
  kept is not kept here either.
- **A wage by the day is not turned into a month's**: it depends on the days they work, so she asks for the month.
- **On WhatsApp she keeps nothing** and makes no reminders: she says where on the site. If somebody is in danger or asks for
  a person, the conversation is handed to the team.
- **Not in the store app**: `/roxi` is closed there (STORE-VISIT.md), and her panel does not offer the page. She works out
  loans, which the store app declares that it does not do.
- **Limits**: `RATE_LIMITS.roxiWrite` on the page; `WHATSAPP_RULES.writtenMaxAnswersPerHour` on WhatsApp, where ElevenLabs is
  tried again every `askAgainAfterMinutes`.

## Where people find it

The menu and the foot of every page, `/roxi`, the guides page (what its search does not find goes on with her), and her own
panel: when her voice does not start, it offers to go on in writing with what they had asked.

The search of Mercadito and of the boards also changed for this: each word counts, in any order and with or without its
accents (`src/server/db/folded.ts`), so "colchon" finds "Colchón" and "casa alquiler" finds "Casa en alquiler". The saved
searches follow the same rule.

## Checked by

- `tests/unit/roxi-writing.test.ts`: the exam, danger and its false alarms, reading, whole conversations, every button in both languages.
- `tests/integration/roxi-writing.test.ts`: the address the page uses, ads, reminders once and at the right hour, never-keep, WhatsApp.
- `tests/integration/whatsapp-inbox.test.ts`: the fallback inside the real WhatsApp path.
- `tests/e2e/roxi-writing.cjs`: a phone and a computer, going to a paper and back, without connection, clearing it.
- `tests/look`: the page against its approved pictures.

## Next

- When ElevenLabs is paid, her voice answers first again and this is the net under it.
- Teach her from what people really ask. That needs their words, and today none are kept. A count of how many times she did
  not understand, without the text, would be the first step; anything more is the owner's decision.
