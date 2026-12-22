// The files of the medical tools (src/hub/medical.ts), which the app made for Google Play does not have. metro.config.js leaves
// them out of the real app, and the previewer (tools/screen-check) out of its pictures, so both show the same.
// Example: '/app-next/src/vitals/Vitals.tsx' matches; '/app-next/src/salud/careFacts.ts', which also tells others the time,
// does not (try it at https://regex101.com)
exports.MEDICAL_FILES = /\/app-next\/src\/(?:vitals\/|words\/(?:aid|vitals)\.|salud\/(?:Aid|aid|Care\.|Sheet\.|BodyStage\.))/;
exports.leavesOut = process.env.EXPO_PUBLIC_MEDICAL === 'none';
