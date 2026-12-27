# "Repasa para tu examen" (27 December 2026)

A student writes the notes as they come, one line for each thing ("¿Capital de Honduras? Tegucigalpa", "perro = dog"), and the page asks them back. What was not known
comes back soon; what was known waits one day, then three, a week, two, a month. If they said the day of the exam, all of it comes back the day before. To try to remember,
and to do it again some days later, is what makes it stay: it is what Roxi's guide "Tengo un examen" already said, and now there is something to do it with. It came from
the list of the owner's assistant (docs/roxi/SCHOOL.md): "schedule practice according to what a learner recalls". Free, without an account, and with nothing to install.

- **Page:** `/repaso`, open in the store's app too. Doors: the district Aprender, "Pídele a Roxi", `/roxi`, the guide "Tengo un examen" and Roxi when somebody tells her about one.
- **For a classmate, or a whole class:** a link with the cards inside, for WhatsApp.

## Nothing of it reaches us

The notes, what they know and the day of the exam stay in the browser (`localStorage`, `yavaya-repaso-1`). The link carries the cards packed after the "#", which a browser never sends.
`tests/e2e/study.cjs` reads the requests to prove it. When the browser keeps nothing, the page says so instead of losing it in silence.

## Rules

- **She asks; she does not teach.** The questions and the answers are theirs, or of whoever sent them. Nothing says that an answer is right, and none is invented.
- **What comes in a link is read on our page:** no addresses and no telephones (`link.ts`); a date is not taken for a telephone, because history is full of them. A set of somebody else's is shown first and kept only when they say so.
- No points, no streaks and no notices: somebody who missed a day is told what is for today, and nothing else.
- The order is always the same one, with what is known least first, for two who study together to go alike.

## Checked by

`tests/unit/study.test.ts` (reading notes, the days, the link) and `tests/e2e/study.cjs` (a phone; what it writes stays in the test browser, so it runs on the live site too). **Not known:** how a real student gets on with it.
