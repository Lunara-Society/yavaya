# "¿Qué ayuda me toca?" (25 December 2026)

What a government gives to whoever asks for it, in seven countries: pensions, bonuses, scholarships, housing. Many people who could
have it never ask, because nobody told them, or because somebody wanted to charge them for the form.

- **Page:** `/roxi/ayudas` (`?pais=gt&para=old`). It is under `/roxi`, so the store's app does not open it, like the rest of her.
- **Roxi in writing**, on the site, on WhatsApp and without signal: "mi mamá tiene 72 años, ¿qué ayuda del gobierno hay en El Salvador?".
- One question and no more: **for whom it is**. Then the country. The age only if they say it. Nobody is asked how poor they are; what the
  office asks for is told to them. Nothing of it is kept, on the page or in the conversation.

## What it says, and what it never says

- It says that it exists, who can ask, how much, what to take, where, and how one gets in: any day, on certain dates, or because they choose the homes.
- **It never says that they will get it.** The office decides, and that is said under every answer. A test looks for promises in both languages.
- **It is free to ask**, said every time: charging to "sign up" somebody is the commonest fraud there is with these.
- When nothing could be confirmed she says that, and does not fill the gap. Today: Nicaragua for a disability, a baby, a young person or food;
  El Salvador for a disability, a baby or a home; Guatemala for a young person or a home; Honduras and Panama for a home, Panama for a young
  person; Mexico for a home or food.
- **Loans are not here** (Usura Cero, for one): a loan is not help, and it is paid back.
- **Nothing about an illness** (Honduras' Bono Rosa): the same rule as the guides.

## Where it is

| Part | Where |
|---|---|
| The facts, with their pages | `src/server/domains/roxi/guides/aid.ts` |
| What a person reads, in Spanish and English | `src/i18n/aid/{es,en}.ts` |
| Understanding the question | `src/server/domains/roxi/writing/aid.ts` |
| The answer | `src/server/domains/roxi/writing/reply-aid.ts` |
| The page and its drawings | `src/app/roxi/ayudas/` |
| Tests | `tests/unit/roxi-aid.test.ts`, and the visitor's part of `tests/e2e/roxi-writing.cjs` |

`aidIn` was measured against every phrase of her other skills (more than 2,500): it takes none of them.

## Before changing a fact

Open the page listed beside it in `sources`, read it, change the number, the words in **both** languages and `AID_READ`. Never from memory.
Official pages where there was one; where the office publishes nothing, or no longer answers, a newspaper of 2026 that says who told them.

**Every January, all of it**: Mexico's amounts change with the year, and so may the others. Before that date the page keeps saying the day it
was read. What is news for a while (`know` with `knowUntil`) disappears by itself.

| To look at | Why |
|---|---|
| Nicaragua, reduced pension | The amounts are those of the 2015 decree; no newer one was found. She says to ask for today's |
| El Salvador, basic pension | It changed hands in 2026 (INABVE). The international register says that it takes no new people; Santa Ana made a new list in November. She says that she does not know |
| Costa Rica, RNC | About 32,000 requests were waiting in August 2026. The Constitutional Court ordered them to be answered, not to be granted |
| Honduras | The bonus for older people was paid for the first time in December 2026; nothing says whether it will be again. The next scholarships: January or February, not confirmed |
| Guatemala, Bolsa Social | Only the department of Guatemala |
| Mexico, Jóvenes Construyendo el Futuro | Expected to open again in January 2027 |
