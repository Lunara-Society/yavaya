# "Tus papeles en un PDF" (31 December 2026)

Offices, schools and jobs ask for papers "scanned, in one PDF". There is no scanner at home, a photo comes out crooked and with the shadow of the hand,
and the programs that do it ask for a card, an account, or keep the papers. Here they take the photos and get one clean PDF. Free, without an account.

- **Page:** `/fotos-a-pdf`. It is not under `/roxi`, so the store's app opens it too: there is nothing to pay here.
- **Roxi in writing:** "¿cómo paso unas fotos a PDF?", "quiero escanear mi cédula", "me piden los papeles en un solo archivo". She takes them to the page.
  Whoever wants to open, sign or translate a PDF that they already have is asking for another thing, and she does not answer with this.

## Nothing of it leaves their telephone

An identity card is the most delicate thing a person has. **No photo, no name and no file reaches us**: finding the paper, straightening it, cleaning it
and writing the PDF is all done by their own telephone. The page says so, and `tests/e2e/papers.cjs` reads every request to prove it. Nothing is kept
either: when they close the page the photos are gone, and the page says that too. There is no counter of how many are made: we do not know, and that is right.

The photo is drawn again, so the place and the hour that the camera wrote inside it stay behind.

## How it finds the paper

No model and nothing to download: it is arithmetic over a small copy of the photo, some 320 dots high (`src/ui/papers/scan.ts`), about a quarter of a
second on our machine.

1. **Edges.** Lines that stand and lines that lie, those that have one thing on one side and another on the other for a good part of the way.
2. **Four of them** make a paper when all the way round the inside is lighter than the outside. The line between two tiles has the same on both sides.
3. **Each side goes to where its edge is strongest**, by half dots: two dots off in the small copy are a line of the letters in the large one.
4. **What looks like an identity card** (85.6 by 53.98 mm, lying) may have a dark band on top that looks like the end of it: it looks further out.
5. When it is not sure it says nothing and shows the whole photo with four corners to be dragged. It never cuts a paper on a guess it does not believe.

**How well**, over photos made by a program with papers whose corners are known, on wood, tiles, checked cloth, dark and light tables, with shadows:

| | Right |
|---|---|
| 60 photos that were never looked at while it was being made | 54 |
| of them, on a checked cloth (the hardest) | 7 of 12 |
| Half of the right ones have their worst corner within | 0.4 % of the photo |

**These are not real photos.** They say that it works, not how it goes on a kitchen table in Estelí. In every photo the corners can be moved with a
finger, and a glass shows what the finger covers. They also move with the arrow keys.

## How it cleans it

The light of the paper is measured square by square and taken out, so a shadow goes and a stamp keeps its colour. Three looks: "Limpio" (white paper with
its colours), "Solo tinta" (black on white, light, for printing) and "Como la foto" (only brought to daylight). An identity card starts with the last one:
whitened, the face on it would be lost.

## The PDF

- Letter sheets, up to twenty (`PAPERS` in `src/config/papers.ts`), in the order they choose. "Buena calidad" or "Liviano", for forms that do not accept heavy files.
- The two sides of an identity card go on one sheet, at their real size, as offices ask for them. They can take the tick away. A card that was not
  recognised can be marked by hand in "Arreglar".
- **It is a plain copy.** The page says that whoever is asked for a certified one has to ask there who can make it. No law is cited and nothing is promised.

## What it does not do

It reads no letters: the PDF is a picture of the paper, its words cannot be searched or copied. It sends nothing by itself: they press "Mandar el PDF" and
the telephone asks to whom. It changes nothing of what the paper says: there is no way to write on it or to rub something out, and there must not be one.

| Part | Where |
|---|---|
| Sizes and limits | `src/config/papers.ts` |
| The words, in Spanish and English | `src/i18n/papers/{es,en}.ts` |
| Finding, straightening, cleaning | `src/ui/papers/scan.ts` |
| The page | `src/ui/papers/{papers,corners}.tsx`, `src/app/fotos-a-pdf/` |
| What goes on each sheet | `src/ui/papers/sheets.ts`, `src/ui/roxi/letter/pdf.ts` (`pdfOfSheets`) |
| Roxi: understanding | `src/server/domains/roxi/writing/papers.ts` |
| Tests | `tests/unit/papers.test.ts`, `tests/e2e/papers.cjs` (its three papers in `tests/fixtures/papers/` are invented) |

## Still not known

How it goes with the camera of a real telephone, how long it takes on an old one, and "Mandar" on a Samsung and inside the store's app.
