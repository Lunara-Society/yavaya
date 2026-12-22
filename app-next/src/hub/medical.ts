/**
 * Google Play only takes medical tools from an organization's account, and Yavaya's is a person's (docs/PLAY-STORE.md, blocker
 * 5). Until that changes, the app made for Google Play has none of them: metro.config.js leaves their code out, and nothing in
 * the app offers what is not there. Every other build has them all. To bring them back, take one line out of eas.json.
 */
export const MEDICAL_TOOLS: readonly string[] = ['aid', 'vitals', 'care', 'sheet'];
export const hasMedical = process.env.EXPO_PUBLIC_MEDICAL !== 'none';
/** Whether this app has that tool. */
export const isHere = (tool: string): boolean => hasMedical || !MEDICAL_TOOLS.includes(tool);
