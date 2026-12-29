import {order} from './rail.ts';
import {galleryPath,validItem} from './presenceLogic.ts';
import {readPage,type ShopItem} from '../shop/paging.ts';

export const describe:Record<string,string>={
  mercado:'Comprá y vendé cerca de vos.',
  salud:'Encontrá atención para vos y tu familia.',
  yavayago:'Elegí un viaje, un envío o un mandado.',
  santuario:'Un momento para la fe y la reflexión.',
  movilidad:'Explorá vehículos y opciones de movilidad.',
  servicios:'Encontrá a quien pueda resolverlo.',
  trabajo:'Explorá oportunidades de trabajo.',
  comunidad:'Pedí ayuda u ofrecé una mano.',
  animales:'Adopciones, rescates y mascotas perdidas.',
  violeta:'Un espacio de apoyo entre mujeres.',
  hogar:'Buscá un lugar para vivir.',
  aprender:'Descubrí nuevas formas de aprender.',
  negocios:'Conocé negocios de tu zona.',
  campo:'Encontrá productos y servicios del campo.',
  barrio:'Descubrí qué pasa en tu barrio.',
  diaspora:'Seguí en contacto con tu comunidad.',
};
export const position=(id:number)=>Math.max(0,order.indexOf(id));
export function adjacent(id:number,direction:1|-1){
  return order[(position(id)+direction+order.length)%order.length]!;
}
export function sweep(dx:number,dy:number){
  return Math.abs(dx)>=38 && Math.abs(dx)>Math.abs(dy)*1.4 ? (dx<0?1:-1) : 0;
}
export function portalSize(width:number,height:number){
  return Math.max(105,Math.floor(Math.min(314,width*.71,height*.342)));
}
export function feedUrl(key:string,query:string,page:number){
  if(!Number.isInteger(page)||page<1||page>50)return null;
  return galleryPath(key,query)?.replace('?page=1','?page='+page)??null;
}
export type Shelf={rows:ShopItem[];next:number|null;locked:boolean};
export function appendPage(before:ShopItem[],body:unknown,key:string,page:number):Shelf|null {
  if(!body||typeof body!=='object'||!('items' in body)||!Array.isArray(body.items))return null;
  const read=readPage(body);
  if(read.page!==page)return null;
  if(key==='comunidad'&&'signedOut' in body&&body.signedOut===true)return {rows:[],next:null,locked:true};
  const rows=page===1?[]:before.slice();
  const ids=new Set(rows.map(item=>item.id));
  for(const item of read.items){
    if(!validItem(item,key)||ids.has(item.id))continue;
    rows.push(item);ids.add(item.id);
  }
  return {rows,next:read.hasMore&&page<50?page+1:null,locked:false};
}
export function photoFor(source:unknown,server:string){
  if(typeof source!=='string')return null;
  return [server,'https://yavaya.lat'].some(base=>{
    const prefix=base.replace(/\/$/,'')+'/media/';
    return source.startsWith(prefix)&&/^[a-zA-Z0-9_-]{1,160}$/.test(source.slice(prefix.length));
  })?source:null;
}
export function toggleCompare(pair:ShopItem[],item:ShopItem){
  if(!validItem(item,'mercado'))return pair;
  if(pair.some(x=>x.id===item.id))return pair.filter(x=>x.id!==item.id);
  return pair.length===2?pair:[...pair,item];
}
export function corrections(body:unknown) {
  if (!body || typeof body !== 'object' || !('respelled' in body) || !Array.isArray(body.respelled)) return [];
  return body.respelled.slice(0,4).flatMap(item =>
    item && typeof item.from === 'string' && typeof item.to === 'string' && item.from.trim() && item.to.trim() &&
    item.from.length <= 80 && item.to.length <= 80 ? [{from:String(item.from),to:String(item.to)}] : []);
}

export function replaceCompared(pair:ShopItem[],rows:ShopItem[]){
  return pair.map(item=>rows.find(other=>other.id===item.id)??item);
}

