# Google Play release of the new app ("Yavaya", app-next/)

Owner, 20 Dec 2026: the new app is now Yavaya. ChatGPT prepares the Play Store listing; Claude handles the build
and the server. This page is the shared checklist. Mark items done here when they are done.

## Now (23 December 2026)

**The candidate: version code 6, version 1.0.0.** Checked on 23 December; this is the file to upload.

| | |
|---|---|
| Commit | `60ab0a69` (branch `claude/play-6`) |
| Build | <https://github.com/Lunara-Society/yavaya/actions/runs/51308398207>, artifact `yavaya-google-play-bundle` (kept until 6 January 2027) |
| File | `yavaya.aab`, 326,526,250 bytes, SHA-256 `13f44bd0ef5f6bbf9ce5b5c4d01af9124276a21fa2c9d97a6be72adad3cb0a7e` |
| Upload certificate SHA-256 | `6B:BD:88:88:2B:C5:C3:53:68:E5:4B:2F:CC:3F:C6:31:BF:2D:7B:F8:07:DE:AA:33:BB:8A:8F:E6:D0:1A:85:98`, the one Google approved |
| Foreground services | None of its own: no `FOREGROUND_SERVICE_MEDIA_PLAYBACK`, no `AudioControlsService`, no screen sharing. The plain `FOREGROUND_SERVICE` comes with Android's own WorkManager and needs no form |
| Automated | 437 app tests; the server's full suite is in CI |
| Virtual phone (Android 14, `store-check` in the same run) | 89 screens opened, none closed itself. The machine's phone stopped once by itself on "Roxi presenta tu producto" and that screen opened the second time |
| **Real phone** | **Not yet.** To try on one: Roxi's greeting and voice, a film with sound, mute, pause, going Home and coming back, locking and unlocking |


It replaces build 3 (uploaded) and build 5 (never uploaded). Since build 3: no background playback and no screen sharing service, no medical tools, no way to buy anything digital.
The answers for every form are in [PLAY-FORMS.md](PLAY-FORMS.md).

| Who | What is left |
|---|---|
| Done | The website is live with the closed shops and the complete deletion (23 December, 13:32 UTC, commit 8779e4f, checked on yavaya.lat) |
| Owner | Make the reviewer's account and type it in Play Console (PLAY-FORMS.md, 7) |
| Dot | Upload the .aab to Closed Alpha, fill in the forms from PLAY-FORMS.md, send for review |
| **Owner, then Dot** | **Google asks for an organization account (24 Dec): correct the *Financial features* form. The website it needed is live since 21:17 UTC. Every step and the answer to Google support: PLAY-FORMS.md, 8** |
| Dot | Internal testing still has build 2: if Google complains about its permission, put this build there too |
| Owner | 16 to 18 people with Android; at least 12 in the test for 14 days in a row. **The closed test has not begun** |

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
   - **22 Dec: the file to upload is version code 5, version 1.0.0** (run 51165946828, commit c66ac22; version 4 was a build that stopped). Same
     upload certificate. Without the medical tools (blocker 5). It was opened on a virtual phone before anybody got it: 72 screens, nothing
     closed itself ("store-check" in that run). About 183 MB for one new phone (Google allows 500:
     <https://support.google.com/googleplay/android-developer/answer/9859372>). The owner has the file and the certificate. Do not use version 3.
2. **Account deletion: DONE (20 Dec).** In the app at the bottom of Mis anuncios, and on the web at
   https://yavaya.lat/account/delete (this is the link for the Data safety form). The privacy policy explains
   what is deleted and what is kept: https://yavaya.lat/privacy#borrar-cuenta. Details in
   platform/docs/CONFIGURATION.md, "Account deletion".
3. **Selling digital things: DONE (23 Dec)**, see `platform/docs/STORE-VISIT.md`. The app spends tokens (renewing a listing). Google requires Google Play Billing
   for buying digital items inside the app, so the app must not sell tokens or link to a token purchase page.
   Check every screen and every page the app opens in the browser before upload.
4. **Closed test first.** The developer account is personal and new, so Google requires a closed test with at
   least 12 testers opted in for 14 days in a row before production can be requested (docs/synapse/KNOWN_ISSUES.md #1).

5. **Health tools need an organization account. DECIDED (owner, 22 Dec): there is no company yet, so the first road below: the personal
   account, with version 5, without the medical tools.** Google only takes health apps "such as
   medical apps" from an *organization* developer account, and ours is personal
   (<https://support.google.com/googleplay/android-developer/answer/10788890>, 1.2;
   <https://support.google.com/googleplay/android-developer/answer/13634885>). What counts are the features under "Medical" in the
   Health apps declaration (<https://support.google.com/googleplay/android-developer/answer/14738291>). Other developers write that
   every app with one of those ticked was refused from a personal account ("Some types of apps can only be distributed by
   organizations"), that the 14-day test does not help, and that an honest form without them passes
   (<https://dev.ootssu.com/en/posts/one-checkbox-demanded-a-company>). Two roads:
   - **Now, on the personal account (this is how it is built today):** the store app leaves out the medical tools ("Primeros auxilios",
     "Presión y azúcar", "Mis medicinas y citas", "Hoja para el doctor"). They are not hidden, which Google forbids: their code is not in the
     bundle, and the build stops if a sentence of theirs is (`tools/store/left-out.mjs`). In the form: *Stress Management, Relaxation,
     Mental Acuity* only ("Un momento de calma"). "Emergencias" is a list of phone numbers and "No vas solo" is neighbours keeping
     each other company: neither is medical, and the listing must not say otherwise. The medical tools come back in a later version,
     sent to Google for review like any other, never over the air: take `EXPO_PUBLIC_MEDICAL` out of `app-next/eas.json`.
     The everyday app (the file we send, and its updates) has them all.
   - **With an organization account:** everything. The personal account can be turned into one inside Play Console, for good
     (<https://support.google.com/googleplay/android-developer/answer/16260648>): it needs a registered organization, its D-U-N-S number
     (free, up to 30 days) and its website proved, then 72 hours before sending an app.

6. **Financial features (24 Dec, from Google support).** Whatever was ticked in that form can ask for an organization account by itself. The true answer is *My app doesn't
   provide any financial features*: every option of Google's was compared with version 6 in PLAY-FORMS.md, 8. One thing did not fit, the reward for inviting friends, which the
   app could reach on the website, and it is closed to the app from that day. The notebook of the fiado is told to Google openly; if they count it, it leaves the store version.

## The road to the store, in order

Only the owner (or ChatGPT with him, in Play Console) can press these. Sources: Google's pages
<https://support.google.com/googleplay/android-developer/answer/9842756>,
<https://support.google.com/googleplay/android-developer/answer/9845334> and
<https://support.google.com/googleplay/android-developer/answer/14151465>.

1. **Upload key reset:** Play Console, "Manage Play app signing", "Upload key certificate", *Request upload key reset*, and choose
   `upload_certificate.pem` (it comes with the build). Until Google accepts it, no file made with our key can be uploaded.
2. **Internal test (optional, minutes, no review):** the owner alone, to see that the app from the store opens on his phone. Never put the
   12 testers here: who is in the internal test does not get the closed one until they leave it.
3. **Forms** under "App content": privacy policy, ads (yes: members' promoted ads), sign-in details, target audience, content rating, Data safety, Health apps, Financial features.
4. **Closed test:** "Test and release", "Testing", "Closed testing", "Manage track", "Testers": a list with the Gmail address of at least 12
   people (15 is wiser: one who leaves starts again), upload the file, send for review. The link for testers can take some hours.
5. **14 days in a row** with at least 12 people in. Ask them to use it and to say what they do not like: Google asks later how they
   used it, what they said and what was changed because of it.
6. **Production request:** the questions above, then a review of about seven days.

**Message to find testers** (personal, by WhatsApp; the owner sends it, never a bot):

> ¡Hola! Estoy por lanzar Yavaya, la app para comprar, vender y ayudarnos entre centroamericanos. Google me pide que 12 personas la prueben
> 14 días antes de abrirla a todos. ¿Me ayudás? Solo necesitás un teléfono Android. Mandame el Gmail que usás en Google Play y te
> paso el enlace. Es gratis y la podés borrar cuando terminen los 14 días.

**Message with the link** (when the test is open):

> ¡Gracias por ayudarme! 1) Abrí este enlace en tu teléfono: [enlace]. 2) Aceptá ser tester. 3) Instalá Yavaya desde Google Play. Lo más
> importante: quedate en la prueba los 14 días, no te salgas antes. Usala un ratito cuando puedas y contame qué te gustó, qué no y qué te falló.

## For ChatGPT: the listing and forms

- **Privacy policy URL:** https://yavaya.lat/privacy. Check it covers the app: microphone for Roxi, photos,
  location if used, and account deletion once it exists.
- **Permissions to explain:** RECORD_AUDIO (talking to Roxi; the microphone in every text box, which is the phone's own voice
  typing), CAMERA (selling photos and films, the QR of a deal, "Leeme este papel"),
  photos through the system picker (selling photos). Storage permissions may arrive from libraries; decide
  whether to block them in `app.json` → `blockedPermissions`.
- **Health apps declaration (every published app has to send it, also one without health features):** Play Console, App
  content, "Health apps". With the medical tools in the app (see blocker 5), these are ticked: *Emergency and First Aid* ("Primeros
  auxilios"), *Diseases and Conditions Management* ("Presión y azúcar"), *Medication and Treatment Management* and *Healthcare
  Services and Management* ("Mis medicinas y citas", "Hoja para el doctor"), and *Stress Management, Relaxation, Mental Acuity* ("Un
  momento de calma"). Without them, only the last one. Nothing of it leaves the phone, it is not a medical device, gives no diagnosis
  and no doses, and no doctor has reviewed it yet. The store description then has to say, in these words, that Yavaya is "not a
  medical device and does not diagnose, treat, cure, or prevent any medical condition", that a health professional should be asked,
  and that "Presión y azúcar" needs one's own blood pressure or sugar meter
  (<https://support.google.com/googleplay/android-developer/answer/16679511>). Google says how:
  <https://support.google.com/googleplay/android-developer/answer/14738291> and the categories:
  <https://support.google.com/googleplay/android-developer/answer/13996367>.
- **Foreground services: nothing to declare (since 22 Dec).** The store app asks for no service that goes on by itself: no sound with the app
  closed, no sharing of the screen (`app-next/app.config.js`, `app-next/tools/store/withStoreManifest.js`). Google asks for a form and a film
  for each (<https://support.google.com/googleplay/android-developer/answer/13392821>), and the build stops if one comes back. All native
  parts are ready for phones with 16 KB pages (checked on the 22 Dec build), and the app is made for Android 16 (API 36).
- **After the first upload:** Play Console shows the "App signing key certificate" (SHA-256). Send it to Claude: it is public, and with it
  the links to yavaya.lat open in the store app (`platform/src/config/android-app.ts`).
- **Data safety, Google's text reader (ML Kit, since 22 Dec):** the app never sends the photo of a paper or its words anywhere.
  But Google's own library sends Google technical data, and the form must say so: device information, app version, an
  installation identifier (not tied to a person), performance, errors and the languages found; encrypted, not shared with
  others, for diagnostics and analytics. Google's list: https://developers.google.com/ml-kit/android-data-disclosure. Voice
  typing is the phone's service: the app gets only the text. Our privacy page says both (yavaya.lat/privacy#app).
- **Data safety, "Buenos días" (since 22 Dec):** only for who uses it with an account, and only for the people they chose. The server keeps
  the hour of their last morning (one, never a history), the hour by which they are expected, and who may see it; it is encrypted on
  the way and deleted with the account. In the form: *App activity, other actions*, collected and optional, for the app to work, not
  shared with other companies. It is not a health record and not an emergency service, and the app and the site both say so.
- **Sign-in details for Google's reviewers (Play Console, App content, "Sign-in details"; needed, or the review fails):** parts of the app
  need an account, so Google asks for one it can use at any time, with no code sent to anybody's phone
  (<https://support.google.com/googleplay/android-developer/answer/15748846>). Do not give a Google account: Google's own
  check stops an unknown person. Make a new member just for them at https://yavaya.lat/register, with an email the owner can open and
  a password of its own, confirm the email, and leave "dos pasos" off. Then write in the form (in English): "Open Salud, then 'Buenos
  días', and tap 'Entrar con mi correo'. Enter the email and the password. The same account works everywhere in the app. Selling,
  'Mis anuncios', 'Fiado' and 'No vas solo' need it; most of the rest opens without an account." The password goes only in
  that form, never in this repository or in a chat.
- **Data safety form, content rating, target audience (not for children), store texts in Spanish, icon 512 px,
  feature graphic 1024 × 500, 2 to 8 phone screenshots of 9:16 (<https://support.google.com/googleplay/android-developer/answer/9866151>).** Use
  the real app, with no invented numbers or reviews.
- **What the listing must not show or say (22 Dec):** "Primeros auxilios", "Presión y azúcar", "Mis medicinas y citas" and "Hoja para el doctor".
  They are not in the store version, so no picture and no word of them. Salud in the store is company, "Buenos días", "Leeme este papel",
  "Hablá por mí", "Un momento de calma" and the emergency numbers.
- **Roxi stays exactly as she is** (identity lock): screenshots and graphics use her real look, never a redraw.
