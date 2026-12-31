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
// - version 1.0.0: what people read in the store. The everyday app keeps its own.
// - no sound with the app closed and no sharing of the screen: the app does neither, and Google asks for a form and a film for both.
const STORE_PROFILE = 'production';
const ALPHA_PROFILE = 'alpha';
const LAST_PLAY_VERSION_CODE = 2;
const FIRST_PUBLIC_VERSION = '1.0.0';

module.exports = ({ config }) => {
  const alpha = process.env.EAS_BUILD_PROFILE === ALPHA_PROFILE;
  if (!alpha && process.env.EAS_BUILD_PROFILE !== STORE_PROFILE) return config;
  return {
    ...config,
    name: 'Yavaya',
    extra: { ...config.extra, alphaAccess: alpha },
    version: FIRST_PUBLIC_VERSION,
    scheme: 'yavaya',
    android: { ...config.android, package: 'yavaya.lat', versionCode: LAST_PLAY_VERSION_CODE },
    plugins: [...config.plugins.map((plugin) => (plugin === 'expo-audio' ? ['expo-audio', { enableBackgroundPlayback: false }] : plugin)), './tools/store/withStoreManifest.js'],
    runtimeVersion: { policy: 'fingerprint' },
    updates: {
      ...config.updates,
      url: `https://u.expo.dev/${config.extra.eas.projectId}`,
      checkAutomatically: 'ON_LOAD',
      fallbackToCacheTimeout: 0,
    },
  };
};
