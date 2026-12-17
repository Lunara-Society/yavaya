// The new app reuses the current app's sign-in, server client and Roxi tools (NEW_APP_PLAN.md):
// Metro watches mobile/src and resolves its packages from this app's node_modules, so both
// apps run the very same code while both exist.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.watchFolders = [path.resolve(__dirname, '../mobile/src')];
config.resolver.nodeModulesPaths = [path.resolve(__dirname, 'node_modules')];
module.exports = config;
