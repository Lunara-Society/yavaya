import {wrapFrame} from './aurora.ts';

export type TurnStyle='orbit'|'sweep';
export function dragAngle(style:TurnStyle, start:number, dx:number, size:number, wrapDrag=false) {
  const width=Math.max(1,size);
  if (style==='orbit') return wrapFrame(start+36*dx/width);
  if (wrapDrag) return wrapFrame(start+16*dx/width,16);
  return Math.max(0,Math.min(15,start+28*dx/width));
}

// The 36 angles form a full circle. The 16-view sheets are a narrow
// arc, so reverse them at each end. Resume from the angle in hand.
export function nextLeg(style:TurnStyle, current:number, direction:number, duration:number) {
  if (style==='orbit') {
    const from=current>=35.999 ? 0 : Math.max(0,current);
    return {from,to:35.999,end:0,direction:1,ms:Math.max(16,Math.round(duration*(36-from)/36))};
  }
  const from=Math.min(15,Math.max(0,current));
  const to=from>=15 || (from>0 && direction<0) ? 0 : 15;
  return {from,to,end:to,direction:to===0?1:-1,ms:Math.max(16,Math.round(duration*Math.abs(to-from)/15))};
}
