# Roxi's guides (24 December 2026)

> "What is most important is Roxi always make anything easier." — the owner

Until today Roxi knew Yavaya and little else: of the 66 things below, her instructions covered
about 11. Now she has a **shelf**: one guide for each thing people ask for help with. She opens one
only when it is needed, so her standing instructions stay short and a conversation costs the same.
Everything is also a page, `/roxi/guias`, which works today, without her voice and without an account.

| Part | Where | State |
|---|---|---|
| 66 guides: the words people use, what to ask, what is Roxi's to do | `src/server/domains/roxi/guides/library.ts` | REAL on the site; waits on ElevenLabs for her voice |
| What a person reads, in Spanish and English | `src/i18n/guides/{es,en}.ts` | REAL |
| Nine exact sums | `guides/{pay,sums,sum-answer}.ts` | REAL, in the browser and on the server |
| Prices, offices, telephones, borders | `guides/facts.ts` | REAL, read on 24 December 2026 |
| Pages | `src/app/roxi/guias/` | REAL |
| Roxi's tools `open_guide`, `work_out`, `price_check` | `docs/roxi/tools.json` → `/api/roxi/{guides,sums,price}` | BUILT: attach to both live agents |
| The same for a member's Claude or ChatGPT | `connect/guides.ts` | REAL once published |
| **She remembers where they stopped**: steps that are ticked, "Sigue donde te quedaste", a day to be reminded | `src/ui/roxi/guide-place.tsx` | REAL. The ticks are kept on the telephone and never sent; the reminder is Roxi's for a member, and Google Calendar's for anybody else |
| The papers she writes ([LETTERS.md](LETTERS.md)) | `/roxi/cartas` | REAL as pages; waits on ElevenLabs for her voice |
| The first seconds: one real thing instead of a menu | `opening.ts`, inside `platform_status` | BUILT: works with the new prompt |

## How it works

1. Somebody says what they need. Roxi chooses the guide **by meaning**, from the list in the tool's
   description. ElevenLabs asks our server for it (a *webhook* tool), so a new guide reaches the site,
   the installed apps and WhatsApp the day it is published, with no new version of anything.
2. The guide says what to find out first, what is hers to do, what never to do, and the facts of the
   country, already written with their price and the day they were read.
3. Every sum comes from `work_out`. A language model is a poor calculator and people act on these numbers.

On the page there is no model: the search box only reads words. **Measured honestly**
(`tests/fixtures/roxi-everyday.ts`): it opens the right guide for all 178 requests it was corrected
with, and for about half of 70 it had never seen. So it offers up to three, says when it is guessing,
and the whole shelf is always underneath. A model of word meanings (static embeddings, 256 numbers a
word) was tried and did no better (37 of 70), so nothing heavy was added.

What somebody writes in a calculator is worked out in their browser and never sent. When Roxi asks,
it goes in the body of the request and never in the address, and nothing is kept.

## Before changing a fact

Open the page listed beside it in `facts.ts` or the article named in `pay.ts`, read it, change the
number and `READ`. Never from memory, and never from a calculator somebody else made. What could not
be confirmed is left out and said as "not confirmed". Check the whole list every January (minimum
wages, passports) and before 1 December (aguinaldo).

| Country | Work: read in |
|---|---|
| Nicaragua | Código del Trabajo (Ley 185), arts. 42 to 45, 76, 78, 93 to 97: ineter.gob.ni/leyes/codigo-trabajo.pdf |
| Guatemala | Decretos 76-78 and 42-92, Código de Trabajo arts. 82 and 130, Guía para el Trabajador 2026: mintrabajo.gob.gt |
| El Salvador | Código de Trabajo arts. 58, 177, 196 to 202, Decreto 669 of 2026, Decreto 592, Quincena 25: mtps.gob.sv |
| Honduras | Código del Trabajo arts. 116, 120, 346, Decretos 112-82 and 135-94, guiacalculo.pdf: trabajo.gob.hn |
| Costa Rica | Código de Trabajo arts. 28, 29, 153, Ley 2412: mtss.go.cr |
| Panama | Código de Trabajo arts. 54, 224, 225, Decreto de Gabinete 221 of 1971: mitradel.gob.pa |
| Mexico | Ley Federal del Trabajo arts. 48, 76, 80, 87, 162, 485, 486: gob.mx/profedet |

**Limits, said to the person:** one wage, no commissions or overtime; El Salvador's and Mexico's caps
by the minimum wage are named, and only Mexico's is applied; Honduras' lower cap for small companies
is named and not applied; Costa Rica's article 29 is read in two ways, so both amounts are shown.

**Not confirmed, and so not given:** a telephone for Honduras' labour ministry, Nicaragua's consumer
office and Mexico's; ACODECO's WhatsApp (impersonated in March 2026); the price of Panama's police
record; who needs a visa for Panama; Mexico's and Belize's papers.

**Left out on purpose:** anything about illness. A list for a doctor's visit would be useful, but the
app on Google Play declares no health tools, and Roxi is the same in both.

## When ElevenLabs is paid

1. `prompt.md` and `whatsapp-prompt.md` to the two live agents.
2. The four webhook tools of `tools.json` to both (`open_guide`, `work_out`, `prepare_paper`, `price_check`), and the new list of pages of `open_page` to the
   website's agent.
3. Agent tests first: "hola" gets one question and no list; "me despidieron" opens `leaving_job`, asks
   one thing at a time and uses `work_out`; "¿cuánto cuesta el pasaporte?" says the price and the day
   it was read; "me siento solo" gets no advice; a sum with something missing is asked and not guessed.
4. Then live, in Spanish, by voice, on the site and on WhatsApp.
