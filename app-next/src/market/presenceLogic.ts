import {flatten} from './geography.ts';
import {districtPath} from './pages.ts';
import type {ShopItem} from '../shop/paging.ts';

export const SEEN = 'nexus.presencia.1';
export const allowWelcome = (native:boolean,reduced:boolean,reader:boolean,quality:string|null,seen:string|null) =>
  native && !reduced && !reader && quality!=='direct' && seen===null;

const routes:Record<string,string>={mercado:'mercadito',trabajo:'work',animales:'animals',comunidad:'community'};
export function galleryPath(key:string,query:string){
  const feed=routes[key];
  if(!feed||typeof feed!=='string')return null;
  return '/api/mobile/v1/feed/'+feed+'?page=1'+(key==='mercado'&&query.trim()?'&q='+encodeURIComponent(query.trim().slice(0,80)):'');
}

export function validItem(item:unknown,key:string):item is ShopItem {
  if(!item||typeof item!=='object'||!routes[key])return false;
  const x=item as Partial<ShopItem>;
  if(typeof x.id!=='string'||!/^[-a-z0-9_]{1,100}$/i.test(x.id)||typeof x.title!=='string'||!x.title.trim()||
     typeof x.detail!=='string'||(x.place!=null&&typeof x.place!=='string'))return false;
  return x.path===districtPath(key)+(key==='trabajo'?'/posts/':'/')+x.id;
}
export function localFirst(items:ShopItem[],town?:string){
  if(!town)return items;
  const rank=(item:ShopItem)=>Number(!!item.place&&flatten(item.place)===flatten(town));
  return [...items].sort((a,b)=>rank(b)-rank(a));
}

// Offline suggestion only. Confirmation stays with the person choosing the destination.
const words:[RegExp,string][]=[
  [/\b(electricista|plomero|reparacion|albanil|mecanico|servicios?)\b/,'servicios'],
  [/\b(empleo|trabajo|vacantes?|trabajar)\b/,'trabajo'],
  [/\b(casas?|apartamentos?|alquiler|terrenos?|hogar)\b/,'hogar'],
  [/\b(viaje|taxi|envio|mandado|transporte|yavayago)\b/,'yavayago'],
  [/\b(adoptar|perro|mascotas?|gatos?|animales)\b/,'animales'],
  [/\b(cita|salud|doctor|medico|farmacia)\b/,'salud'],
  [/\b(iglesia|oracion|santuario)\b/,'santuario'],
  [/\b(comunidad|ayuda)\b/,'comunidad'],
  [/\b(moto|motos|comprar|mercadito|vendo|busco)\b/,'mercado']
];
export function suggest(input:string){
  const s=flatten(input).replace(/\s+/g,' ');
  if(/\b(no|nunca|tampoco|sin)\b/.test(s))return null;
  return words.find(([pattern])=>pattern.test(s))?.[1]??null;
}
