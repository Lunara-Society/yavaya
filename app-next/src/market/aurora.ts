export const worlds = ['mercado','salud','trabajo','hogar','campo','diaspora'] as const;
export type World = typeof worlds[number];
export const isWorld = (key:string):key is World => worlds.some(name=>name===key);
export const wrapFrame = (n:number,count=36) => ((Math.floor(n)%count)+count)%count;
export const worldPeriod = 5980;
export const nextWorld = (key:string) => worlds[(worlds.findIndex(w=>w===key)+1)%worlds.length]!;

export function worldOpacity(seconds:number) {
  const start=Math.max(0,Math.min(1,(seconds-1.64)/.49));
  const end=Math.max(0,Math.min(1,(5.11-seconds)/.54));
  const v=start*end;
  return v*v*(3-2*v);
}
export function slowFrames(samples:number[]) {
  // Ignore a one-off scheduling hiccup. Two sustained slow intervals cut ambient effects.
  return samples.length>=2 && samples.slice(-2).every(f=>f>0 && f<23);
}
export function renderPolicy(mode:'auto'|'direct'|'full',reduced:boolean,slow:boolean){
  const direct=mode==='direct';
  const scaled=mode==='auto' && slow;
  return {direct,still:reduced||direct,ambient:!(reduced||direct||scaled)};
}
export function secretAt(index:number) {
  const surprises=['eclipse','stars','quill'] as const;
  return surprises[wrapFrame(index,surprises.length)]!;
}
export function cueHit(cue:string,seconds:number){
  if(cue==='bond')return seconds>=2.46 && seconds<2.72;
  if(cue==='heart')return seconds>=1.49 && seconds<1.73;
  if(cue==='thanks')return seconds>=1.53 && seconds<1.79;
  return false;
}
