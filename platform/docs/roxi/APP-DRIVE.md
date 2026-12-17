# Roxi does it in the app (17 December 2026)

The owner asked for "our own version, through Roxi", as close as possible to a computer-use
assistant that turns words into actions while you watch: "as strong, as fast, as intelligent as
possible", with no name but Roxi unless it becomes paid.

## How it works

Roxi's voice agent already has the tools: `search_yavaya`, `open_result`, `prepare_listing`,
`open_page` (docs/roxi/tools.json). They were written for the website and "navigate" to a page.
In Yavaya Mercadito (app-next) every path she opens goes through `app-next/src/roxi/driver.ts`
first:

- `/mercadito?q=…` opens the app's shop on that search; a `search_yavaya` with scope `mercadito`
  opens it too, so results appear on screen while she reads them.
- `/mercadito/<id>` opens that listing's screen (`open_result`).
- `/mercadito/publish` opens the app's sell screen filled with her draft (`prepare_listing`):
  title, description, price, category, condition and place.
- Anything else still opens the website, as before.

While a tool runs, a gold line says what she is doing ("Roxi está buscando “heladera”…"), so the
member watches her work and can interrupt or redirect her by voice at any moment.

Unlike a computer-use assistant that has to read pixels and click like a person, Roxi calls the
app's own actions, so she is faster and cannot press the wrong thing. The live agent did not
change: the same tools on the website behave exactly as before.

## What keeps it honest

Roxi prepares; the member decides. She never publishes, pays or sends. The sell screen sends only
when the member taps **Publicar**, to the same route as the website's form
(`app/api/mercadito/listings`, now accepting the app's Bearer session), so the same rules, limits
and token costs apply. A WhatsApp message to a seller opens in WhatsApp for the member to send.

## Paid or free: the proposal (waiting for the owner)

Not switched on. The plans already exist (`ROXI_PLANS`, `ROXI_SKILL_PLANS` in
config/business-rules.ts): Free, Pro US$4.99/month, Max US$12.99/month, with credits that meter
what a voice conversation really costs.

Proposal: no new price and no new name.

- **One action at a time stays free** (search, open a product, fill a sale for you to publish).
  These are the `search` and `drafts` skills, free on purpose: helping someone sell their things
  must never sit behind a payment. Voice time already uses credits on every plan.
- **Chains of actions are the paid part**, as the existing `missions` skill (42) on **Pro and
  Max**: "find me three fridges under 300 and write to their sellers", "sell these five things",
  "watch for a bike like this and tell me". Pro (US$4.99) is the step up.

When the owner approves, the only change is in `ROXI_SKILL_PLANS` and the plan copy; nothing else
moves.
