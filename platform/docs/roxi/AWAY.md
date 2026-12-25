# Roxi without signal

On a mountain, on a bus, or with no balance: she answers all the same. "Usar a Roxi sin señal", under the box of the conversation, keeps on the telephone
her exact part, which is not a saved page but Roxi herself working things out there. Idea 6, with the owner's yes of 25 December 2026.

**State: REAL.** Tried in a real browser with the network cut off (`tests/e2e/roxi-away.cjs`). Not yet on a real telephone.

## What she can do without signal

Emergency numbers, to be called. Whether a message is a fraud. The guides, with prices and what to bring. The sums: liquidación, aguinaldo, a loan, splitting
a bill. Letters are only said, because the page that prints them is not kept. The shopping list, on its own page.

What has to be looked up (ads, food prices, reminders, the notebook, the brain) she does not make up: she says that there is no signal, with a button to ask again.

## How it works

- `writing/reply-known.ts` holds every answer that needs no database. The server uses it (`reply.ts` begins there) and so does the telephone (`ui/roxi/away.ts`), so
  there is only one Roxi. A test follows its imports: nothing that lives on a server may get in.
- `ui/roxi/away-kit.tsx` keeps the pages and their files in the browser's own storage, asked for **without a session**: nothing of theirs is in that copy. It is only kept
  when they press, because it is their data plan: some 400 KB more than what the page had already brought. When the site changes, the copy changes by itself the
  next time that they open the page with signal.
- `public/sw.js` gives the copy only when the network failed. The icon on the telephone (`/`) and `/roxi` then lead to her.
- "Quitar" takes it all off.

## Checked by

`tests/unit/roxi-away.test.ts`, `tests/e2e/roxi-away.cjs`.
