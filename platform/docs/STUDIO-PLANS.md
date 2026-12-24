# Yavaya Studio for members

Asked for by the owner on 23 December 2026: "put Yavaya Studio with a price
tag … they need to buy a plan with credits". `/estudio`. **Built, tested
against a stand-in, and closed**: `FILM_SALES.open` in
`src/config/film-plans.ts` is false, so only the founder finds the page.
Whoever else opens it is taken to `/estudio/3d`, our own 3D studio, which is
open to everybody for US$5 a month and films nothing outside (`STUDIO-3D.md`).

## What is sold

Not the model: **a video ad made from the member's own listing**. They choose
one of their open listings, a scene and a length; the photos, the script, the
shape and the rule that the thing is shown as it is are ours
(`film-studio/ads.ts`). Nobody but the founder writes to the model directly
(that is `/admin/estudio`, `FILM-STUDIO.md`).

## Who pays what (the owner's words)

- **The founder**: no plan and no credits. A Muse film costs him what
  Higgsfield charges, and he sees the price first.
- **The team**: our own 3D studio is free for them, as for him. Since 24
  December 2026 it is a page (`STUDIO-3D.md`). Muse is not free for them.
- **Everybody else**: a monthly plan with credits. "Credits usage shall depend
  on quality, length, resolution."

"Free for me, no matter what": Yavaya never asks him for a plan or a credit, on
the page or from his own Claude, ChatGPT and programs (`CONNECT.md`). What
Higgsfield charges his balance is not ours to waive.

## Prices

The three monthly prices are Higgsfield's (Starter, Plus and Ultra, read on
higgsfield.ai/pricing that day; theirs are per month when a year is paid, ours
are month by month). The credits are ours.

What an ad uses is its seconds times this (`AD_MAKES`), and it is said before
the member says yes:

| Quality | 480p | 720p | 1080p |
| --- | --- | --- | --- |
| Budget (Wan 3.0) | 5 | 10 | 19 |
| Muse Video 2 | | 10 | |
| High (Kling 4.0) | | 16 | 24 |

Each is Higgsfield's regular price for that model and size (23 December 2026),
at $0.008 a credit, rounded up. A sale of theirs is not counted on. Muse makes
720p only. Wan 3.0 Prime is left out: it is the same quality, only faster.
"High" is by price and by what the model can do; **nobody here has compared
real films yet.**

| | A month | Credits | Ads of 15 s with Muse | Most they can cost us | Left after card fees |
| --- | --- | --- | --- | --- | --- |
| Starter | $19 | 1,500 | 10 | $12.00 | about $5.70 |
| Plus | $30 | 2,550 | 17 | $20.40 | about $7.80 |
| Ultra | $45 | 4,050 | 27 | $32.40 | about $10.00 |
| 600 more | $9 once | 600 | 4 | $4.80 | about $3.40 |
| 1,500 more | $20 once | 1,500 | 10 | $12.00 | about $6.70 |

"Most" is every credit used, in whatever quality. A test fails if a price stops covering it. If the provider raises
its price, films on credits stop and nobody is charged, until the credits or
the price are changed here.

## How credits move

`film-studio/credits.ts`. The plan's fill up each paid month and do not add
up; bought ones last a year. A film is paid whole before it is asked for, and
the database refuses a purse below zero. What does not come out is given back
by itself, once. A plan that is replaced, or whose member leaves, is stopped at
Stripe by the clean-up job, which insists until it is done.

## Before it opens

1. **The owner's yes to the prices.**
2. **One real film** with his key (`FILM-STUDIO.md`): the results have to be
   good enough to sell, with the thing looking as it is.
3. **Higgsfield's written consent.** Their API terms (2 September 2026) allow
   applications that add something of their own (4.1) and forbid reselling
   generation without consent (4.2). We believe that this is the first and not
   the second; they decide, so they are asked.
4. **Terms for members** at least as strict as theirs (4.4). The rules on the
   page say the main ones (18 or older, consent of people in the photos, no
   misuse, no resale); the site's terms have to name the studio.
5. **The privacy page** has to say that the photos go to Higgsfield, and their
   "train on inputs" setting has to be switched off in the owner's workspace (7.2).
6. **Stripe live**, and a balance at Higgsfield: what members pay arrives at
   Stripe, and the films are paid from the prepaid balance. When that is empty,
   films stop and the credits are given back.

Never sold in the app from Google Play: `/estudio` is in `SHOPS`
(`STORE-VISIT.md`).
