/**
 * The microphone on the home opens the question already listening. It is a note left for the screen and not part of its
 * address: a link from outside the app can open the question, and cannot make the phone listen.
 */
let wanted = false;
export const speakFirst = (): void => { wanted = true; };
export function takeTurn(): boolean {
  const was = wanted;
  wanted = false;
  return was;
}
