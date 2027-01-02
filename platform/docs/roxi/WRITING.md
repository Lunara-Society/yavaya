# Writing and talking to Roxi

*25 December 2026. Asked for by the owner: "Even if Roxi can't speak now and ElevenLabs isn't connected, doesn't mean we
can't significantly improve Roxi's skills and capabilities", and "Continue improving Roxi's skills and capabilities".*

Roxi understands and answers **in writing on Yavaya's own server**. No model is called, nothing is paid for and nothing of a
conversation is kept. She is on the page **`/roxi/chat`** ("Habla con Roxi"), for everybody, and she answers on **WhatsApp**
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
| **Talking to her on the page**, and her answers out loud (25 December, second round) | REAL in the page and in tests; the recognition and the voice are the telephone's and were tried with stand-ins, not yet on a real phone |
| **She writes the ad with them**, and they publish it | REAL |
| **Their notebook**: sales, expenses, who owes and who paid, with a yes | REAL, with an account |
| "Avísame cuando aparezca una refri" | REAL, with an account |
| Voice notes and photos on WhatsApp, without ElevenLabs | NOT IMPLEMENTED: she says that she cannot hear or see them now |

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
   that she did not understand. Some things are heard by a rule and not by how near they sound: what a thing costs is decided by the thing
   (`thingPriced`), because "¿cuánto cuesta una refri?" sounded like the light it spends, and "una cama" like moving house.
5. **`reply-known.ts`: what she carries with her** (guides, sums, emergencies, frauds), without a database: it also runs on a telephone without signal (AWAY.md).
   **`reply.ts`: the rest of the answers.** The only part that touches the database: looks for ads (docs/SEARCH.md: by any
   name of the thing, with the price and the "que no sea"), works out the sum and always says with which numbers, prepares the paper with the amount in it,
   keeps a reminder. `asText` writes the same answer for WhatsApp.

6. **What a teacher taught her** (SCHOOL.md): recipes and answers for what the exact part does not do.
   **`meaning.ts` and `care.ts`**: which of them they mean, when they use other words, and whether it is about somebody's body (below).
7. **`answer.ts`: her brain**, when the exact part does not know or when it is about writing and thinking (BRAIN.md). Without its key everything above is all there is.

The words are in `src/i18n/writing/{es,en}.ts`. The website says "tú"; she understands "vos".

## What words mean (31 December 2026)

By words alone, "quiero medir el hueco donde va el ropero" had nothing in common with the lesson "Tomar medidas del espacio para un
mueble", and she said that she did not understand. On the night of 30 December, with 475 lessons in use, one of every three everyday
ways of asking got nowhere near its lesson. Now she has a sense of meaning. **It is a table of 42,048 words in a file of 8.6 MB on
our server**: each word points somewhere, a message is its words added up, and two messages about the same thing point the same
way. No model runs, nothing is sent anywhere, it costs nothing, and a message takes less than a tenth of a millisecond. She learned it
once, on our own machine (`scripts/roxi-meaning`, with where everything comes from and its licences).

- Words are kept **by their sound**, so "kiero aser" is "quiero hacer"; an ending is taken off ("mandársela", "papelitos"), and a
  slip of the thumb is mended in a long word. The words of our countries are in it: pisto, chamba, pulpería, ropero.
- **A word that she never met counts as one**: it points nowhere, and makes her less sure.
- Only on the server: a telephone without signal (AWAY.md) goes on by words alone, and so does she if the file is missing (she says it once in the log).

**`school/nearest.ts`: the lesson that they mean.** Everything that she does by herself is asked the same, and a lesson answers
only when it is clearly nearer than any of that. When its words say one thing and its meaning another, it does not answer: it is
offered. In doubt she puts up to three before them; and under an answer of her own, "¿O buscabas alguna de estas?", when a lesson is nearer.

**`care.ts`: is it about somebody's body?** She gives no advice on that, so what matters is to hear it. By single words she missed
"tengo un bulto en el seno" (cooking) and sent "la camisa tiene una mancha de grasa" to a doctor. Three things are looked at now:
the words of an illness, or of something wrong with a part of a body (`care-words.ts`); how much every word tells of it, learned
from thousands of sentences; and how near the whole of it is to ways of telling it. What she answers did not change.
**Somebody who is sad is listened to** (`SORROW`): "me hace falta mi mamá", "me siento vacía" and "me duele el alma" used to get "ask a doctor". Whoever
may hurt themselves is heard before any of this, by exact words, as always.

| Measured on 31 December 2026 | By words alone | Now |
|---|---|---|
| 40 questions for lessons, written when all was finished: reached | 0 | 20 (11 at once, 9 to press) |
| of those 40, led to another lesson | 0 | 3 (the right one is offered under it in 2) |
| The first 154, used to choose the numbers: reached | 13 | 87 (14 at once, 73 to press) |
| Her own 263 questions, taken by a lesson | 4 | 3, all to write a text that a guide only explains |
| 40 messages about somebody's body, written when all was finished: "ask a doctor" | 13 | 32; and 36 since the four words that were missing went in |
| of 40 like them about something else ("el ojo de la aguja"): "ask a doctor" | 8 | 5 |
| The first 140 about a body, used to find what was missing | 86 | 137 |
| 2,481 names of lessons and ways of asking for them: "ask a doctor" | 43 | 2 |
| 5,600 sentences of all kinds, some of them about an illness | 124 | 76 |

The questions of the exams (`tests/fixtures/roxi-lessons-asked.ts`, `roxi-care-asked.ts`) were written before looking at what she did with them. **Never copy
one of them into a lesson, a phrase, `care-words.ts` or `scripts/roxi-meaning`.** Those about lessons are a little easier than life, because the
team wrote both the questions and the extra ways of asking; and harder, because the teacher's own ways of asking are not in the exam. `tests/unit/roxi-meaning.test.ts` holds the numbers.

**"Número" and "me llamo" are no emergencies any more.** While she learned, both came only in "¿a qué número llamo?", so "hay un número mal en la
hoja" got the numbers of the ambulance. Now it has to sound like an emergency without them too, unless they ask whom to call or name who comes (`hear.ts`).

## Selling, the notebook and what they wait for

Read by exact words and by how they sound ("bendi 300", "me deve 200"), and not by what she learned: it is money. Each one is
a file that reads and stores nothing, and `reply-*.ts` does the rest.

- **`ad.ts`, an ad.** "Vendo cama matrimonial, casi nueva, en 200 dólares, Masaya" is read whole. What is missing is asked one
  thing at a time: what, how much, how it is, what else. For "¿cuánto pido?" she looks at what similar ads ask, and says when
  there are too few. At the end there is a link to `/mercadito/listo` with the ad after the "#", which no server sees. She
  publishes nothing: the photo, the town and the button are the seller's. Afterwards "el precio es 180" or "agrégale que tiene
  garantía" change it. She does not write ads for weapons or drugs (`NEVER`): that is her manners, not a rule of the Mercadito.
- **`notebook.ts`, the notebook.** The same one as `/roxi/negocio` and the app's libreta: every total is the database's. She says
  back what she understood and writes with a yes. "María" is found as "Doña María"; with two of them she asks which. "Mi jefe me
  debe" and "un cliente me debe y no paga" are not for the notebook: they want advice, and have it. She never calls profit
  what is only money in less money out. The page names each message (`id`), so a "yes" sent twice writes once.
- **What they wait for.** When nothing is found she offers to tell them; "avísame cuando…" does the same. It is a watch of
  their memory (`world.ts`), which now finds things without accents and by their other names ("nevera" finds "refrigeradora").
- **A member is received by name**, with the reminders and tasks of today (`hello.ts`). Nothing private and no debts.
- **`/admin/visitas` counts how the messages end**: answered, in doubt, not understood, an ad, a note. Never what they said or who.

`tests/unit/roxi-selling.test.ts` goes over every phrase she was taught and fails if one of these takes it over.

## Talking

`src/ui/roxi/listening.ts` and `aloud.ts`. The browser turns the voice into words (Chrome does it at Google, and the page says
so); the telephone's own voice reads the answer. It costs nothing, and it is **not Roxi's voice**: the page says that too.

- Whoever talks is answered out loud, and when she asked something the microphone opens again by itself: a whole ad needs one
  touch. Silence, a letter typed or "Callar" end it. Whoever writes is answered in silence, with "Escuchar" under each answer.
- What is read is the answer and not the screen: "C$1,800" is "1800 córdobas", 118 is "uno uno ocho", addresses are left out, and
  the choices go last. It is said in short pieces, because some voices stop in the middle of a long one.
- Without recognition (Firefox) there is no microphone, and without a Spanish voice there is no "Escuchar".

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
- **On WhatsApp she keeps nothing**, writes no notebook and makes no reminders: she says where on the site. An ad she does write there: it is only a link. If somebody is in danger or asks for
  a person, the conversation is handed to the team.
- **Not in the store app**: `/roxi` is closed there (STORE-VISIT.md), and her panel does not offer the page. She works out
  loans, which the store app declares that it does not do.
- **Limits**: `RATE_LIMITS.roxiWrite` on the page; `WHATSAPP_RULES.writtenMaxAnswersPerHour` on WhatsApp, where ElevenLabs is
  tried again every `askAgainAfterMinutes`.

## With free hands

"Manos libres" on `/roxi/chat` opens her whole screen (`src/ui/roxi/stage.tsx`): her Halo, what is heard and what she says in letters
that are read from a table, and one button. She listens again after every answer, and stops when nobody speaks: she does not go on
opening the microphone by herself. The screen stays on. Three things that can be said are shown until they say something, and a test
checks that each of them works. The button is there only where the browser has both a microphone it can turn into text and a voice of
their language. The same conversation is behind it, whole, when they leave.

## What came with it on 25 December 2026

- `ALERTS.md` (one level up): her reminders ring on the telephone, and repeat every 4, 6, 8 or 12 hours, every day, on weekdays, every week, month or year. **She
  repeats them on Pro and Max**, as the owner's plans say (`ROXI_PLANS`); on the free plan she says it once and gives the button for Google Calendar, which repeats it for free.
- `SCAMS.md`: a suspicious message. `LIST.md`: the shopping list.
- `BRAIN.md`: a free AI behind her. `PRICES.md`: what basic things cost. `DATES.md`: papers that run out, and "¿cómo te fue?". `AWAY.md`: without signal. One level up, `NEAR.md`: arriving
  well and earthquakes, and `TODAY.md`: work and food for today.

## At a glance (1 January 2027)

In the city by night (docs/LOOK.md, "The box") the home page has one box, and she answers in it while somebody is still writing (`glance.ts`). It is asked
again at every pause, so **nothing may happen by asking**: nobody's list grows, no reminder is kept, no suspicious message is counted, her brain is not asked,
nothing is added to what she was asked today, and she does not look at who they are.

- What lacks one detail is asked there, and the answer goes on in the same sentence: "cuánto me toca de aguinaldo", and then ", gano 9000".
- What she knows or looks up, she says there: a sum with its numbers, a price of the country's own office, a guide, a fraud, the telephones to call.
- What she does *with* somebody (a letter, an ad, the notebook, a reminder) is begun on her own page, with what they wrote already in it. In the box she only
  says that she can.
- A thing to look for is not hers: she says which thing it is ("¿dónde venden gas?" is gas), the districts answer, and she says nothing.
- What she did not understand, she says, as on her own page. Nobody is told that "me caí de la moto" is not published.
- Danger answers alone. Nothing for sale stands beside it. Its telephones are for whoever comes from the store app too, where the rest of her is not.

## Where people find it

The home page ("¿No sabes por dónde empezar?"), her button on every page for whoever has no account, the menu and the foot of every page,
the shortcuts and the share menu of an installed telephone, `/roxi`, the guides page (what its search does not find goes on with her), and her own
panel: when her voice does not start, it offers to go on in writing with what they had asked.

The search of Mercadito and of the boards is the same one that she uses (docs/SEARCH.md). For a room or a house she looks on the board of Hogar as
well, and when there is nothing in the town that they said, she looks in the others and says so.

## Checked by

- `tests/unit/roxi-writing.test.ts`: the exam, danger and its false alarms, reading, whole conversations, every button in both languages.
- `tests/integration/roxi-writing.test.ts`: the address the page uses, ads, reminders once and at the right hour, never-keep, WhatsApp.
- `tests/integration/at-once.test.ts`: what she may say at a glance, and that nothing happens by asking.
- `tests/integration/whatsapp-inbox.test.ts`: the fallback inside the real WhatsApp path.
- `tests/e2e/roxi-writing.cjs`: a phone and a computer, going to a paper and back, without connection, clearing it.
- `tests/unit/roxi-selling.test.ts`: the ad, the notebook, what they wait for, and what is read out loud.
- `tests/e2e/roxi-voice.cjs`: a conversation by voice from beginning to end, silence, no permission, the ad and the notebook.
- `tests/e2e/roxi-third.cjs`: free hands, the suspicious message, the list without signal, sharing, and a telephone that rings.
- `tests/e2e/roxi-fourth.cjs`: prices, her brain with a stand-in, a photo, two people arriving, a paper that runs out, a notice for today. `tests/e2e/roxi-away.cjs`: with the network cut off.
- `tests/look`: the page against its approved pictures.

## Next

- When ElevenLabs is paid, her voice answers first again and this is the net under it.
- Teach her from what people really ask. That needs their words, and none are kept. How many times she did not understand is
  counted now (`/admin/visitas`); anything more is the owner's decision.
- Try the voice on real phones: which Spanish voice each one has, and whether the microphone opens by itself.
