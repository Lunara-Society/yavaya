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


## District selection • Android preview

The welcome, daily voice greeting, Google sign-in and voice calls still use the original modules.
An uninterrupted welcome now hands off to the district presenter at the end of arrival.
The Mercadito shortcut skips the welcome. Calls retain their own departure.

- Tap a miniature, or choose from Distritos. The other 15 selections are visual previews.
- Tap the bag, Mercadito again or Ver la película for the original film. The dots reveal playback options.
- Ver productos and tapping the cinema open the existing marketplace. Back returns to the selector.
- The speaker setting affects the presentation and film. It does not mute calls or the welcome.

The presenter uses one 720 × 1280 video at 60 fps. Its 2,594 frames are a library of 19
short takes. Do not play the strip straight through. Each gesture.ts entry specifies the
first frame, exclusive end and contact frame. The ten frames after each take provide
a seek guard. palm.json follows the centre of the object in 1080 × 1920 camera space.
Replace those assets together if changing the rig or the camera.

Mercadito, Santuario and Movilidad each have two reaches and two exchanges. The other
districts share one of those families. The director remembers the last choice for each
district while this stage is mounted. The 16 individual transparent 4 × 4 sprite sheets
are pre-rendered. Navigation into products remains exclusive to Mercadito.
The shop, app background, district picker and motion setting pause the presenter.
Check on ARM64 with Android Back, rapid taps during a reach and during release,
returning from the shop and film, reduced motion, a voice call and Google sign-in.
