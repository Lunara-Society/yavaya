# "Roxi te felicita" (26 December 2026)

A video of 17 seconds with somebody's name cut out of papel picado, for WhatsApp. Whoever makes it writes a name and presses a button; they may
add their own voice, a photo and their own words. For birthdays, for the new year (offered from 15 December to 15 January) and for good news.

- **Page:** `/felicita`. It is not under `/roxi`, so the store's app opens it too: there is nothing to pay here.
- **Roxi in writing:** "hazme un video de cumpleaños para mi mamá". She opens the page with the name written.
- **She remembers birthdays:** "anota el cumpleaños de Ana el 3 de mayo" becomes a reminder of every year (with their yes), and on that day
  "¿qué tengo hoy?" offers the video.

## It costs nothing, and nothing of it leaves

It is all made by the telephone of whoever sends it: the picture is arithmetic (`scene.ts`), the marimba is played by the browser, and the file is
written by its own encoder. **The photo, the voice, the words and the video never reach us.** The page says so and
`tests/e2e/greeting.cjs` reads every request to prove it. There is no counter of how many are made: we do not know, and that is right.

**The link** ("Mandar solo el enlace") weighs nothing: the names go after the "#", which a browser never sends, and whoever opens it sees it drawn
again. Because it is read on *our* page, it carries only names with letters, and the number of one of our messages: nobody can put a telephone, an
address or their own words on yavaya.lat for others (`link.ts`). Their own words, voice and photo go only in the video.

## The file has to be what WhatsApp takes

By Meta's own documents (read on 26 December 2026): **H.264 in Baseline or Main, AAC, one sound track, `moov` first, 16 MB at most**. "High" with
B-frames is not played by WhatsApp on Android, and with other codecs the message goes and nobody sees anything. So `make.ts` with
`whatsapp: true` asks for Baseline first and refuses to write anything else. The page then offers the link.

A browser that cannot write AAC (Firefox, Chrome on Linux) is brought an encoder, `@mediabunny/aac-encoder` (MPL-2.0, 1 MB, same author as
`mediabunny`), and only then. It is WebAssembly, so `middleware.ts` allows compiling it on `/felicita` and nowhere else but `/play`.

## The scene

A street of ours before dawn. Flags of tissue paper with their letters really cut out; the sun comes up behind the name and shines through it, and the
colours fall on the stones. When the tune says the name ("te deseamos, *María*") its letters dance.

- The first picture has the name already: it is what WhatsApp shows before anybody presses play.
- **No confetti, balloons, sparks or fireworks**: the design standard forbids them, and paper and light say it better.
- No yellow paper: with the sun behind, its letter is lost.
- **Roxi's face is not in it.** Her approved pictures are serious, and on a birthday she would look angry. Her look is not ours to change; she signs
  with her name. If one day there is an approved picture of her smiling, it belongs on the sheet of paper at the end.
- The tune of "Cumpleaños feliz" was published in 1893 and whoever wrote it died in 1916: it is everybody's. Its **words** are not used. The other
  tune is the studio's marimba, and the bell of the new year is ours.

| Part | Where |
|---|---|
| How long everything may be, and when the new year is offered | `src/config/greeting.ts` |
| The words, in Spanish and English | `src/i18n/greeting/{es,en}.ts` |
| The street and the paper | `src/ui/greeting/scene.ts`, `paper.ts` |
| The music | `src/ui/greeting/tune.ts` |
| The page | `src/ui/greeting/greeting.tsx`, `screen.tsx`, `src/app/felicita/` |
| The file | `src/ui/greeting/film.ts`, `src/ui/estudio3d/make.ts` (`writeFilm`) |
| The link | `src/ui/greeting/link.ts` |
| Roxi: understanding, and birthdays | `src/server/domains/roxi/writing/greet.ts` |
| Tests | `tests/unit/greeting.test.ts`, `tests/e2e/greeting.cjs` |

## Another occasion

A row in `OCCASIONS`, its words in both languages and, if it has a tune, a line in `tune.ts`. The strings hold 11 letters each.

## Still not known

- **No real telephone has made one yet**, nor sent it by WhatsApp. On the test machine, without a graphics card, 25 seconds.
- Very old telephones (Chrome before 94, iPhone before iOS 26) cannot write the file: they get the link.
