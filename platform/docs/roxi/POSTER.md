# "Roxi te hace la imagen" (27 December 2026)

What somebody sells, or has to say, made into a picture: tall for a WhatsApp status, for a post, or a sheet of letter paper as a PDF. They write a
name and, if they like, a price, a line, a list and a photo of theirs. Free, without an account.

It is the first of the "execution systems" that ChatGPT advised (docs/roxi/SCHOOL.md): Roxi does not only say what to write, she hands over the
thing finished.

- **Page:** `/imagen`. It is not under `/roxi`, so the store's app opens it too: there is nothing to pay here.
- **Roxi in writing:** "hazme un cartel para vender nacatamales a 80", "necesito un letrero que diga cerrado por hoy". She opens the page with it
  written. And every text that she writes with somebody has a button, "Hacerlo imagen".

## It costs nothing, and nothing of it leaves

It is drawn by the telephone of whoever makes it. **Neither the photo nor what they write reaches us**; the page says so and
`tests/e2e/poster.cjs` reads every request to prove it. The photo is drawn again, so the place and the hour that the camera wrote inside it stay behind.
There is no counter of how many are made: we do not know, and that is right.

**What comes in a link** goes after the "#", which a browser never sends, and is taken out of the address as soon as it is read. Because it is read on
*our* page it carries only what is sold and its price: no telephones and no addresses (`link.ts`). A text that she wrote with them goes whole, in this
tab of the browser (`sessionStorage`), and is taken out the moment it is read.

## The designs

Four ways, eight colours, three shapes, with or without a photo. The words decide how big they are written: all the blocks are measured together and
made smaller together (`stack`), so a short title is enormous and a long one still fits.

| Design | What it is | Without a photo |
|---|---|---|
| Portal | The photo in a doorway like those of our old towns | A cloth in the doorway, with the price on it |
| De lado a lado | The photo from edge to edge, and the words on its own colour | A woven cloth |
| Con marco | All in the middle, with its frame: menus, notices, invitations | The same |
| Letras grandes | Two blocks of colour, to be read from across the street | The stripes of a blanket |

- The cloth is stepped diamonds, as they are woven on a backstrap loom. No circles, sparks or confetti (the design standard).
- Every colour is measured in `tests/unit/poster.test.ts`: 7 to 1 for what is written, 4.5 to 1 on the plate.
- WhatsApp lays its own things over the top and the foot of a status: nothing is written there (`EDGE`).
- "Hecho con Roxi · yavaya.lat" is small at the foot and they can take it off: the picture is theirs.

## What it does not do

It invents no picture of a product: a photo of what is not there sells something false. It writes no text by itself; for that she has her recipes.
It publishes nothing: they press "Mandar", and the telephone asks to whom.

| Part | Where |
|---|---|
| How much fits, and the shapes | `src/config/poster.ts` |
| The words, in Spanish and English | `src/i18n/poster/{es,en}.ts` |
| The drawing | `src/ui/poster/draw.ts`, colours in `looks.ts` |
| The page | `src/ui/poster/poster.tsx`, `src/app/imagen/` |
| The link | `src/ui/poster/link.ts` |
| Roxi: understanding | `src/server/domains/roxi/writing/poster.ts` |
| The PDF | `src/ui/roxi/letter/pdf.ts` |
| Tests | `tests/unit/poster.test.ts`, `tests/e2e/poster.cjs` |

## Still not known

How it goes on a real telephone, above all "Mandar" on a Samsung and inside the store's app.
