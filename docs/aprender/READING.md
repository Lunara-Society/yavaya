# "Aprendé a leer"

For a grown person who never learned to read and write, or forgot. In Aprender, first on the table (`app-next/src/letters/`).
Works without signal and without an account; nothing leaves the phone. No paid service.

**No literacy teacher has reviewed it yet.** One should, before it is announced: CONALFA (Guatemala), or a teacher of adults
in Nicaragua, El Salvador or Honduras.

## What somebody does

1. **Their own name.** They say it (the phone's voice typing writes it) or somebody types it. It is shown in gold, to be
   compared letter by letter with their identity document. Then each letter is poured with a finger, then the whole name, and
   at last it is written on a smooth stone with nothing to follow. That last one stays on their first page.
2. **28 lessons** of a few minutes. Vowels first; then one word of every day in each, its syllables, its new letter (small and
   capital), the letter with each vowel, words put together from syllables, words read out loud, a picture chosen by reading,
   and a whole sentence.
3. **Remembering.** After three lessons, what was learned earlier can be asked again, mixed.
4. **Signs in the street**, recognised whole from the first day: SALIDA, PELIGRO, BAÑO…

Everything is said by the phone's own voice, and every button is a sign, so nothing has to be read to use it. What is said is
also written small, for who sits beside them or cannot hear.

## Where each thing comes from

- **The method and the order of the letters** are those of the workbook with which Guatemala's literacy committee teaches
  adults: CONALFA, *Educación, Desarrollo y Paz*, Módulo II (<https://biblioteca.mujica.org/guatemala/docs/ModuloII.pdf>,
  read on 22 December 2026) and Módulo I for the vowels (<https://biblioteca.mujica.org/guatemala/docs/ModuloI.pdf>). Its
  lessons go: d, l and m, s, p, b and n, y, r and t, c, v, h, g, ll, f, z, ch and rr, j, q, ñ, x, k and w. In each one: look
  at the drawing and hear the word; part it into syllables; the letter's name, how it is written and how it sounds; write it;
  its family with the vowels; new words; read a sentence.
- **What we changed**, and why: letters that it teaches in pairs have a lesson each, because a lesson on a phone has to be
  short; n goes before b, and t before r, so that every word can be made of what is already known; ce and ci have a lesson of
  their own; two are added at the end for consonants said together (tr, pl), without which "trabajo" and "libro" cannot be
  read. The words and sentences are ours, chosen for grown people: dinero, remedio, cita, medicina, cheque, tarjeta.
- **No lesson asks for a letter that was not taught before.** That is not left to our care: `lessons.test.ts` checks every
  word, syllable and sentence.
- **Why it matters here:** people who cannot read were 8.84 % in El Salvador in 2025
  (<https://diario.elmundo.sv/nacionales/el-analfabetismo-se-redujo-a-8-8-la-menor-tasa-en-20-anos-encuesta-de-hogares>) and
  14.93 % in Guatemala in 2025 (<https://agn.gt/guatemala-avanza-en-la-reduccion-del-analfabetismo-durante-2025/>). For
  Nicaragua we found no recent figure that can be trusted, so none is given anywhere.

## Decisions of ours, to be looked at by a teacher

- The strokes of each letter (`shapes.ts`): plain print letters, each stroke in the order and direction the hand goes.
- Letter names: "be", "ve chica", "i griega", "doble ve", "erre".
- Isolated sounds are never said ("mmm"): a phone's voice says them badly. Syllables are.
- Nobody is told that they were wrong. The voice says what was touched and what is looked for: "Ahí dice do. Buscá di."
- The gold waits where a finger left it. There is no mark, no score and no time.
- z sounds like s, and v like b, as they do here; the ear accepts both.

## How it is made

- `engine/slabScene.ts`: the stone. No picture is loaded: the cut, its shadow and the gold are worked out from the strokes at
  every point. Steel is what is not read yet, gold is what is. `tools/scene-check/slab.mjs` draws it.
- `letters/trace.ts`: a finger that follows a groove. `letters/plate.ts`: a word under its drawing.
- `letters/pictures.ts`: one line drawing per word, the same on the screen and in the stone.
- `letters/sound.ts`: what was understood of something read aloud ("6" is "seis").
- `tools/screen-check/letters.mjs`: does a whole lesson with a finger, in a browser (`WITH=casa`, `vocales`, `letreros`).
- Addresses: `/app/aprender/letters`, `?with=nombre`, `?with=letreros`, `?with=<lesson>`.
