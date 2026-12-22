// What the app for Google Play does not ask Android for. Google wants a form and a film for each service that goes on by itself
// (https://support.google.com/googleplay/android-developer/answer/13392821), and the app has none: the calls' library brings one to share the
// screen, which nobody here can do. The other one, sound with the app closed, is left out by expo-audio itself (app.config.js).
const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

const SCREEN_SHARING = 'com.oney.WebRTCModule.MediaProjectionService';

module.exports = (config) => withAndroidManifest(config, (manifest) => {
  const app = AndroidConfig.Manifest.getMainApplicationOrThrow(AndroidConfig.Manifest.ensureToolsAvailable(manifest.modResults));
  app.service = [...(app.service ?? []), { $: { 'android:name': SCREEN_SHARING, 'tools:node': 'remove' } }];
  return manifest;
});
