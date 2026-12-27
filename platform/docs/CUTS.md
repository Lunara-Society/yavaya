# "¿Cómo lo corto?" (27 December 2026)

Whoever puts up a fence or a roof buys rods of 6 metres and needs 8 pieces of 1.20 and 5 of 0.85. How many to buy, and how to cut them so that little is left over?
Many buy one or two too many. Here they write what they need and see how many to buy and where to cut, drawn to scale. Free, without an account. It came from the list of
the owner's assistant (docs/roxi/SCHOOL.md): "cutting stock with little waste".

- **Page:** `/cortes`. Outside `/roxi`, so the store's app opens it too: there is nothing to pay here.
- **Roxi in writing** and on WhatsApp: "tengo varillas de 6 metros y necesito 8 de un metro veinte y 5 de 85 cm", "¿cuántos pedazos de 45 cm salen de un tubo de 20 pies?". She
  answers right there, and her link opens the page with the job already in it (`writing/cuts.ts`).

## It costs nothing, and nothing of it leaves

It is worked out by the telephone. The link that somebody sends carries only numbers, after the "#", which a browser never sends to us. `tests/e2e/cuts.cjs` reads the requests to prove it.

## How it finds the way

`src/ui/cuts/plan.ts`, on whole tenths of a millimetre (an inch is 254 of them, a foot 3,048), so nothing is lost to a rounding. Each piece takes its cut with it; the last one of a bar may need none.

1. It fills each bar as well as it can, beginning with the longest piece that remains.
2. It tries other orders, the same ones each time: whoever asks twice is told the same.
3. When that is more than what is needed at the very least, it goes through every way that matters with one bar less, up to a number of steps.

**"Con menos no alcanza" is said only when it has been proved.** Otherwise: "No encontré cómo hacerlo con menos". With as many bars, it prefers the way that leaves one long piece, which is still good for
something. The tests compare it with every possible way of small jobs, and check on 150 bigger ones that no piece is missing and no bar is too full.

## Rules

- **It only counts lengths.** It says nothing about what a rod or a board holds, which one to buy or how to join it, and says so on the page. Do not add such a sentence without a source that was read.
- What each blade takes is its usual thickness: a hacksaw 1.5 mm, a disc 3 mm, a wood saw 3.5 mm. They choose theirs.
- Lengths keep their exact measure when the unit is changed: 6 metres are not 19.69 feet.
- The "vara" is not a unit here: it is not the same in every country.
- Sheets (zinc, plywood) are not cut here: that is another sum.

## Checked by

`tests/unit/cuts.test.ts` (the ways of cutting, lengths, what Roxi hears) and `tests/e2e/cuts.cjs` (a phone; it only reads, so it runs on the live site too). **Not known:** how it goes in a real workshop.
