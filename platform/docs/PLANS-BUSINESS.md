# "Planes para negocios" (26 December 2026)

Yavaya makes the page of a business and, every month, images and a video for its WhatsApp. This is what the owner approved for the first campaign in Nicaragua, on 26 December 2026:

| | |
|---|---|
| Launch promotion | **30 days free**, counted from the day that the page is published. After that **C$490 a month**, **charged by itself to the card that they register at the start, for C$0** (the owner's order, later the same day). For the first **50** businesses, until **31 January 2027**. The price does not go up for 12 months from the first payment |
| Later | **C$790** a month, from the day that the page is published |
| Always free | 5 ads in Mercadito, the notebook of sales, the agenda, Roxi in writing. The plan never charges for what is free: it pays for work that people do |
| Each month | 4 images, 1 short video, up to 5 changes, the best ad featured for a week |

**The plan "Plus" (C$1,490) is not approved.** It was suggested to him and he has not said yes. It is written in `BUSINESS_PLANS.plus` with `open: false`: no page shows it and the server refuses it. Do not open it without his word.

## The card

The owner, on 26 December: when a business joins, the card is registered anyway, that day it pays $0, and after the 30 days the month in córdobas is charged by itself; remembering it is theirs. This took the place of "no card, nothing is charged by itself, silence is a no", which was on the page for a few hours. No business had joined.

1. They fill the form and tick that they agree, with the price, the free days and "until I cancel" in the sentence itself. Without the tick nothing is written down.
2. Stripe's page opens: a subscription with 30 free days and C$0 today. The number of the card never reaches Yavaya. **The place is taken here**, and the price is fixed. Whoever goes away half way finds the button on their own page, and the team finds "falta su tarjeta" with a message ready.
3. **The free days do not run while their page is being made.** When the team publishes it, the first charge is moved to the day after the thirty (at midday in Nicaragua). If it is still not published nine days before the charge, the clock moves it another thirty.
4. One e-mail goes 8 days before the first charge. **This one is not a kindness that can be taken away:** Visa and Mastercard ask for a reminder at least 7 days before a free trial becomes a charge, for the terms in writing when they join, and for an easy way to cancel. If it cannot go out, the team is told to write.
5. Each month that Stripe says was *paid* writes a receipt. "Active" is not enough: at the end of the free days a subscription is active an hour before it is charged.
6. A card that does not go through is told to them and to the team, and they can pay with another one from their page. Ten days later the plan ends and nothing is owed.
7. Cancelling is a button on their page. It stops the charge at Stripe first; if Stripe does not answer they are told that nothing changed. Whoever leaves in any other way (the team ends it, their account is closed) is stopped by the clock within minutes, and nothing about them is erased until Stripe has confirmed it.

`BUSINESS_PLANS.founder.card` turns it off and goes back to money by hand. **After the promotion (C$790) it is still by hand:** what the card should do without free days has not been decided. It has to be before 31 January.

Money given back to a card is given back on Stripe's own page, by the owner. The team cannot.

## The pages

- `/planes`: what is done, what it costs, and the form to start, which ends on the page of the card. The almanac is the one that shops give away in December: each leaf that is torn off is a day on which something happens. The places left are counted, not written.
- `/planes/condiciones`: what is agreed, in twelve parts. **Printed, it has the names at the top and the signatures at the end**, so it is the sheet that both sign. The same text went to the owner as a PDF; if one changes, so must the other.
- `/planes/mi/<code>`: the page of one business. Registering the card, the day of the next charge, what was delivered, its receipts, and cancelling. It can be kept in an account. Its address cannot be guessed; whoever has it can answer for them, and the page says so. It shows no name of a person and no telephone.
- `/admin/planes`: the list of the team. What each business needs today comes first, with its WhatsApp message already written. Nothing is sent by itself: a person reads it and presses.
- Roxi in writing: "¿cómo promociono mi negocio?", "¿qué es el plan fundador?". She says the free way first.
- All of it is closed in Google Play's app (`config/app-store.ts`), and its links are not drawn there.

## Who runs it

The role **"Atención a negocios"** (`business_host`) holds one permission, `business.plans`: the list, and nothing else of the team's. It is given on `/admin/team`, to somebody who already has an account. Administrators have it too.

She writes down whoever she visits and sends them their link; they register their card themselves, and she never touches it nor sees the number; when their page is up, she pastes its link and the days begin; she notes what is delivered; if a card does not go through, she writes. After the promotion, or with the card switched off, she saves who signed and asks on day 25.

## Money

With a card, Stripe charges it and it goes to the owner's Stripe account, less Stripe's fee and the change of currency. The bank of the business may add its own.

By hand, **Yavaya moves no money.** A person receives it, in cash or by transfer, and writes it down: a month, at the price that was fixed. Nobody types an amount. Each one has a number that is never used again, even when it is voided. This is a receipt between people and **not a tax invoice**: before the first payment (late January 2027) an accountant has to say what has to be issued.

A month begins where the last one ended. Up to ten days late it is still that month; after longer, it begins on the day they pay, so nobody pays for days without service.

## By the clock (`plans-upkeep`, every 15 minutes)

With a card: what is written in "The card". By hand:

- On day 25 it tells the team, once, to ask. Silence is a no: when the free days end without a yes, the plan ends and nothing is owed.
- Whoever said yes, or was paying, keeps ten days to pay. Then it ends.
- It never charges and never writes to a business that pays by hand.

## What is kept, and for how long

| What | How | Until when |
|---|---|---|
| Name and telephone of the person, notes of the team | sealed with `ROXI_KEY` | 60 days if they never began; 90 days after the plan ends |
| The e-mail that they gave with the card | sealed too, to send the date and each receipt | the same |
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
- **No real card has been registered.** It was tried with a stand-in for Stripe (`tests/e2e/fake-stripe.cjs`).
- **Who has no card stays out of the promotion.** In Nicaragua that may be many small businesses. The owner knows it; `founder.card` is there if he changes his mind.
- **No real business has used it.** What is not known is whether the work of fifty businesses fits in the hands that there are: 200 images and 50 videos a month.
- On 31 January the promotion closes by itself on the page and for Roxi. The price card and the PDFs do not.

| Part | Where |
|---|---|
| The numbers | `BUSINESS_PLANS` in `src/config/business-rules.ts`; the calendar in `src/config/business-calendar.ts` |
| The words | `src/i18n/dictionaries/plans.ts`; privacy, terms and pricing in `src/i18n/site/` |
| The server | `src/server/domains/plans/` (`public.ts`, `card.ts`, `billing.ts`, `mail.ts`, `team.ts`, `clock.ts`, `base.ts`); Stripe in `domains/payments/providers/stripe.ts` |
| The pages | `src/app/planes/`, `src/app/admin/planes/`, `src/ui/plans/` |
| Roxi | `src/server/domains/roxi/writing/plans.ts`, `reply-plans.ts` |
| Tests | `tests/unit/plans.test.ts`, `tests/integration/plans.test.ts` (by hand), `tests/integration/plans-card.test.ts`, `tests/e2e/plans.cjs` |
