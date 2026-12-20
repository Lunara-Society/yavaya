// The Google Play build of the new app (owner, 20 Dec 2026: "the new app is Yavaya").
//
// app.json stays the everyday configuration ("Yavaya Nueva", package yavaya.lat.next), and the
// Mercadito preview workflow edits app.json for its own package. Only an EAS build with the
// `production` profile changes it here, into the store app:
//
// - package `yavaya.lat`: the identifier already registered in Play Console (D-004 in
//   docs/synapse/DECISION_LOG.md). It becomes permanent with the first bundle uploaded there.
// - scheme `yavaya`: the sign-in return address the server already allows
//   (platform/src/server/auth/mobile.ts, MOBILE_REDIRECTS).
// - runtime version from the native fingerprint, so an over-the-air update on the
//   `production` channel only ever reaches a store build whose native code matches it.
// - versionCode 2: Play Console already holds version codes 1 and 2 for yavaya.lat. EAS keeps
//   the build number remotely (eas.json) and starts from this value only on its first store
//   build, which therefore becomes 3. Later builds count up from the remote number.
const STORE_PROFILE = 'production';
const LAST_PLAY_VERSION_CODE = 2;

module.exports = ({ config }) => {
  if (process.env.EAS_BUILD_PROFILE !== STORE_PROFILE) return config;
  return {
    ...config,
    name: 'Yavaya',
    scheme: 'yavaya',
    android: { ...config.android, package: 'yavaya.lat', versionCode: LAST_PLAY_VERSION_CODE },
    runtimeVersion: { policy: 'fingerprint' },
    updates: {
      ...config.updates,
      url: `https://u.expo.dev/${config.extra.eas.projectId}`,
      checkAutomatically: 'ON_LOAD',
      fallbackToCacheTimeout: 0,
    },
  };
};
