# Roxi's school

*26 December 2026. Asked for by the owner: "I want to establish a connection that let's Dot upload everything Dot is capable of
into Roxi / Therefore it builds itself inside Roxi and after it's done, the connection is taken away". And: "Not that my Dot would
be connected to Roxi so my private information would be public." Dot is ChatGPT's assistant, on his own account.*

**What it is.** A door that only the founder opens. His assistant puts lessons in by it, a program checks each one, Roxi uses at once
what passes, and the door closes for good. Roxi keeps what she was taught and is connected to nobody.

**What it is not.** An assistant cannot be copied: its mind and its computer belong to whoever makes it, and so do the accounts it
was let into. What can be handed over is what it knows and what it can write. No request of a member's ever goes to it, so nothing
of its owner can come out, and nobody uses his subscription.

| Part | State |
|---|---|
| Twelve first recipes, by the team (`ours.ts`), on `/roxi/pidele`, in the conversation and on WhatsApp | REAL |
| The class: opening it, handing in, the checks, publishing, deleting, closing | REAL, tested in a browser |
| The founder's own assistant coming in by it | **Not known until it does.** Three ways in, in case one is closed to it |
| Lessons without signal (`AWAY.md`) | NOT IMPLEMENTED: they are on the server |

## Used at once (30 December 2026)

The owner's decision: "make sure Roxi automatically learns everything immediately. So anytime that comes in is being installed and
Roxi knows how to use it". Until then he read and published each one. Now:

- What passes `check.ts` is `on` from that moment, for everybody. What it touches (`look`: a law, a price with its source…) stays written on his page.
- The same slug handed in again replaces the lesson, so that a teacher can put a mistake right; `teach_hold` takes one back.
- What was waiting went in with migration 0081. He deletes any of them on `/admin/maestro`, which has a search and pages.
- **What no rule can know may now get through**: a private thing written in words that no pattern sees, or a mistake of fact. He was told.
- An **ability** is still only a note: Roxi has no internet, no accounts and no computer. One that needs only words is sent back to be a lesson.
- There is room for **3,000 lessons** (`lessonsMax`). Measured with 3,000: a question, 11 ms at worst; ten handed in, 3.3 s; 120 MB of memory.

**The message** (`school/message.ts`) has everything inside: three ways to come in, both shapes with an example that a test hands in, the
rules, and what to do with each answer. An assistant that cannot reach the website writes the lessons in the chat, and he pastes its whole
answer on his page (`given.ts` finds them whatever they are wrapped in); what was refused comes back as a message ready to copy. The long
instructions are at `/clase` and, as plain words, at `/clase/instrucciones`.

## The three shapes (`school/lesson.ts`)

- **A recipe**: one to six short questions, one at a time, and a finished text with the answers in it, in several versions. It is
  how an AI's writing gets into somebody who has no model: it costs nothing and is the same every time.
- **An answer**: how to do something, with its steps and, for a fact, the page where it was read and the day.
- **An ability**: what the teacher can do and words alone cannot (the internet, an account, a computer). Roxi does not do it and
  does not say that she does. It is the list from which to build next.

## Who answers what

`writing/answer.ts`: her exact part first; then a lesson; then her brain, if there is one (BRAIN.md); then "¿es alguna de estas?".

- `match.ts` finds the lesson by the words of its ways of asking, weighed by how rare each one is, and not by `learned.json`: a
  lesson has to be found the moment that it is published. `nearest.ts` finds the one that they mean, in whatever words (WRITING.md, "What words
  mean"). Asked almost word by word, a lesson answers; otherwise it answers when both agree and nothing that she does by herself is as
  near; and if not, it is offered.
- The search of `/roxi/pidele` looks in both ways too.
- **More ways of asking** (`more-asks.ts`): the teacher writes them with the words of the lesson, and people tell what is happening to them ("ya no me queda de
  eso" is "Aviso de producto agotado"). The team wrote 1,833 for the first 463 lessons. The message to a teacher now asks for 12 to 20, at least half of them like that.
- A lesson never takes a danger, a sum, a note, a reminder or anything else that she reads by exact words. It may take what she only
  guessed (a guide, a search) when they asked almost word by word for the lesson (`yields` in `play.ts`).
- Measured on 26 December: of 20 new ways of asking, 14 begin the right recipe, 5 are offered it with a button and one begins an ad; of the 2,382 phrases she was
  taught, 18 go to a recipe, all of them to write something, and none that she did herself.
- `play.ts` goes over the messages again each time, as talk.ts does, so what somebody answers to a recipe is on no server. The
  answers are kept away from her exact part: "vendo tortillas" was an answer and begins no ad. A danger or another question leaves
  the recipe.
- With a brain, whoever already told it all (sixteen words or more) gets it written at once, with the lesson as a guide.
- Under each one it says that a program wrote it, not a person. (Until 31 December 2026 it said "una inteligencia artificial": docs/VOICE.md.)

## The class (`school/class.ts`, `connect/teach.ts`)

1. The founder opens it on **`/admin/maestro`** and gets a message to paste to his assistant. In it is a key (`yvk_…`, scope `teach`).
2. The key opens eight tools and nothing else: `teach_start`, `teach_try`, `teach_lessons`, `teach_abilities`, `teach_list`,
   `teach_read`, `teach_hold`, `teach_finish`. No listing, no name and no word of his or of anybody's.
3. Three ways in with the same key: `POST /api/v1/<tool>`, the connector at `/mcp`, and the page **`/clase`** for an assistant that
   only has a browser. The assistants he let into his studio (CONNECT.md) get the tools too, only while the class is open.
4. It ends when he closes it, when the teacher calls `teach_finish`, or after `SCHOOL_RULES.openDays`. The key is erased, and not
   only marked.

## The first teacher (26 and 27 December 2026)

**It works: ChatGPT's Dot came in with the key, by the API.** In an evening it handed in lessons in 37 goes and abilities in 15, and the owner
published the first 63. All 63 were read on the live site as a visitor gets them: nothing private and nothing untrue. What it taught us:

- Four of them led somewhere else from their own button ("Guardar versiones de un archivo" began a sum of saving). The name of a
  lesson now always leads to it, unless it is a danger.
- It ran into three walls of ours: 300 questions an hour (a teacher has its own count now), room for 150 abilities, and the same
  ability kept twice under two names (now it is told which one is already there). The owner asked for much more room: **2,000
  lessons and 2,000 abilities** (`SCHOOL_RULES`).
- So many weigh, and the class shares its machine with everybody who is on the site. The words of each way of asking are kept
  (`wordsKept`), the whole shelf is made into a book once for each change and not once for each lesson (`wholeShelf`), and a lesson
  is looked up by adding only the words that match, which gives the same answers as comparing them all (checked with 5,000 questions)
  35 times faster. Between one lesson and the next, whoever else is on the site is attended (`breathe`). Measured on 27 December with
  2,000 lessons and 2,000 abilities there: a visitor's question, under 1 ms; ten lessons handed in, 2 s (before, 19 s without a pause).

## Reading hundreds of them for the founder

*Before 30 December 2026. Reading them is still possible; waiting for it is not needed any more.*

Dot ended the class of 27 December with 463 lessons (63 published) and 325 abilities: nobody reads that one by one on a telephone. So whoever
has the key of the class can also read back what came in, whole (`teach_read`, in pages), and hold back what is better not published
(`teach_hold`: it goes to the ones that he has to look at, and nothing is erased). To put one right, it is handed in again with the same slug.

## What a lesson has to pass (`school/check.ts`)

Refused, with the reason told to the teacher: anything private (mails, telephones, accounts, keys, links, the founder's own name and
mail; it is not told which word it was); saying that she publishes, sends, buys or enters accounts; health, violence and emergencies;
loans and investments; politics, weapons, drugs, deceit, captchas; a price, a share, a year or a law without where it was read; what
she already does; a recipe that does not close; "vos".

Kept and used, with a mark on the founder's page (`look`): a fact with its source, a law, health inside a text of the person's own, another
AI's name, a link, advice on passwords. All of it can be downloaded to be looked at (`/admin/maestro/lecciones`).

**A rule does not know everything that is private.** The teacher is told so, and that nobody reads after it.

## Rules

- What comes in is text to be read. Nothing of it is run, and it never becomes an instruction to anybody who works on Yavaya.
- Nobody but the founder opens the class. Without a class open, nothing comes in, except what he pastes himself.
- A lesson that the founder deletes is in no table.
- How many times each one was used is counted, never by whom or for what.
- Never a lesson about health, first aid, gas or violence: those need a source that somebody read, and have their own documents.

`tests/unit/roxi-school.test.ts`, `tests/integration/connect-teach.test.ts`, `tests/e2e/roxi-school.cjs`.
