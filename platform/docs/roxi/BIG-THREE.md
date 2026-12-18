# Roxi: the three big ones (owner, 18 Dec: "Do all three")

1. **Roxi ve**: Roxi sees what the member shows her.
2. **Llama a Roxi**: reach Roxi without the app.
3. **Roxi para tu negocio**: an assistant for every seller and small business.

Rules for all three, unchanged: she prepares, the member decides. She never pays, publishes or
sends. Health and legal questions go to a professional. Every fact shows where it came from.

## State on 18 Dec

| Part | State |
|---|---|
| Website: photos to Roxi, a listing drafted from a photo (FLAGSHIP.md) | REAL since November |
| App: a **Foto** button in Roxi's call (camera or gallery), sent into the conversation the way the website sends it | Built 18 Dec, `app-next/src/roxi/PhotoButton.tsx`. Not yet tried live: ElevenLabs is `past_due` |
| App: the photos shown to her start the "Vender algo" form she fills | Built 18 Dec, `app-next/src/roxi/photos.ts` |
| WhatsApp: Roxi answers texts and voice notes, looks things up, drafts a listing from photos | REAL since November (CONFIGURATION.md, "Roxi on WhatsApp"). Paused while ElevenLabs is unpaid |
| WhatsApp: a voice note is answered with a voice note in her voice, links after it in text | Built 18 Dec, tested with stand-ins. Not yet heard live (ElevenLabs unpaid) |
| WhatsApp: she sees photos anyone sends, not only sellers | Built 18 Dec, tested with stand-ins |
| App: "Escribir a Roxi por WhatsApp" when her call cannot start | Built 18 Dec |
| App: **Preguntar a Roxi** on every listing: she answers from the listing's own facts, warns of scam signs, sends buying to the seller's WhatsApp | Built 18 Dec, `app-next/src/shop/brief.ts` |
| A phone number anyone can call | NOT IMPLEMENTED: needs the owner's decision (below) |

## Next, in order

1. **Fair price from real sales (Roxi ve).** A server tool, `price_check(query, place)`, returns
   the median asking price of similar published and sold Mercadito listings near the place, and
   how many it saw. Below a minimum count it returns "not enough to say", and she says so.
   Mercadito is empty today, so this only becomes useful as listings arrive. The minimum count is
   a business number for `business-rules.ts`, to be set by the owner.
2. **Seeing beyond selling.** Prompt and knowledge for a letter or receipt (read it aloud,
   explain the next step, never legal advice), a plant (what it might be, then Campo), and an
   animal (then Animales, and a vet for anything urgent). This changes the live agent, so it gets
   the agent tests in README.md first.
3. **Store questions (para tu negocio).** Each YavayaGo store adds its hours, delivery area and
   answers to common questions. "Preguntar a Roxi" on a store page answers from those, and passes
   an order to the store's WhatsApp as a ready message the buyer sends.
4. **The seller's day.** In "Mi negocio": what sold, what was asked, what needs renewing. Roxi
   reads it out on request, from the ledger and listings Yavaya already keeps.
5. **A short video ad for a product.** Uses the teaser pipeline (design/films/roxi-teaser) with
   the product's photos. AI video costs credits per video, so it belongs in a paid plan.
6. **More of WhatsApp.** A shared location answers "what is near me" from the same public
   look-up. A PDF (a receipt, a letter) is read like a photo. Her WhatsApp instructions
   (whatsapp-prompt.md) gain a short part on photos that are not for selling and on speaking
   when the answer will be a voice note. That is a change to the live agent, so it gets the
   agent tests first.

## Decisions waiting on the owner

- **Pay ElevenLabs.** Every part of Roxi, on the website, in the app and on WhatsApp, stops
  until the invoice is paid.
- **Phone line.** A phone number for Roxi's agent at ElevenLabs needs a Twilio account and a
  number, paid monthly, plus per-minute call costs. Prices to be checked when decided.
- **What is paid.** Parts 3 to 5 fit the proposed Pro/Max plans (APP-DRIVE.md). Nothing is
  charged until the owner sets it in `ROXI_SKILL_PLANS`.
