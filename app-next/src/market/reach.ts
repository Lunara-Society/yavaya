/** The three end points are measured in the 720 × 1280 locked camera.
 * A tap outside the physical reach is carried the rest of the way by light. */
export const contacts = [
  {x:84.6, y:371.5}, {x:75.5, y:410.2}, {x:66.9, y:463.3},
] as const;

export function featherBox(plate: number) {
  const unit = plate / 720;
  const width = Math.max(48, 137 * unit), height = Math.max(56, 175 * unit);
  const left = Math.max(0, contacts[1].x * unit - width / 2);
  return {width, height, left, top: contacts[1].y * unit - height / 2};
}

export function nearestReach(plate: number, x: number, y: number) {
  const unit = plate / 720;
  const {left, top, width, height} = featherBox(plate);
  const valid = unit > 0 && Number.isFinite(x) && Number.isFinite(y);
  const hit = valid ? {
    x: left + Math.max(0, Math.min(width, x)),
    y: top + Math.max(0, Math.min(height, y)),
  } : {x: contacts[1].x * unit, y: contacts[1].y * unit};
  let take = 1, best = Infinity;
  contacts.forEach((p, i) => {
    const d = (p.x * unit - hit.x) ** 2 + (p.y * unit - hit.y) ** 2;
    if (d < best) { best = d; take = i; }
  });
  const tip = contacts[take]!;
  return { take, hit, end: { x: tip.x * unit, y: tip.y * unit } };
}

// Use the video clock, including after delayed texture updates.
export const impactFrame = 45;
export const arrivalFrame = 101;
export function contactBeat(frame: number) {
  if (frame < impactFrame) return 'reach';
  if (frame < arrivalFrame) return 'contact';
  if (frame < 145) return 'district';
  return 'return';
}

export function featherVisible(state: {
  moving: boolean; firstFrame: boolean; ready: boolean; expanded: boolean;
  talking: boolean; welcoming: boolean; surprise: boolean;
}) {
  return state.moving && state.firstFrame && state.ready && !state.expanded &&
    !state.talking && !state.welcoming && !state.surprise;
}
