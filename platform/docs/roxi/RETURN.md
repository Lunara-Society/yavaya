# "Volví a mi país" (26 December 2026)

The first day, the first week and the first month of whoever was deported or came back, and how to get back what they left in the United
States. Everything here exists already in some office; whoever gets off that plane does not know where.

- **Page:** `/roxi/volvi` (`?pais=hn`). Under `/roxi`, so the store's app does not open it, like the rest of her.
- **Roxi in writing**, on the site, on WhatsApp and without signal: "me deportaron, ¿qué hago?", "a mi hermano lo mandan de regreso a Honduras",
  "no me pagaron en Houston", "ICE se llevó a mi papá".
- **One question: which country.** Nobody is asked why they came back, whether they were deported, or their name. What they left in the
  United States is answered without asking anything.
- **What is ticked stays on the telephone** (`yavaya-volvi-1` in the browser). That somebody has just come back is something others look for, to
  rob or to cheat them: we do not want to know it. `tests/e2e/roxi-return.cjs` reads everything that leaves the page after ticking.

## The street

Each step done lights a window: first their own house, then the neighbours'. With all of them the whole street has light. The door is open from
the beginning. Flat colours and no movement but the light going on. All the windows are inside what a telephone of 320 px shows.

## What it says, and what it never says

- Who receives them, papers, money, work, school, with the telephone of each office and the page where it was read.
- **It never promises.** The bonus of Honduras is told as it was on 15 December 2026: approved, and not being given yet. That line goes away by
  itself on 28 February 2027 (`knowUntil`), and somebody has to read again before that.
- **It is not legal advice.** About entering the United States again it says what the law and the form say, and to talk to a lawyer.
- **Nicaragua: nothing was found**, neither a programme nor a telephone, and that is what it says. Costa Rica and Panama have not been read, and it says
  that too. In the three, the way to their papers, to work for today and what they left in the United States.
- Not here, on purpose, and told to the owner: what the independent press says about people who were watched or held on returning to Nicaragua.
  It is for him to decide.
- **CBP Home** (leaving by oneself with the app of the United States) was not read either. She does not pretend to know.

## Where it is

| Part | Where |
|---|---|
| The steps, with their pages | `src/server/domains/roxi/guides/returning.ts` |
| What a person reads, in Spanish and English | `src/i18n/returning/{es,en}.ts` |
| Understanding the question | `src/server/domains/roxi/writing/returning.ts` |
| The answer | `src/server/domains/roxi/writing/reply-returning.ts` |
| The page, the street and the steps | `src/app/roxi/volvi/` |
| Tests | `tests/unit/roxi-return.test.ts`, `tests/e2e/roxi-return.cjs` |

## How well she understands

The first rules, written with their own examples, passed all their tests. Then 39 sentences written as people write: **20 were missed**, because
people say "Houston", "me sacaron" and "de regreso", and not "Estados Unidos" and "me deportaron". The rules were changed, not the examples, and 2
are left. A second set, of 20 sentences and 36 traps ("me regresaron el dinero", "vivo en La Florida, Managua", "el ICE me cobró la luz"), found
eight more misses and two false alarms; three misses are left, and they could be about something else. Both sets were used to correct the rules, so
neither says how she does with what nobody has written yet: that, only real people will. Of the more than 2,000 phrases of
her other skills it takes none. A life in danger and a reminder always come first.

- "Me deportaron **de México** a Honduras" is Honduras: after a word of moving, "de" says from where.
- **"Me sacaron" is also losing a job.** Alone it belongs to the sum of what one is owed; here it counts only with the country they were put out of. The full
  run of the tests found this one, and not the trial sets.
- ICE is also who sells the light in Costa Rica: it counts only with somebody detained or something taken.

## Before changing a fact

Open the page in `sources`, read it, change it in **both** languages and change `RETURN_READ`. Never from memory.

| To look at | When | Why |
|---|---|---|
| Honduras, the L 2,500 | January and February 2027 | Contract signed, no bank and no date named on 15 December |
| Mexico, IMSS for three months | 1 January 2027 | The decree of 2026 ends on 31 December |
| El Salvador, the price of the DUI; Honduras, of the DNI | Every January | They change with the year |
| Guatemala, telephones of the Plan Retorno al Hogar | Every six months | It is run with money from outside |
| Costa Rica and Panama | When there is time | Never read |
| CBP Home | When there is time | People ask about it |
