import {flatten,region,townDistance,type Place} from './geography.ts';
import type {Clip} from './glass.ts';
import type {Watch} from './alma.ts';
import {interpret,readWatch,watchKey} from './alma.ts';
import type {ShopItem} from '../shop/paging.ts';

export const managuaCode='ca.ni.mn.managua';
export const granadaCode='ca.ni.gr.granada';
export type Exhibit={kind:'moto'|'granada'|'managua'}|{kind:'listing';id:string}|({kind:'saved'}&Watch);
export function cinemaRequest(clip:Pick<Clip,'action'|'district'|'id'>):Exhibit|null {
  const match=clip.action?.kind==='want'&&clip.action.page.match(/^\/mercadito\/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i);
  if(match)return {kind:'listing',id:match[1]!};
  if(clip.id||clip.action)return null;
  if(clip.district==='yavayago'||clip.district==='movilidad')return {kind:'moto'};
  return clip.district==='hogar'?{kind:'granada'}:null;
}
export function roomRequest(phrase:string):Exhibit|null {
  const q=flatten(phrase).replace(/[¿?¡!.,]/g,'').replace(/^roxi\s+/,'').replace(/\s+por favor$/,'').replace(/\s+/g,' ');
  if(/^(quiero ver|mostrame|muestrame|ver|abre|abri|busco|busca|ensename) (las? |unas? )?(casas? en |maqueta de )?(granada|managua)( en miniatura| en 3d| 360°?)?$/.test(q))
    return {kind:q.includes('managua')?'managua':'granada'};
  if(/^(quiero ver|mostrame|muestrame|ver|abre|abri|ensename) (la |una )?(moto|motocicleta) (en )?(3d|360|tres dimensiones)$/.test(q))return {kind:'moto'};
  return null;
}
export function listingCard(value:unknown,id:string):(ShopItem&{photos:string[]})|null {
  if(!value||typeof value!=='object')return null;
  const data=value as Record<string,unknown>;
  if(!/^[a-f0-9-]{36}$/i.test(id)||data.id!==id||typeof data.title!=='string'||!data.title.trim()||typeof data.price!=='string')return null;
  const photos=Array.isArray(data.photos)?data.photos.slice(0,12).filter((v):v is string=>typeof v==='string'):[];
  return {id,title:data.title,detail:data.price,place:typeof data.place==='string'?data.place:null,
    path:'/mercadito/'+id,photos,image:photos[0]??null,at:'',featured:data.featured===true};
}
// Consent is tied to this particular save. Replacing or deleting it revokes the old invitation.
export function invitation(account:string,raw:string|null) {
  if(!watchKey(account)||!raw)return null;
  const watch=readWatch(raw);
  return watch&&interpret(watch.query)&&watch.home===true?watch:null;
}
export function lightAt(date:Date){
  const h=date.getHours();
  const holiday=date.getMonth()===11&&date.getDate()>=20&&date.getDate()<=26;
  const tint=h<5||h>=23?'#698BD2':h<7?'#FFB786':h<11?'#FFDFB9':h<16?'#BADDEC':h<18?'#FF9E4C':h<19?'#C68D95':'#8C9CE5';
  return {tint,holiday};
}
// A station is a regional reference. Never infer rain beyond this radius.
const stations:[string,string,number,number][]=[
  ['NI','MNMG',12.15,-86.17],['NI','MNBL',12,-83.77],['NI','MNPC',14.05,-83.38],
  ['CR','MROC',10,-84.22],['PA','MPTO',9.05,-79.37],['GT','MGGT',14.57,-90.53],
  ['BZ','MZBZ',17.52,-88.3],['SV','MSLP',13.43,-89.05],['HN','MHTG',14.07,-87.22],
  ['HN','MHLM',15.45,-87.93],['HN','MHTE',15.78,-87.48],['MX','MMMX',19.42,-99.08],
  ['MX','MMMY',25.77,-100.08],['MX','MMUN',21.02,-86.85],['MX','MMGL',20.52,-103.32],
];
export function weatherStation(place?:Place){
  if(!place)return null;
  return stations.filter(s=>s[0]===region(place)).map(([,id,lat,lon])=>({
    id,km:Math.round(townDistance(place,['',id,lat*10000,lon*10000])),
  })).filter(s=>s.km<=50).sort((a,b)=>a.km-b.km)[0]??null;
}
export function observation(raw:string,code:string,now:number){
  const match=raw.trim().match(/^(\d{4})\/(\d\d)\/(\d\d) (\d\d):(\d\d)\s+(?:METAR |SPECI )?([A-Z]{4}) (\d\d)(\d\d)(\d\d)Z\s+([\s\S]+)/);
  if(!match||match[6]!==code||match[3]!==match[7]||match[4]!==match[8]||match[5]!==match[9])return null;
  const at=Date.UTC(+match[1]!,+match[2]!-1,+match[3]!,+match[4]!,+match[5]!);
  if(!Number.isFinite(at)||at>now+120000||now-at>90*60000)return null;
  const tokens=match[10]!.split(/\s+(?:RMK|TEMPO|BECMG|NOSIG)\b/)[0]!.split(/\s+/);
  if(tokens.includes('NIL'))return null;
  const storm=tokens.some(word=>/^[+-]?TS(?:RA|DZ|GR|SN){0,2}$/.test(word));
  return {at,storm,rain:tokens.some(word=>/^[+-]?(?:SH|TS|FZ)?(?:RA|DZ)(?:RA|SN|GR|DZ)?$/.test(word))};
}
export function floorHit(x:number,y:number,w:number,h:number){
  if(w<=0||h<=0||!Number.isFinite(y+x)||y<h*.79||y>h||x<0||x>w)return null;
  return {x,y,span:w*(.38+.38*(y/h-.79)/.21)};
}
