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

1. **Upload key (20 Dec, open).** Play Console already holds version codes 1 and 2 for yavaya.lat. Its upload
   certificate SHA-256 is `1A:35:C6:D8:D7:D7:3E:9D:30:CC:B0:23:CF:C9:9E:00:97:55:E4:68:FD:04:0B:00:2C:99:AB:C4:AA:C5:AB:39`
   (public; checked by the Play-listing assistant in Play Console). It is not the old EAS key in
   docs/synapse/PROJECT_MEMORY.md (`1C:5E:…:E6:E9`), it is not in this repository or its history, and the new
   Expo project (yavaya-next, b349fa51) has never built yavaya.lat. The old Expo project (9e779c70) is not visible
   from Claude's Expo login. Do not run the store build with a new key until this is settled:
   - **Found:** the owner finds the keystore with that SHA-256 (expo.dev → each Yavaya project → Credentials →
     Android → yavaya.lat lists each keystore's SHA-256) and uploads it to yavaya-next → Credentials → Android →
     yavaya.lat. The key goes from the owner's browser to Expo only. Then run the store build; the first bundle is
     version code 3 (app-next/app.config.js).
   - **Lost:** run the store build (Expo makes a new key), take the public certificate from the bundle
     (`keytool -printcert -rfc -jarfile app.aab`), and the owner requests an upload key reset in Play Console
     (App integrity). The app signing key does not change.
   - **20 Dec result:** the owner had deleted the old Expo project, so the key is lost. Store build run
     50632928397 (local EAS build, commit 7917874): yavaya.lat, version code 3, account deletion included, signed
     with the Expo key "Build Credentials T4zjzkAf_1", upload certificate SHA-256
     `6B:BD:88:88:2B:C5:C3:53:68:E5:4B:2F:CC:3F:C6:31:BF:2D:7B:F8:07:DE:AA:33:BB:8A:8F:E6:D0:1A:85:98`.
     The bundle and its upload_certificate.pem are the run's artifact (kept 14 days). Next: upload key reset
     with that certificate, then upload this bundle once Google approves.
2. **Account deletion: DONE (20 Dec).** In the app at the bottom of Mis anuncios, and on the web at
   https://yavaya.lat/account/delete (this is the link for the Data safety form). The privacy policy explains
   what is deleted and what is kept: https://yavaya.lat/privacy#borrar-cuenta. Details in
   platform/docs/CONFIGURATION.md, "Account deletion".
3. **Selling digital things.** The app spends tokens (renewing a listing). Google requires Google Play Billing
   for buying digital items inside the app, so the app must not sell tokens or link to a token purchase page.
   Check every screen and every page the app opens in the browser before upload.
4. **Closed test first.** The developer account is personal and new, so Google requires a closed test with at
   least 12 testers opted in for 14 days in a row before production can be requested (docs/synapse/KNOWN_ISSUES.md #1).

## For ChatGPT: the listing and forms

- **Privacy policy URL:** https://yavaya.lat/privacy. Check it covers the app: microphone for Roxi, photos,
  location if used, and account deletion once it exists.
- **Permissions to explain:** RECORD_AUDIO (talking to Roxi; the microphone in every text box, which is the phone's own voice
  typing), CAMERA (selling photos and films, the QR of a deal, "Leeme este papel"),
  photos through the system picker (selling photos). Storage permissions may arrive from libraries; decide
  whether to block them in `app.json` → `blockedPermissions`.
- **Health apps declaration (every published app has to send it, also one without health features):** Play Console, App
  content, "Health apps". Ours has some, so they are ticked: *Emergency and First Aid* ("Primeros auxilios", emergency
  numbers), medicine and appointment reminders ("Mis medicinas y citas", nothing leaves the phone), and calm breathing. It is
  not a medical device, gives no diagnosis and no doses, and no doctor has reviewed the first aid yet. Google says how:
  <https://support.google.com/googleplay/android-developer/answer/14738291> and the categories:
  <https://support.google.com/googleplay/android-developer/answer/13996367>.
- **Data safety, Google's text reader (ML Kit, since 22 Dec):** the app never sends the photo of a paper or its words anywhere.
  But Google's own library sends Google technical data, and the form must say so: device information, app version, an
  installation identifier (not tied to a person), performance, errors and the languages found; encrypted, not shared with
  others, for diagnostics and analytics. Google's list: https://developers.google.com/ml-kit/android-data-disclosure. Voice
  typing is the phone's service: the app gets only the text. Our privacy page says both (yavaya.lat/privacy#app).
- **Data safety, "Buenos días" (since 22 Dec):** only for who uses it with an account, and only for the people they chose. The server keeps
  the hour of their last morning (one, never a history), the hour by which they are expected, and who may see it; it is encrypted on
  the way and deleted with the account. In the form: *App activity, other actions*, collected and optional, for the app to work, not
  shared with other companies. It is not a health record and not an emergency service, and the app and the site both say so.
- **Data safety form, content rating, target audience (not for children), store texts in Spanish, icon 512 px,
  feature graphic 1024 × 500, phone screenshots.** Use the real app, with no invented numbers or reviews.
- **Roxi stays exactly as she is** (identity lock): screenshots and graphics use her real look, never a redraw.
