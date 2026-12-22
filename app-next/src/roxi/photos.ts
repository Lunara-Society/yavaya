/**
 * Photos the member showed Roxi in this conversation ("Roxi ve"). When she prepares a listing,
 * the sell screen starts with them, as the website's panel does (platform/src/ui/roxi/drafts.ts).
 * Nothing leaves the phone except to Roxi's conversation; the store empties with each new one.
 */
export type RoxiPhoto = { uri: string; name: string; type: string };

/** The server's MERCADITO_RULES.maxPhotos (platform/src/config/business-rules.ts): a listing takes no more. */
export const MAX_SHOWN = 6;

let shown: RoxiPhoto[] = [];
const waiting = new Set<() => void>();

/** Tells a sell form that is already open that a photo has just arrived. */
export function onPhoto(listener: () => void): () => void {
  waiting.add(listener);
  return () => waiting.delete(listener);
}

export function rememberPhoto(photo: RoxiPhoto): void {
  shown = [...shown.filter((kept) => kept.uri !== photo.uri), photo].slice(-MAX_SHOWN);
  waiting.forEach((listener) => listener());
}

/** Read without emptying, so a render that runs twice still sees them; forgetPhotos() empties. */
export function shownPhotos(): RoxiPhoto[] {
  return shown;
}

export function forgetPhotos(): void {
  shown = [];
}
