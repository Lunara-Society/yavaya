import {flatten} from './geography.ts';
import {districtPath} from './pages.ts';
import type {ShopItem} from '../shop/paging.ts';

export const SEEN = 'nexus.presencia.1';
export const allowWelcome = (native:boolean,reduced:boolean,reader:boolean,quality:string|null,seen:string|null) =>
  native && !reduced && !reader && quality!=='direct' && seen===null;

const routes:Record<string,string>={mercado:'mercadito',trabajo:'work',animales:'animals',comunidad:'community'};
export function galleryPath(key:string,query:string){
  const feed=routes[key];
  const encoded=query.trim().slice(0,80).replace(/[\uD800-\uDFFF]/gu,'');
  if(!feed||typeof feed!=='string')return null;
  return '/api/mobile/v1/feed/'+feed+'?page=1'+(key==='mercado'&&query.trim()?'&q='+encodeURIComponent(encoded):'');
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

import type {Place} from './geography.ts';

// The feed only supplies display names. Never guess which of two identically
// named towns to illuminate, and never treat this page as an inventory count.
export function mapPosts(all:Place[],items:ShopItem[]){
  const counts=new Map<string,Set<string>>();
  for(const item of items){
    if(!validItem(item,'mercado')||!item.place?.trim())continue;
    const name=flatten(item.place);
    if(!counts.has(name))counts.set(name,new Set());
    counts.get(name)!.add(item.id);
  }
  if(!counts.size)return [];
  const places=new Map<string,Place|null>();
  for(const place of all){
    const name=flatten(place[1]);
    if(counts.has(name))places.set(name,places.has(name)?null:place);
  }
  return Array.from(counts,([name,ids])=>({place:places.get(name),count:ids.size}))
    .flatMap(({place,count})=>place?[{place,count}]:[]).slice(0,10);
}
