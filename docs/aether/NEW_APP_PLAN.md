# New Yavaya app: plan (17 Dec 2026)

Owner's decisions, 17 Dec 2026:
- **Approach:** a new app beside the old one, in its own folder (`app-next/`), on the same website and backend.
  The current app (`mobile/`) keeps running on phones until the new one is better; then the new one takes over.
- **Direction:** more cinematic. The holographic, film-like look goes further: richer motion, 3D worlds up front, Roxi at the centre.
- **Roxi:** she appears when the app opens to greet the member, then disappears. A Roxi button brings her back
  at any time; she idles while she helps and disappears when done.
- **Same pages:** every page, feature and backend connection the app has today stays. Only the interface is rebuilt.

## Limits that still apply
- The design standard (`DESIGN_STANDARD.md`) still holds: cinematic means light, depth, camera motion and
  material, never particles, glitter, neon, heavy glow or purple gradients.
  Open question for the owner: Roxi's new appear/disappear videos use gold dust and a glowing ring,
  which the standard bans. They need the owner's explicit exception.
- Identity lock: the new Roxi (videos of 17 Dec) replaces the old one once the owner confirms; her face,
  hair and clothes are then locked as she is in those videos.
- Business rules, capabilities and authorization stay on the server (`platform/`); the new app only shows them.

## What is reused from `mobile/`, unchanged
Routes and deep links (`src/navigation/routes.ts`), sign-in hand-off, API client, district registry,
strings (Spanish), and the tests that guard them. The new app imports these instead of copying them,
so both apps behave the same while both exist.

## What is new
1. A new shell: one full-screen cinematic stage with depth-based navigation (deeper places come forward,
   going back pulls the camera out), replacing the current home, dock and district screens.
2. Roxi as video: appear → idle loop → disappear (`expo-video`), with a 0.3 s fade into disappear from
   wherever the idle loop is. Clips trimmed and seam-checked on 17 Dec (see chat); shrink to ~10–15 MB for the app.
3. District pages rebuilt natively one by one; until a page is rebuilt it opens the website screen, as today.

## Milestones
1. **Roxi only (owner, 17 Dec):** new project with Roxi alone: greeting at opening (appear → idle → disappear)
   and the Roxi button. Districts and all other pages come later.
   Needs a new Android build (video player is native). It is a new project in the SAME Expo account:
   the owner keeps the account, because the current app's over-the-air updates depend on it.
2. **Pages:** the new home stage, then districts: rebuild the busiest districts natively first (Mercadito, Servicios, Trabajo), then the rest.
3. **Takeover:** when the owner says the new app is better on the phone, it replaces the old one.

Status labels follow the house rule: REAL / DEMO / MOCK / BLOCKED / NOT IMPLEMENTED.
