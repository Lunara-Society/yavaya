# Alerts on the telephone

What happens on Yavaya rings on the telephone of whoever asked for it, with the page closed. Built on 25 December 2026, for Roxi's
reminders first: a reminder that is read the next day is not one.

**State: REAL, and never tried on a real telephone.** The sealing is the one of the standard's own example, the server is tested
against a database, and a real Chromium shows the alert with its two buttons. What a Samsung does with it (sound, lock screen,
battery saving) is only known by trying it.

## How it goes

1. They press "Avisarme en este teléfono": under a reminder that Roxi just saved, in `/roxi/memory`, or in `/settings#notifications`.
   The browser's permission is asked at that moment and never before: asked on its own, people say no and it cannot be asked again.
2. The browser gives an address of its own message service (Google, Mozilla, Apple or Microsoft). It is kept sealed (`push_subscriptions`),
   with the session it was given in. A first alert rings at once, so that they see how it will be.
3. Every notice of `/notifications` that belongs to them rings once on every telephone of theirs that said yes. Nothing new is
   decided there: what a member switched off in Settings does not ring either.
4. The message is sealed for that one telephone (RFC 8291) and signed with our keys (RFC 8292). The service that carries it
   cannot read it. Our keys are made by the server the first time, sealed in `push_identity`; nobody has to set them.

| Where | What |
|---|---|
| `src/server/domains/alerts/web-push.ts` | The sealing, the signature, and which addresses are accepted (only those four services, so that nobody uses the server to call another) |
| `src/server/domains/alerts/service.ts` | Which notices ring, with what words, at what hours, and which telephones are forgotten |
| `src/server/domains/alerts/clock.ts` | Looks every 20 seconds inside the web server; the scheduler looks too, in case that one is asleep |
| `public/sw.js` | Shows it, and does what was pressed on it. It also keeps the shopping list open without signal (roxi/LIST.md) |
| `src/ui/alerts/` | The button and what it says in each case |
| `src/app/api/push/route.ts` | The key, saving, forgetting, "Listo" and "En 10 minutos" |

## Rules

- **A reminder carries its own words**, because "you have a reminder" makes them open the page to know what it was. A private one
  says only that there is something. So does whatever comes from being accompanied: that is nobody else's business.
- **Whoever signs out of a telephone hears nothing more there**, and one that rang for somebody else before stops doing it as soon as
  another person opens Yavaya on it.
- **At night (21 to 7, their own clock)** only what they asked for or are waiting for makes a sound. The rest arrives in silence.
- **More than three at once** are said as one. A reminder is always said by itself.
- **Older than six hours** is not said: it is on the page.
- **If the service does not answer**, it is tried again for 15 minutes and only then given up. A telephone that no longer exists is
  forgotten the first time that the service says so.
- **Not in Google Play's app**: the browser inside it cannot be given these. That app needs its own (Firebase, waiting on the owner).

The numbers are `ALERT_RULES` (`src/config/business-rules.ts`). Claude chose them; they are flagged in CONFIGURATION.md.

## On an iPhone

Safari only gives alerts to a page that is on the home screen, so there the button explains how to put it there. That is Apple's rule.

## Checked by

- `tests/unit/web-push.test.ts`: the sealing against the example of RFC 8291, a thousand keys, and the addresses that are refused.
- `tests/integration/alerts.test.ts`: once each, at the right hour, in silence at night, private ones, signing out, a telephone that
  is gone, a service that does not answer, "En 10 minutos".
- `tests/e2e/roxi-third.cjs`: the button after a reminder, the alert drawn by a real browser, and turning it off.
