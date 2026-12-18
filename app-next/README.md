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


## District stage and Android preview

The first opening uses the 22.87 s Guardian film. The daily greeting is still controlled by
roxi/greeting.ts. Later opens take the short path. Replay the Guardian from Distritos.
The 960 × 1280 entrance keeps the 720 × 1280 portrait centered. Render its extra 120px of
smoke on either side without clipping to the portrait or scaling the body. The presentation,
listening clips and fallback stills keep their original dimensions.
No microphone event remounts the character. The older RoxiVideo and presence modules
are retained for reference but no longer drive this screen.

- The three visible slots start on Mercadito, Salud and YavayaGo. Swipe either way to
  browse all 16. The row order lives in src/market/rail.ts, separate from the original IDs.
  The grid keeps full names. An offscreen grid selection is brought into view in the strip.
- YavayaGo shows the courier portrait in the strip, grid, opening and closing frames and
  idle poster. Its palm model uses the matching 16-angle transparent motorcycle atlas.
- Select a district to bring it to the palm. Tap it again or use Ver la película for its film.
- Mercadito opens its movie from the bag and its live shop from Ver productos.
- Each of the other 15 areas opens its own offline film with stereo audio. Replay or swipe the miniature
  after playback where available. These showcases do not provide any live listings.
- src/market/showcase.ts pairs every title with its palm sprite and film. Santuario is portrait,
  the others square. A stale animation must never change a later selection. Test rapid switching,
  mute, replay, return to the same hand and Android Back, including with reduced motion enabled.
- Starting voice releases the hand. Closing, refusing permission or timing out restores the selection.
- Sign-in, tools, API routes and usage reporting remain shared. Voice.tsx guards a cancelled start.
- The speaker controls the intro effects, the presentation and the film. A call has its own mic control.

The 720 × 1280 60 fps performance contains 3420 frames. It is a collection of 24 takes,
not a film. The first 19 takes cover reach, exchange, hold, release, recovery and idle.
Three listening takes and two acknowledgement takes use the same neutral pose. Playback
chooses the next take at a seam. A new transcript line requests an acknowledgement.
The two posters, palm.json (1080 × 1920 coordinates), refraction.png (light response
for the raised pose), gesture.ts and presentation.mp4 belong together. Preserve the
ten guard frames after every take. The Guardian finishes in the same camera and pose.

Test on Android with first launch, repeat launch, reduced motion, Android Back, fast changes
during release, voice allow/deny/cancel/offline, returning from the shop and Google sign-in.
