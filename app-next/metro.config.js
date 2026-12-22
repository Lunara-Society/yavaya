// The new app reuses the current app's sign-in, server client and Roxi tools (NEW_APP_PLAN.md):
// Metro watches mobile/src and resolves its packages from this app's node_modules, so both
// apps run the very same code while both exist.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.watchFolders = [path.resolve(__dirname, '../mobile/src')];
config.resolver.nodeModulesPaths = [path.resolve(__dirname, 'node_modules')];
// A photograph read by the graphics chip (the moon's face). As a .jpg, Android would keep it as one of its own
// drawables, which has no file to open; under another ending it stays a file.
config.resolver.assetExts.push('photo');

// The store's app leaves the districts' films out and brings them later on Wi-Fi (src/films/library.ts):
// they are a quarter of its weight. Every other build carries them inside. Asked for a film that is not
// there, `require` gives an empty module instead of a number, which is how the library knows.
const lighter = process.env.EAS_BUILD_PROFILE === 'production' || process.env.YAVAYA_FILMS === 'later';
// Example: '../../assets/districts/films/salud.mp4' matches; '../../assets/districts/mercadito-v2.mp4' does not (try it at https://regex101.com)
const DISTRICT_FILM = /\/districts\/films\/[a-z]+\.mp4$/;
// The app made for Google Play has no medical tools (src/hub/medical.ts): not hidden, but left out, down to their words.
const noMedical = process.env.EXPO_PUBLIC_MEDICAL === 'none';
// Example: '/app-next/src/vitals/Vitals.tsx' matches; '/app-next/src/salud/careFacts.ts', which also tells others the time,
// does not (try it at https://regex101.com)
const MEDICAL = /\/app-next\/src\/(?:vitals\/|words\/(?:aid|vitals)\.|salud\/(?:Aid|aid|Care\.|Sheet\.|BodyStage\.))/;
if (lighter || noMedical) {
  config.resolver.resolveRequest = (context, name, platform) => {
    if (lighter && DISTRICT_FILM.test(name)) return { type: 'empty' };
    const found = context.resolveRequest(context, name, platform);
    return noMedical && found.type === 'sourceFile' && MEDICAL.test(found.filePath) ? { type: 'empty' } : found;
  };
}
module.exports = config;
