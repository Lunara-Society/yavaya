# "Planes para negocios" (26 December 2026)

Yavaya makes the page of a business and, every month, images and a video for its WhatsApp. This is what the owner approved for the first campaign in Nicaragua, on 26 December 2026:

| | |
|---|---|
| Launch promotion | **30 days free**, counted from the day that the page is published. After that **C$490 a month**. For the first **50** businesses, until **31 January 2027**. The price does not go up for 12 months from the first payment |
| Later | **C$790** a month, from the day that the page is published |
| Always free | 5 ads in Mercadito, the notebook of sales, the agenda, Roxi in writing. The plan never charges for what is free: it pays for work that people do |
| Each month | 4 images, 1 short video, up to 5 changes, the best ad featured for a week |

**The plan "Plus" (C$1,490) is not approved.** It was suggested to him and he has not said yes. It is written in `BUSINESS_PLANS.plus` with `open: false`: no page shows it and the server refuses it. Do not open it without his word.

## The pages

- `/planes`: what is done, what it costs, and the form to start. The almanac is the one that shops give away in December: each leaf that is torn off is a day on which something happens. The places left are counted, not written.
- `/planes/condiciones`: what is agreed, in twelve parts. **Printed, it has the names at the top and the signatures at the end**, so it is the sheet that both sign. The same text went to the owner as a PDF; if one changes, so must the other.
- `/planes/mi/<code>`: the page of one business. How its days go, what was delivered, its receipts; and saying yes, no, or cancelling. Its address cannot be guessed; whoever has it can answer for them, and the page says so. It shows no name of a person and no telephone.
- `/admin/planes`: the list of the team. What each business needs today comes first, with its WhatsApp message already written. Nothing is sent by itself: a person reads it and presses.
- Roxi in writing: "¿cómo promociono mi negocio?", "¿qué es el plan fundador?". She says the free way first.
- All of it is closed in Google Play's app (`config/app-store.ts`), and its links are not drawn there.

## Who runs it

The role **"Atención a negocios"** (`business_host`) holds one permission, `business.plans`: the list, and nothing else of the team's. It is given on `/admin/team`, to somebody who already has an account. Administrators have it too.

She writes down whoever she visits; when they sign, she saves which plan (**here** the place is taken and the price is fixed); when their page is up, she pastes its link and the days begin; she notes what is delivered; on day 25 she asks.

## Money

**Yavaya moves no money here.** A person receives it, in cash or by transfer, and writes it down: a month, at the price that was fixed. Nobody types an amount. Each one has a number that is never used again, even when it is voided. This is a receipt between people and **not a tax invoice**: before the first payment (late January 2027) an accountant has to say what has to be issued.

A month begins where the last one ended. Up to ten days late it is still that month; after longer, it begins on the day they pay, so nobody pays for days without service.

## By the clock (`plans-upkeep`, every 15 minutes)

- On day 25 it tells the team, once, to ask. Silence is a no: when the free days end without a yes, the plan ends and nothing is owed.
- Whoever said yes, or was paying, keeps ten days to pay. Then it ends.
- It never charges and never writes to the business.

## What is kept, and for how long

| What | How | Until when |
|---|---|---|
| Name and telephone of the person, notes of the team | sealed with `ROXI_KEY` | 60 days if they never began; 90 days after the plan ends |
| A mark of the telephone | made with our key, to see that the same one asks twice | the same |
| Name of the business, what it sells, town | only the team | the same, unless they paid |
| Payments | amount, date, number, name of the business | they stay: they are accounts |

A telephone that asks twice gets the same thanks and **no address**: otherwise whoever knows a number could open the plan of that business. Notices to the team carry the name of the business and never the person's name or telephone.

## Ours, and not the owner's

The ten days of grace, the 60 and 90 days, the days of the almanac (3, 10 and 17), ten forms an hour from one network. They are in `BUSINESS_PLANS`.

## Still open

- **The pay of whoever visits businesses:** the owner decides it later. Nothing is computed.
- **Who signs for Yavaya:** there is no registered company, so the sheet carries the name and address of the person who gives the service (terms, 12).
- **The featured week costs tokens** (3 a week) and a new account starts with 14. From the fifth month somebody has to give them some, and there is no button for it.
- **No real business has used it.** What is not known is whether the work of fifty businesses fits in the hands that there are: 200 images and 50 videos a month.
- On 31 January the promotion closes by itself on the page and for Roxi. The price card and the PDFs do not.

| Part | Where |
|---|---|
| The numbers | `BUSINESS_PLANS` in `src/config/business-rules.ts`; the calendar in `src/config/business-calendar.ts` |
| The words | `src/i18n/dictionaries/plans.ts`; privacy, terms and pricing in `src/i18n/site/` |
| The server | `src/server/domains/plans/` (`public.ts`, `team.ts`, `clock.ts`, `base.ts`) |
| The pages | `src/app/planes/`, `src/app/admin/planes/`, `src/ui/plans/` |
| Roxi | `src/server/domains/roxi/writing/plans.ts`, `reply-plans.ts` |
| Tests | `tests/unit/plans.test.ts`, `tests/integration/plans.test.ts`, `tests/e2e/plans.cjs` |
