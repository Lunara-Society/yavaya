# Roxi's school

*26 December 2026. Asked for by the owner: "I want to establish a connection that let's Dot upload everything Dot is capable of
into Roxi / Therefore it builds itself inside Roxi and after it's done, the connection is taken away". And: "Not that my Dot would
be connected to Roxi so my private information would be public." Dot is ChatGPT's assistant, on his own account.*

**What it is.** A door that only the founder opens. His assistant puts lessons in by it, he reads and publishes them, and the door
closes for good. Roxi keeps what she was taught and is connected to nobody.

**What it is not.** An assistant cannot be copied: its mind and its computer belong to whoever makes it, and so do the accounts it
was let into. What can be handed over is what it knows and what it can write. No request of a member's ever goes to it, so nothing
of its owner can come out, and nobody uses his subscription.

| Part | State |
|---|---|
| Twelve first recipes, by the team (`ours.ts`), on `/roxi/pidele`, in the conversation and on WhatsApp | REAL |
| The class: opening it, handing in, the checks, publishing, deleting, closing | REAL, tested in a browser |
| The founder's own assistant coming in by it | **Not known until it does.** Three ways in, in case one is closed to it |
| Lessons without signal (`AWAY.md`) | NOT IMPLEMENTED: they are on the server |

## The three shapes (`school/lesson.ts`)

- **A recipe**: one to six short questions, one at a time, and a finished text with the answers in it, in several versions. It is
  how an AI's writing gets into somebody who has no model: it costs nothing and is the same every time.
- **An answer**: how to do something, with its steps and, for a fact, the page where it was read and the day.
- **An ability**: what the teacher can do and words alone cannot (the internet, an account, a computer). Roxi does not do it and
  does not say that she does. It is the list from which to build next.

## Who answers what

`writing/answer.ts`: her exact part first; then a lesson; then her brain, if there is one (BRAIN.md); then "¿es alguna de estas?".

- `match.ts` finds the lesson by the words of its ways of asking, weighed by how rare each one is, and not by `learned.json`: a
  lesson has to be found the moment that it is published. `TAKE` goes ahead, `NEAR` offers it.
- A lesson never takes a danger, a sum, a note, a reminder or anything else that she reads by exact words. It may take what she only
  guessed (a guide, a search) when they asked almost word by word for the lesson (`yields` in `play.ts`).
- Measured on 26 December: of 20 new ways of asking, 14 begin the right recipe, 5 are offered it with a button and one begins an ad; of the 2,382 phrases she was
  taught, 18 go to a recipe, all of them to write something, and none that she did herself.
- `play.ts` goes over the messages again each time, as talk.ts does, so what somebody answers to a recipe is on no server. The
  answers are kept away from her exact part: "vendo tortillas" was an answer and begins no ad. A danger or another question leaves
  the recipe.
- With a brain, whoever already told it all (sixteen words or more) gets it written at once, with the lesson as a guide.
- Under each one it says that an AI wrote it and that the team published it.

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

Dot ended the class of 27 December with 463 lessons (63 published) and 325 abilities: nobody reads that one by one on a telephone. So whoever
has the key of the class can also read back what came in, whole (`teach_read`, in pages), and hold back what is better not published
(`teach_hold`: it goes to the ones that he has to look at, and nothing is erased). To put one right, it is handed in again with the same slug.
Publishing is still only his: no tool does it.

## What a lesson has to pass (`school/check.ts`)

Refused, with the reason told to the teacher: anything private (mails, telephones, accounts, keys, links, the founder's own name and
mail; it is not told which word it was); saying that she publishes, sends, buys or enters accounts; health, violence and emergencies;
loans and investments; politics, weapons, drugs, deceit, captchas; a price, a share, a year or a law without where it was read; what
she already does; a recipe that does not close; "vos".

Kept, but not published with the rest (`look`): a fact with its source, a law, health inside a text of the person's own, another
AI's name, a link, advice on passwords. The founder publishes each of those on its own, or sends the file to be looked at (`/admin/maestro/lecciones`).

**A rule does not know everything that is private.** So nothing is published by itself: the founder reads each one, and the page says why.

## Rules

- What comes in is text to be read. Nothing of it is run, and it never becomes an instruction to anybody who works on Yavaya.
- Nobody but the founder opens the class, reads what came in or publishes it.
- A published lesson cannot be changed by the teacher, only deleted by the founder. Deleted, it is in no table.
- How many times each one was used is counted, never by whom or for what.
- Never a lesson about health, first aid, gas or violence: those need a source that somebody read, and have their own documents.

`tests/unit/roxi-school.test.ts`, `tests/integration/connect-teach.test.ts`, `tests/e2e/roxi-school.cjs`.
