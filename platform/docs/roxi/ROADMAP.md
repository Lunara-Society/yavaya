# Roxi roadmap (owner, 18 Dec 2026: "Build all that and everything else we planned for Roxi")

Everything asked for, its state, and what it waits on. Rules for every item: Roxi prepares, the
member decides; she never pays, publishes or sends for them; health, legal and safety point to
a professional; every fact shows where it came from; no made-up data.

**Blocker for all agent work:** ElevenLabs is `past_due` (owner pays 19 Dec). Teaching her live
agents a new tool or instruction needs the agent tests first (README.md), and those need the paid plan.
A reminder is set for that day.

States: REAL (built and tested), BUILT (server and screens done; her agent does not know it yet),
PLANNED (designed below, not built), NEEDS OWNER (a decision, an account or money first).

## Already built

| Item | State |
|---|---|
| Foto in Roxi's call (app) · photos to "Vender algo" · Preguntar a Roxi · WhatsApp link (BIG-THREE.md) | BUILT, app build 7758097 |
| WhatsApp: voice answers to voice notes, she sees anyone's photos | REAL on the server (2d419c7), not heard live |
| **Fair price**: `priceCheck` (mercadito/service.ts), `roxiPriceCheck`, `GET /api/roxi/price?q=&place=&category=`, tests | BUILT 18 Dec. Agent tool `price_check` is in `tools.json` since 24 Dec, as a webhook: attach it to both agents |
| **66 guides, nine calculators, the first seconds** (GUIDES.md) | Pages REAL; her three new tools BUILT, to attach when ElevenLabs is paid |
| **Fourteen papers, signed with a finger** (LETTERS.md): receipt, payment agreement, quote, resignation and ten more | Pages REAL (24 Dec); her tool `prepare_paper` BUILT, to attach when ElevenLabs is paid |
| **She remembers where you stopped in a guide**, and reminds you | REAL (24 Dec) |
| **She understands and answers in writing on our own server** (WRITING.md): `/roxi/chat` for everybody, and WhatsApp when ElevenLabs is silent | REAL (25 Dec) |
| **You can talk to her on the page, and she answers out loud** with the telephone's voice, free (WRITING.md) | REAL (25 Dec); to try on real phones |
| **She writes your ad with you**, on the site and on WhatsApp; you publish it | REAL (25 Dec) |
| **Your notebook in writing or by voice** (sales, expenses, who owes you, a kind reminder ready to send), the same as in the app | REAL (25 Dec) |
| **"Avísame cuando aparezca…"** and being received with what you have today | REAL (25 Dec) |
| **She rings on your telephone** at the minute, with "Listo" and "En 10 minutos", and a reminder can repeat (../ALERTS.md) | REAL (25 Dec); never tried on a real telephone |
| **"¿Será una estafa?"**: she reads the message you were sent and names the signs (SCAMS.md) | REAL (25 Dec); warns of 5 in 8 that it had never seen, and asks when she is not sure |
| **Your shopping list**, said or written, crossed out without signal, on all your telephones (LIST.md) | REAL (25 Dec) |
| **Talking with free hands**: her whole screen, large letters, one button (WRITING.md) | REAL (25 Dec); to try on real phones |
| **One touch away**: her door on the home page, her button for whoever has no account, shortcuts and "share to Yavaya" | REAL (25 Dec) |
| **A brain for zero money**: a free AI answers what her exact part does not know, writes, explains and reads the photo of a paper, and stops by itself before it could cost anything (BRAIN.md) | Built (25 Dec), REQUIRES CONFIGURATION: waits for the founder's free Cloudflare key on `/admin/cerebro` |
| **"¿A cuánto está?"**: official prices of basic things, and what the shopping list will cost (PRICES.md) | REAL (25 Dec) |
| **"Avísame cuando llegues"** and **"¿Estás bien?"** after an earthquake (../NEAR.md) | REAL (25 Dec); never used on a real journey |
| **What runs out** (cédula, licence, a warranty), told two months before, and **"¿Cómo te fue?"** the day after (DATES.md) | REAL (25 Dec) |
| **Roxi without signal**: emergencies, frauds, guides and sums worked out on the telephone itself (AWAY.md) | REAL (25 Dec); to try on a real telephone |
| **"¿Qué ayuda me toca?"**: what the government gives in seven countries, who can ask, what to take and where (AID.md) | REAL (25 Dec); to read again every January |
| **"Planes para negocios"**: whoever asks how to promote their business hears the free way first, and then what Yavaya does for them and its price (docs/PLANS-BUSINESS.md) | REAL (26 Dec); no real business yet |
| **"Reserva tu turno"**: a barber, nails, a mechanic… put their hours in two minutes, and whoever wants one takes a free time without calling and without an account (docs/TURNS.md) | REAL (26 Dec); no real shop has used it yet |
| **"Roxi te felicita"**: a video with somebody's name in papel picado, with marimba, their voice and a photo, made on their own telephone for WhatsApp; and she remembers birthdays (GREETING.md) | REAL (26 Dec); to try on real telephones |
| **"Roxi te hace la imagen"**: what somebody sells, a notice, an invitation or a price list as a picture to post or a sheet to print, with their photo, made on their own telephone (POSTER.md) | REAL (27 Dec); to try on real telephones |
| **"Tus papeles en un PDF"**: photos of papers found, straightened, cleaned and put in one PDF, the two sides of an identity card on one sheet, all on their own telephone (PAPERS.md) | REAL (31 Dec); to try with real cameras |
| **"Volví a mi país"**: the first day, week and month of whoever was deported or came back, and the wages and things they left in the United States (RETURN.md) | REAL (26 Dec); to read again in January; nobody who has just come back has used it |
| **"El escudo de todos"**: when several people bring the same suspicious message, she warns the next one; ten traps with what gives each away (SHIELD.md) | REAL (25 Dec); quiet until several people bring the same one |
| **"Modo fácil"**: one screen with a few very large buttons for whoever finds a telephone hard, prepared by a daughter and sent by WhatsApp (EASY.md) | REAL (25 Dec); to try with an older person |
| **"¿Qué tengo hoy?"**, "¿qué tengo mañana?", "mis recordatorios": the hours and nothing else, what is private only counted | REAL (25 Dec) |
| **"Hoy cerca de ti"**: work and food for today, which rings the neighbours who asked (../TODAY.md) | REAL (25 Dec); nobody has used it yet |
| Abrir distrito (app) | REAL |

## To build, in order

1. **Agent wiring day (after payment).** Attach `open_guide`, `work_out`, `prepare_paper` and `price_check`
   (`tools.json`, webhooks: nothing to add in the apps) to both agents, with the new prompts (GUIDES.md). Add her WhatsApp
   instructions for non-sale photos and for answers that will be spoken. Run the agent tests,
   then test live: app Foto, Preguntar a Roxi, WhatsApp voice and photos.
2. **Mis anuncios (app).** The seller's listings with reserve, sold, renew and remove, from
   `sellerListings`, `setReserved`, `renewListing` and `closeListing`. Roxi opens it; the member taps.
3. **La libreta del fiado.** BUILT (app, 18 Dec): `roxi_fiado_people` (sealed name and phone)
   and a `person_id` on ledger entries, so "who owes me and how much" is summed by the database
   per person and agrees with the business summary. A person row instead of a keyed hash: grouping
   by id survives a ROXI_KEY rotation, and the row holds the phone. App screen from Mis anuncios;
   the reminder opens the member's WhatsApp with the words written, and they send it. Still to do:
   Roxi's own tool for it (after the agent wiring day). In writing she already keeps it, and the website shows who owes (25 Dec).
4. **Encuentro seguro.** BUILT in the app (18 Dec), first part: from any open listing the member
   writes when and where, gets advice on what kind of place is safe, and sends the plan to their
   trusted contact from their own WhatsApp ("if you don't hear from me an hour after, call me").
   The contact is kept sealed (`roxi_trusted_contacts`); the plan stays on the phone, and the shop
   asks "¿Cómo te fue?" for the rest of the day with "todo bien" and "llamar". Not built: named
   meeting points (there are no checked rows of public places yet, and none will be invented),
   both sides confirming arrival (needs both people in the app), a push reminder at meeting time
   (the app has no notifications yet), and Roxi suggesting it on a sale.
5. **Tandas / cuchubales.** A group record: members, amount, order, dates, who has paid. She
   reminds and keeps score; she never holds or moves money. New tables and a scheduler job.
6. **Trae tus anuncios + catálogo por WhatsApp.** A screenshot or pasted text of the member's own
   listing elsewhere becomes a draft (Roxi ve). Several photos with prices in one WhatsApp
   message become several drafts. Nothing is fetched from other sites.
7. **Buenos días de tu barrio.** An opt-in morning summary: new listings matching what the
   member watches, jobs that fit, and barrio and community posts, built from real rows. In the
   app as a card. On WhatsApp only to someone who wrote in the last 24 h, unless templates are approved (NEEDS OWNER).
8. **Arréglalo con Roxi.** A photo or video of something broken: safe steps, or Servicios
   providers to ask for quotes. Mostly instructions plus the existing Servicios look-up.
9. **Planear un evento.** An event plan (budget, checklist, dates) kept like the ledger, with
   Servicios providers to ask. New table.
10. **Store questions and the seller's day** (BIG-THREE.md, items 3 and 4).
11. **WhatsApp location and PDFs** (BIG-THREE.md, item 6).

## Needs the owner first

- **Roxi acompaña** (daily check-in for older people). On WhatsApp she may only write first with
  Meta-approved message templates, which cost per message. It also needs the older person's own
  consent and a family contact. Design before code.
- **"Roxi, ayuda"** (emergencies). Emergency numbers per country must come from official sources,
  entered as rows, never typed in code. It needs a safety review with experts (and Espacio
  Violeta's team) before anything is built. She cannot call emergency services herself.
- **Interpreter and local tourism.** Which languages her voice does well must be tested first.
  The tourism side needs local guides on Yavaya.
- **Roxi creadora and video ads.** AI images and video cost credits for each one, so they belong in a
  paid plan, at prices the owner sets (`ROXI_SKILL_PLANS`).
- **A phone line, bulk import from partners, and the launch push** (BIG-THREE.md and the owner's notes).
