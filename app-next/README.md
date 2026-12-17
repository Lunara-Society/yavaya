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
