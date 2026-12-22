# "No vas solo" — company for whoever has to go alone

The owner's idea of 21 December 2026: people, often older, who go to a
hospital alone and wish somebody were there. Company, emotional support, help
talking with the staff and with everyday care.

## What it is, and what it is not

A member asks for company; another member goes with them. Companions are
neighbours, **never medical staff**, and the app and the site say so wherever
it matters. Yavaya employs nobody, gives no care, holds no money and promises
nobody will come. It introduces two people and makes the introduction as safe
as it can.

## The path

`open → matched → here → done`, or `cancelled` by either side. A request
nobody took ends by itself (`missed` is worked out when read, never stored).

1. **Asking.** Kind, town, day, hours, what helps, and whom they feel at ease
   with. Then, sealed: the exact place, a name, a note, a phone.
2. **The list.** `openRequests` answers only an active companion, and only
   with what the list may show: kind, town, time, needs. Nothing on it says
   whose request it is. Signed out, the API answers a number and nothing else.
3. **Offering and choosing.** The person who asked sees each companion's real
   facts (since when, phone verified, times, thanks) and chooses one.
4. **Meeting.** The person has a four-digit code; the companion types it when
   they meet. Five guesses an hour, counted before they are checked.
5. **Together.** The companion can send one of six fixed phrases. The family's
   link (`/salud/compania/<token>`) shows that phrase, the companion's first
   facts, and nothing about why, where or who.
6. **After.** Either side ends it. Each can say thank you once. The sealed
   details stop being shown `detailsHoursAfter` hours later.

## What protects people

| Risk | What is done |
| --- | --- |
| A list of people who are alone and ill | Only companions read it, and it holds no health, hospital, name, phone or words |
| Somebody else turning up | The code, which only the chosen companion can use |
| A stranger inside a home | `home_visit` opens only after `privateVisitsAfter` completed visits somewhere public |
| A companion who asks for money or frightens | Report from the app; a moderator can take them off the list for good (`barred_at`), and whoever was waiting is looked after again |
| Meeting somebody again | A block works across all of Yavaya and frees both at once |
| A leak of the database | Place, name, note, phones, code and family link are one text sealed with `ROXI_KEY` |

The limits are in `COMPANY_RULES` (`src/config/business-rules.ts`), the lists
of choices in `src/config/company.ts`. All are Yavaya's own defaults; the
owner has not set any of them.

## State

Built and covered by `tests/integration/company.test.ts`. **REAL** when
`ROXI_KEY` is set, otherwise the app hides it. No real person has used it yet.

Not built, on purpose: background checks, identity documents, payment,
insurance, live location. Each needs a decision, a provider or a law behind it.
