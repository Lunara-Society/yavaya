# Roxi's brain: a free AI that never sends a bill

What Roxi's exact part does not understand, an AI answers: writing something, explaining it, giving ideas, translating, listening, and reading a photo of
a paper. The owner's condition (25 December 2026): "If that cost money, I can't build now". So it can never cost anything.

**State: REQUIRES_CONFIGURATION.** It works with a stand-in in every test, and the same model was tried by hand on our own machine with real questions
and a photo of a bill. It is off until the founder gives it its key on `/admin/cerebro`. Without one Roxi answers as before.

## Why it is free, and stays free

- The model is `@cf/google/gemma-4-26b-a4b-it` on **Cloudflare Workers AI**: 10,000 "neurons" a day are free on every plan, with no card. An answer takes
  8 to 15: some 600 to 900 answers a day.
- On Cloudflare's free plan, what goes over is refused and not charged. **Even on a paid plan it would cost nothing**, because Yavaya stops by itself at 9,400
  (`MIND_RULES.stopAtNeurons`): before each question the most it could use is set aside in the database, so that two at the same time cannot pass it
  together (`mind/budget.ts`). The day begins at 00:00 UTC, six in the evening in Nicaragua.
- When the free day ends, she says that she is tired where only the brain could answer, and the exact part goes on.
- Sixty questions a day for each person, so that nobody uses up everybody's.

## Who answers what

1. **The exact part first**, always (`writing/talk.ts`): sums, papers, prices, reminders, the list, searches, danger. It is free and does not make mistakes with a number.
2. The brain gets what that one does not understand, and the guides where the help is to write or to listen (`HOW` in `mind/prompt.ts`).
3. If the brain sees that what they want is one of the exact things, it answers "HACER: …" with the request in clear words, and the exact part does it.
4. `mind/guard.ts` reads every answer before anybody does. A telephone, an address or a page that was not in what it was told is taken out. A dose becomes
   the answer about health. Its own instructions said back are thrown away.

It is told what it does not know: no news, no weather, no prices of today, no laws by heart. **Danger never waits for it.**

## What leaves Yavaya

What they wrote, the last of that conversation and the photo, **without a name, an email or a telephone**. What a member asked her to remember goes only
if they gave the general permission, and never what is private or sensitive. Cloudflare keeps none of it and trains nothing with it. The page and the
privacy page say so, and under each answer it says that a program wrote it. Nothing of what was asked is kept here: only how many answers and how many neurons each day.

## To give it its key

`/admin/cerebro`, only for the founder, with the steps. The key is tried first, sealed with ROXI_KEY and never shown again. It can be paused or erased there.

## To try the instructions without spending anything

`ROXI_MIND_URL` sends the questions to another address that speaks the same language as OpenAI's: a `llama-server` with the same model in GGUF, or the stand-in
of `tests/e2e/roxi-fourth.cjs`. Change `mind/prompt.ts` with real questions in front of you: a sentence that explains too much is said back.

## Checked by

`tests/unit/roxi-mind.test.ts`, `tests/integration/roxi-mind.test.ts`, `tests/e2e/roxi-fourth.cjs`. By hand on 25 December 2026, with the model itself: 40 questions and a photo.
**Not checked yet:** the real Cloudflare, which needs the key.
