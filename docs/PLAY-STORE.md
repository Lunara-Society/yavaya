# Google Play release of the new app ("Yavaya", app-next/)

Owner, 20 Dec 2026: the new app is now Yavaya. ChatGPT prepares the Play Store listing; Claude handles the build
and the server. This page is the shared checklist. Mark items done here when they are done.

## Ready (Claude, 20 Dec)

- **Store build configuration.** An EAS build with the `production` profile turns app-next into the store app:
  name "Yavaya", package `yavaya.lat` (the identifier already registered in Play Console), sign-in scheme
  `yavaya` (already allowed by the server), Android App Bundle (.aab), version code counted up by Expo, updates
  on the `production` channel with a fingerprint runtime. See `app-next/app.config.js` and `app-next/eas.json`.
  Everyday builds and the Mercadito preview are unchanged.
- **Build button.** GitHub → Actions → "Yavaya Google Play build" → Run workflow. It checks the store
  configuration and starts the build on Expo. The finished .aab is downloaded from expo.dev (project
  yavaya-next → Builds). It never submits anything: uploading to Play Console stays with the owner.
- **Upload key.** Expo generates and keeps it on the first store build. It is never in the repository. Play App
  Signing keeps the real signing key.
- **Upload rules.** The repository's `.easignore` now lets app-next through to Expo's build servers. The website
  is still left out.

## Blockers to clear before the first upload

1. **Was a bundle ever uploaded to the "yavaya.lat" app in Play Console?** (Owner: Play Console → the app →
   Test and release → App bundle explorer.) If **no**, the first upload sets the new upload key and all is well.
   If **yes**, it was signed by the old app's key, and that key has to be found first. The old Expo project
   (9e779c70…) is not visible from this Expo login.
2. **Account deletion (Google requires it).** Yavaya has accounts, so Play needs a way to delete an account
   **inside the app** and **from a web page** whose link goes in the Data safety form. Neither exists yet.
   Claude builds it once the owner decides what is erased and what is kept (for example the token ledger and
   audit records for legal and fraud reasons, which Google allows if the policy says so).
3. **Selling digital things.** The app spends tokens (renewing a listing). Google requires Google Play Billing
   for buying digital items inside the app, so the app must not sell tokens or link to a token purchase page.
   Check every screen and every page the app opens in the browser before upload.
4. **Closed test first.** The developer account is personal and new, so Google requires a closed test with at
   least 12 testers opted in for 14 days in a row before production can be requested (docs/synapse/KNOWN_ISSUES.md #1).

## For ChatGPT: the listing and forms

- **Privacy policy URL:** https://yavaya.lat/privacy. Check it covers the app: microphone for Roxi, photos,
  location if used, and account deletion once it exists.
- **Permissions to explain:** RECORD_AUDIO (talking to Roxi; spoken searches only when the member turns them on),
  photos through the system picker (selling photos). Storage permissions may arrive from libraries; decide
  whether to block them in `app.json` → `blockedPermissions`.
- **Data safety form, content rating, target audience (not for children), store texts in Spanish, icon 512 px,
  feature graphic 1024 × 500, phone screenshots.** Use the real app, with no invented numbers or reviews.
- **Roxi stays exactly as she is** (identity lock): screenshots and graphics use her real look, never a redraw.
