// Bounds measured on the supplied 1536 × 864 master. The gold rim is
// asymmetric about the room's centre. Inset each side by four source pixels.
export const room = {width:1536,height:864};
export const glass = {left:440,top:149,right:1109,bottom:504};
const width = glass.right-glass.left;
const height = glass.bottom-glass.top;
const percent = (part:number,total:number):`${number}%`=>`${100*part/total}%`;

// Both axes are relative to the image itself, never the phone or its safe area.
export const aperture = {
  left:percent(glass.left,room.width), top:percent(glass.top,room.height),
  width:percent(width,room.width), height:percent(height,room.height),
};

// Limit the native surface itself to the film. Leave the real stone visible
// through the rest of the smoked glass, even with a tall portrait master.
export function projection(aspect:number) {
  return {
    width:percent(Math.min(width,height*aspect),width),
    height:percent(Math.min(height,width/aspect),height),
  };
}

// Store builds can have a film available only over the network. An explicit
// cinema request can stream it, but browsing the strip must never do so.
export function canPreview(film:number|string,active:boolean,still:boolean) {
  return active && !still && (typeof film==='number'||film.startsWith('file:'));
}

// Show source columns [85, 1483). This keeps both chairs, the desk and
// the entire vertical composition. The photo and its aperture scale as one.
export const crop = {left:85, width:1398};
export const studioAspect = crop.width / room.height;
export const plate = {width:percent(room.width,crop.width), left:percent(-crop.left,crop.width)};
export const screenBottom = glass.bottom / crop.width;

// The artwork in the remaining glass is the original wall with just a
// little reflected colour at either edge of the film. No second decoder.
export function spill(aspect:number, edge:string) {
  const margin = Math.max(0, (1 - height * aspect / width) * 50);
  return `linear-gradient(90deg, #03020160 0%, ${edge}10 ${margin*.53}%, ${edge}38 ${margin}%, ${edge}38 ${100-margin}%, ${edge}10 ${100-margin*.53}%, #03020160 100%)`;
}

export function wallAudio(visible:boolean, sound:boolean, speaking:boolean, requested:boolean, paused:boolean) {
  return visible && sound && !speaking && requested && !paused;
}
