# Closed Alpha access (not yet deployed)

Google Play eligibility controls distribution. Native Closed Alpha authorization
controls entry to the app. A pre-existing APK without the gate can still open
offline; previously downloaded artwork or public website content is not
retroactively hidden or erased. No destructive action is taken on a phone.

## Build and release
- The new `alpha` EAS profile extends the store profile (same package
  `yavaya.lat`, same signing configuration, incrementing version code), with
  an isolated `alpha-access` update channel and an embedded Alpha flag.
- Deploy the server changes first, then verify the endpoint and administrator
  controls against a staging database. Prepare the new signed bundle using
  `eas build --platform android --profile alpha`. Do not upload it until the
  owner and an approved test member have verified the gate on physical devices.
- Before Play review, maintain a dedicated authorized **non-admin** review account
  with reusable English sign-in instructions and no personal data. Verify that its
  login works on the exact candidate from any reviewer location; update Play Console
  App content > Sign-in details and ensure all restricted screens are reviewable.
  Never share the owner's credentials. [Google requirements](https://support.google.com/googleplay/android-developer/answer/15748846).
- Never publish an ungated/preview update to the alpha-access channel. Keep
  the existing production and preview channels unchanged. The normal
  `production` profile is available when the closed test ends, not to replace
  a gated Alpha build while it is still testing.
- Admin → La app: reportes y salud → Acceso a la prueba cerrada Alpha:
  enter the exact registered, verified account email to grant or revoke.
  The administrator is never denied by this mechanism. Testers register and
  verify their website account before the grant and separately join Play.
- New Alpha builds fail closed before mounting any home, district, Roxi, or
  deep-link screen; access is checked at startup, foreground and periodically
  while open. Offline or invalid responses never grant access. This means
  approved Alpha members must be online to use the build.
- Explicitly revoked native bearer sessions are denied on the server and no
  new native session is issued. Public website sign-in and data remain
  unchanged; existing public content and previously cached/offline material
  are not access-controlled by the gate. The Android Play list must still be
  managed independently.

## Validation
The focused integration tests use generated fictional members only. Manual
release checks: owner allowed; verified authorized member allowed; unlisted
and revoked member denied; restart, background/foreground, offline, account
change, and other tester unaffected. Revoke only the target member, not a
device, and never delete their data. Reauthorize with the same admin control.
