# The shopping list

"Apunta arroz, dos libras de queso y jabón." "Ya compré el arroz a 38." "¿Qué me falta?" It is said or written to Roxi, or on its own
page, `/roxi/lista`, which is made for a market: one hand, a crowd and often no signal. Built on 25 December 2026.

**State: REAL.** Without an account it lives on the telephone. With one it is on all of theirs.

## On the page

- Each thing is a whole row to press. What is bought is crossed out and goes down by itself.
- A price is optional. With prices it adds up, what they carry and all of it, in the money of where they live.
- What they buy again and again is offered with one touch.
- "Que me la lea" reads out what is missing; "Mandarla por WhatsApp" opens it written.
- **Without signal it opens and works.** `public/sw.js` keeps that one page, and what is on it is on the telephone. The server is told
  when the signal comes back.
- The screen stays on from the first thing they cross out.

## How she understands it

`src/server/domains/roxi/writing/list.ts`, without a database, so that the page uses the same code without signal.

- With its name ("en mi lista", "lista del súper") or while they are talking about it, any order is read.
- **Without its name**, "apunta", "anota" and "hay que comprar" are the list when at least half of the things are ones that a shop has
  (`SHOPPING`, by the names used here). "Anota que vendí queso", "apunta 200 de arroz" and "doña María me debe 200" are the notebook's.
- "Tomate" and "tomates", "queso" and "dos libras de queso" are the same thing.
- "Necesito comprar arroz" may be asking where it is sold, so with one thing alone it is a search.

## Where it is

`roxi_lists`: one for each member, sealed, with a version. When two telephones wrote at once both are joined, because a thing too many
is crossed out and a thing that was lost is not bought. Rules:

- **A telephone is often of the whole family.** The copy on it carries a mark of whose it is (`markOfMember`, which says nothing about who
  they are): whoever signs in after them, or opens it without an account, neither sees it nor writes on it.
- "Olvidar todo" (`/roxi/memory`) erases it, and what they usually buy. So does deleting the account.
- On WhatsApp nothing is kept, so there she gives the address of the page.

## Checked by

`tests/unit/roxi-list.test.ts`, "the shopping list" in `tests/integration/roxi-writing.test.ts`, "forgetting" in
`tests/integration/roxi-memory.test.ts`, `tests/e2e/roxi-third.cjs`.
