# Yavaya Nueva: the new app (NEW_APP_PLAN.md)

Milestone 1, Roxi only: a black stage, Roxi and one button.

- Opening: Roxi appears, idles 4 s, and leaves (unless the member talks to her).
- Roxi button: calls her (she appears) and starts a voice conversation; while she is here it ends the visit.
- She stays while they talk and leaves when the conversation ends. Pages she opens show in the phone's browser.
- Sign-in, the server client and Roxi's tools are the current app's own code (`../mobile/src`), shared through
  `metro.config.js`, so both apps behave the same. Sign-in returns to `yavaya-next://auth`, allowed by the server.

Installs beside the current app: Android package `yavaya.lat.next`, name "Yavaya Nueva".

Checks: `npm run typecheck`, `npm test`. A bundle: `npx expo export --platform android`.
Not yet done: its own Expo project id (the owner signs in once: `npx eas-cli init`), then a preview build.

## Two assistants, one app (owner, 17 Dec)
The owner has ChatGPT and Claude working on this same app, **Yavaya Mercadito**, each on a different job.
Both jobs must land in the same app, so both work on the branch `preview/mercadito-v2`;
`.github/workflows/mercadito-preview.yml` builds it as the Android package `yavaya.lat.next.mercadito`.
Before you start: fetch, and build on top of the latest `preview/mercadito-v2`. Never force-push it.

- ChatGPT: the Mercadito film after Roxi and the way into the Mercadito (`src/market/`).
- Claude: Roxi (`src/roxi/`): her clips and their sound effects, her once-a-day spoken greeting
  (`src/roxi/greeting.ts`), the "Continuar con Google" button (`src/GoogleButton.tsx`), and sign-in.
- Sign-in: Yavaya Mercadito answers to `yavaya-mercadito://auth` (set in the workflow, allowed by the
  server in `platform/src/server/auth/mobile.ts`). It must not share `yavaya-next` with Yavaya Nueva,
  or Android hands its sign-in back to the other app.
