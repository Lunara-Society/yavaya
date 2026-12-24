# The papers that Roxi writes (24 December 2026)

> "What is most important is Roxi always make anything easier." — the owner

Many people here pay somebody to write what is always the same: a receipt, a
debt in parts, a resignation, a complaint. `/roxi/cartas` has fourteen. They
fill themselves in while somebody answers a few questions, are signed with a
finger, and leave as a PDF by WhatsApp. No account, no cost, no model.

| Part | Where | State |
|---|---|---|
| What each paper asks for | `src/server/domains/roxi/letters/kinds.ts` | REAL |
| Its words, in Spanish and English | `src/i18n/letters/{es,en}.ts` | REAL |
| Amounts in words, dates of payment, totals | `letters/{number-words,dates,write}.ts` | REAL |
| The sheet, the signature, the PDF | `src/ui/roxi/letter/` | REAL. Checked in Chromium; not yet on a real telephone |
| Roxi's tool `prepare_paper` | `docs/roxi/tools.json` → `/api/roxi/letters` | BUILT: attach to both live agents when ElevenLabs is paid (GUIDES.md) |
| The same for a member's Claude or ChatGPT | `connect/guides.ts` | REAL once published |

## Rules

- **What is written never leaves the telephone.** The page works it all out
  there. Only a name, a place and a telephone are kept, on that telephone, and
  only if its owner ticks the box.
- When Roxi writes one, what she was told comes in the body of the request, is
  written and forgotten. The link that she gives carries it after the `#`,
  which no browser sends, and the page takes it out of the address at once.
- **Never the number of an identity document.** There is a line to write it by hand.
- What is missing is a blank line, so an empty paper can be printed and filled in with a pen.
- **No law is cited in a paper.** Laws are in the guides, with their source. The
  papers ask for "what the law owes me" and no more.
- The page says what a paper is not: a signature with a finger is for between
  people, and an authorisation does not replace a power of attorney.
- Nothing about illness (the note for the school asks for "the reason" and
  Roxi is told never to write an illness): see GUIDES.md, "Left out on purpose".

## One drawing

`paint.ts` draws the sheet on a canvas, and the same drawing is what people see
while they write, the small ones on the table, and what goes into the PDF: what
they send is what they saw. `pdf.ts` is a PDF of pictures, so its text cannot
be selected; "Copiar el texto" is for that, and whoever hears the page gets the
whole text of the paper.

## Adding one

`kinds.ts` (what it asks), `es.ts` and `en.ts` (its words), its page's name in
`LETTER_PAGES`, the list in `tools.json`. `tests/unit/roxi-letters.test.ts`
holds them together; `tests/e2e/roxi-letters.cjs` fills and photographs all of
them.
