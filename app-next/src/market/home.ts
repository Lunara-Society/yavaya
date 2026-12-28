import { showcases, marketId } from './showcase.ts';
import { districtPath } from './pages.ts';
import { screenForPath, type Screen } from '../roxi/driver.ts';
import { localPath, type Clip } from './glass.ts';
import { markListing, markVideo } from './bookmarks.ts';

// The first six and remaining ten are packed in separate equal-cell sprite sheets.
// District IDs and the swipe order are independent of both sheets.
export const firstSheet = ['mercado','salud','yavayago','aprender','servicios','trabajo'];
export const townSheet = ['santuario','movilidad','comunidad','animales','violeta','hogar','negocios','campo','barrio','diaspora'];
export function sculpture(id: number) {
  const name = showcases[id]?.key;
  const first = firstSheet.indexOf(name);
  const index = first >= 0 ? first : townSheet.indexOf(name);
  if (index < 0) return null;
  const columns = first >= 0 ? 3 : 4;
  return {columns, rows: columns - 1, col:index % columns, row:Math.floor(index / columns)};
}

export const quickActions = [
  ['mercado','Comprar o vender'], ['yavayago','Organizar un viaje'], ['trabajo','Buscar trabajo'],
  ['servicios','Buscar un servicio'], ['aprender','Aprender inglés'], ['salud','Cuidar mi salud'],
] as const;

export function districtScreen(id:number): Screen | null {
  const key = showcases[id]?.key;
  const path = key && districtPath(key);
  return path ? screenForPath(path) : null;
}

export function quickScreen(key:typeof quickActions[number][0]) {
  if(key==='aprender') return screenForPath('/app/aprender/english');
  return districtScreen(showcases.findIndex(s=>s.key===key));
}

// Only the verified listing route can produce a pin. A creator page or
// the reel/video ID does not identify a marketplace listing.
export function clipMark(clip:Clip) {
  if (!clip.id) return null;
  for (const path of [clip.action?.page,clip.page]) {
    if (!path || !localPath(path)) continue;
    const screen = screenForPath(path);
    if (screen?.kind === 'listing') return markListing(screen.id, clip.title || clip.byline);
  }
  return clip.page==='/mirador/v/'+clip.id ? markVideo(clip.id, clip.title || clip.byline || 'Mirador') : null;
}

export function homeFormat(width:number, height:number, fontScale:number, direct:boolean) {
  const compact = width<350 || height<660 || fontScale>1.2;
  return {
    compact,
    // Large text and very shallow windows always have a vertically scrollable route.
    list: direct || height<510 || fontScale>1.55,
    columns: width<350 || fontScale>1.18 ? 2 : 3,
  };
}
export function reelKey(account:string, id:number | null, general:boolean, place?:string) {
  return JSON.stringify([account,general ? null : id ?? marketId,place ?? '']);
}

export const arrivalTimes = [0,80,240,360] as const;
export function headerPath(x:number,y:number,width:number,inset:number) {
  const start = Math.max(24,Math.min(width-24,x));
  const end = inset+55;
  return { x:[start,start,(start+width)/3,width/2], y:[y,y,Math.max(end,end+(y-end)*.24),end] };
}
