/** Mirador's geometry is in viewer coordinates. The tracked right index is on screen left. */
export type StageBox = {width: number; height: number; y: number};
export function blocking(width: number, height: number) {
  const plate = Math.min(width * .61, height * 9 / 16 / 1.065);
  const h = plate * 16 / 9;
  const left = Math.min(width * .99 - plate, width * .689 - plate * .42);
  return {plate, height: h, left, top: (height - h) / 2};
}

// The 720 × 1280 take starts and ends in the same hold pose. Keep the
// underlying face, zipper, boots and raised palm live throughout the gesture.
// Include the hanging fingertips (y=762) as well as the extended arm.
export function reachWindow(width: number, height: number) {
  const top = height * 304 / 1280;
  return {top, width: width * 240 / 720, height: height * 496 / 1280};
}

// Fractional opacity on the Android texture darkens the presenter underneath.
// Switch only on matching poses, after the first decoded picture is available.
export function reachOpacity(frame: number, painted: boolean) {
  'worklet';
  return painted && frame >= 2 && frame < 136 ? 1 : 0;
}

// Dedicated rows for playback, seller details and a listing link. On short
// screens the details move to fullscreen before the button loses its hit area.
export function reelFooter(height:number, link:boolean) {
  const info = height >= (link ? 242 : 170);
  const controls = height >= (link ? 162 : 110);
  return {info, controls, height: (controls ? 44 : 0) + (info ? 42 : 0) + (link ? 48 : 0)};
}

export function glassBox(stage: StageBox, aspect: number, product: boolean, footer=76) {
  const body = blocking(stage.width,stage.height);
  const floor = stage.y + body.top + body.height * .94;
  const tip = stage.y + body.top + body.height * .321;
  const left = Math.round(stage.width * .022);
  const width = Math.floor(Math.min(stage.width * (product ? .475 : .49), body.left + body.plate * .18 - left));
  const height = Math.max(1, Math.min(stage.height - footer - 12, Math.round(width / Math.max(.55, Math.min(1.85,aspect)))));
  const top = Math.max(stage.y+5, Math.min(floor - height - footer, tip - height * (aspect > 1.2 ? .39 : .28)));
  return {left, top, width, height, floor, tip, body};
}

export function perchSize(width: number, y: number, ceiling: number) {
  // Keep the wings inside the stage throughout the full departure arc.
  return Math.max(0, Math.min(104, width * .245, (y - ceiling - 4) / 1.84));
}

export type Link = {kind: string; label: string; page: string; whatsapp: string | null; signIn: boolean};
export type Clip = {
  id: string | null;
  src: string | number;
  alternate?: string;
  poster: string | null;
  captions: string | null;
  aspect: number;
  title: string;
  byline: string;
  ai: boolean;
  page: string | null;
  district: string | null;
  action: Link | null;
};
function bag(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' ? value as Record<string,unknown> : {};
}
function label(value: unknown, limit = 200) {
  return typeof value === 'string' ? value.trim().slice(0,limit) : '';
}
// The feed supplies relative paths only. Never pass it an absolute or protocol-relative target.
export function localPath(v: unknown): string | null {
  if (typeof v !== 'string' || !/^\/[a-z0-9]/i.test(v) || /[\\\s\u0000-\u001f]/.test(v)) return null;
  const path = v.split(/[?#]/)[0];
  return /\.{2}|%2e|%2f|%5c/i.test(path) ? null : v;
}

export function readReel(payload: unknown, district: string | null, signed: boolean): Clip[] {
  const box = bag(payload);
  if (box.ok !== true || box.district !== district || !Array.isArray(box.items)) return [];
  const clips: Clip[] = [];
  for (const value of box.items.slice(0,19)) {
    const item = bag(value), media = bag(item.media);
    const film = item.kind === 'film';
    const id = label(item.id);
    const key = label(item.district) || null;
    if (district && key !== district) continue;
    if (!film && (item.kind !== 'video' || !/^[a-z0-9_-]+$/i.test(id) || typeof item.ai !== 'boolean')) continue;
    const folder = film ? '/video/' : '/mirador/media/' + id + '/';
    const src = localPath(film ? media.sd : media.high);
    if (!src?.startsWith(folder)) continue;
    const alternate = localPath(film ? media.hd : media.low);
    const action = bag(item.action), page = localPath(action.page), kind = label(action.kind);
    const name = label(bag(item.creator).name,75);
    const caption = label(item.caption);
    const raw = action.whatsapp;
    const whatsapp = signed && !action.signIn && typeof raw === 'string' &&
      /^https:\/\/wa\.me\/\d{7,15}\?text=[^\s#]+$/.test(raw) ? raw : null;
    const ratio = Number(item.width) / Number(item.height);
    clips.push({
      id: film ? null : id, src, alternate: alternate?.startsWith(folder) ? alternate : undefined,
      poster: localPath(media.poster), captions: localPath(film ? media.captions : item.captions),
      aspect: film ? 16/9 : Number.isFinite(ratio) && ratio > 0 ? ratio : 9/16,
      title: film ? label(item.title) : caption || name,
      byline: film ? '' : [caption && caption !== name ? name : '',label(item.place,85)].filter(Boolean).join(' · '),
      ai: !film && item.ai === true, district: key, page: film ? null : localPath(item.page),
      action: !film && page && label(action.label) && ['want','order','interest','service','help'].includes(kind) ?
        { kind, label: label(action.label,48), page, whatsapp, signIn: action.signIn === true } : null,
    });
  }
  return clips;
}

function clock(stamp: string) {
  return stamp.replace(',','.').split(':').reduce((a,n) => a*60+Number(n),0);
}
export function cues(source: string) {
  return source.slice(0,140000).replace(/\r/g,'').split(/\n\s*\n/).flatMap(block => {
    const match = block.match(/([0-9:.,]+)\s+-->\s+([0-9:.,]+)[^\n]*\n([\s\S]+)/);
    if (!match) return [];
    const from = clock(match[1]), to = clock(match[2]);
    const text = match[3].replace(/<[^>]+>/g,'').replace(/&amp;/g,'&').trim().slice(0,300);
    return text && from >= 0 && to > from ? [{from,to,text}] : [];
  });
}

/** Pin the trailing edge to the safe inset once it gets there. The leading edge stays on the index. */
export function aperture(inset:number, index:number, extent:number, progress:number) {
  'worklet';
  const width = Math.max(.8, Math.min(extent * progress, index - inset));
  return {left:Math.max(inset,index-width), width};
}
