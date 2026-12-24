# What Roxi remembers

The owner's aim (24 December 2026): Roxi always makes things easier and always
remembers, as well as ChatGPT does. His choice for how: **ask once, then
remember as naturally as possible**. This is step 1 of 4: the permission and
the page. Step 2 (learning from each conversation), step 3 (knowing the member
from the first "hola") and step 4 (speaking first, once a day at most) are not
built.

| Part | State |
| --- | --- |
| The permission (`/roxi/memory/permiso`) | REAL |
| "Mis cosas con Roxi": see, correct, make private, delete, forget everything | REAL |
| Private things and their PIN | REAL. A fingerprint instead of the PIN needs the app: NOT IMPLEMENTED |
| Roxi saving on her own when allowed | The server and the browser are ready. Her live instructions at ElevenLabs have to be updated from `prompt.md` and `tools.json`; until then she asks every time, which the server accepts |
| Learning by herself from conversations | NOT IMPLEMENTED (step 2) |

## The permission

Two switches, **both off** until the member turns them on:

1. **Everyday things**: family, work, likes, plans.
2. **Health, money and faith**, only with the first one on. Nicaragua's Ley 787
   (arts. 6 and 8) and its Decreto 36-2012 (art. 7) ask for an express consent
   of their own for these. A lawyer has not read this yet.

Without an answer, or with a no, nothing breaks: she asks each time. The
answer is audited with the version of the text (`ROXI_MEMORY_RULES.wording`).
Change what the screen promises and that version changes too, which asks
everybody again.

`my_memory` tells her what she may do (`may_save_without_asking`), and
`remember` carries `asked`: true when the member said yes to that very thing.
`asked: false` without the right permission saves nothing and answers
`ask_first`. An agent from before this existed sends no `asked`; it always
asked, so it is believed. Health, money and faith are recognised by the topic
she gives **or by the words** (`topicOf`), in reminders and goals too.

## What is never kept

Passwords, PINs, cards, identity documents, and somebody hurting the member or
their children: a phone is often shared, and the one who reads may be the one
who hurts. `never-keep.ts` refuses the plain cases on the server, for Roxi and
for the member's own form. It will miss clever ones; it is a wall behind her
instructions, not the only one. Espacio Violeta never reaches her at all.

## Private things

Health, money and faith go there by themselves, and so does anything the
member marks. They appear on no other page and no list returns them unless it
asks (`listItems(…, { withPrivate: true })`). Roxi gets them apart from the
rest, with the instruction never to bring them up herself.

With a PIN, they open for ten minutes on the phone where it was entered; until
then the page and Roxi know only how many there are. A forgotten PIN comes off
after signing in again, and the member gets a notice, so that somebody else
doing it does not go unseen.

## Forgetting

One thing at a time, or everything: what she remembers, both permissions, the
PIN, and the written conversations at ElevenLabs, which `roxi-upkeep` deletes
there and retries until it is confirmed. Mi negocio stays: those are the
member's accounts, with their own page.

## Checks

`tests/integration/roxi-memory.test.ts`, `tests/unit/roxi-never-keep.test.ts`,
and in a browser `tests/e2e/roxi-memory.cjs`.
