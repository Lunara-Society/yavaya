export type Place = [code:string,name:string,latitude:number,longitude:number];
export const region = (p:Place)=>p[0].split('.')[1].toUpperCase();
export const area = (p:Place)=>p[0].split('.').slice(1,3).reverse().join(' · ').toUpperCase();
export const flatten = (s:string)=>s.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();

export function locate([,,lat,lon]:Place) {return {x:(lon/10000+120)/46,y:(35-lat/10000)/29};}
export function searchPlaces(all:Place[],query:string,country:string) {
  const q=flatten(query);
  const exact:Place[]=[],prefix:Place[]=[],rest:Place[]=[];
  for(const p of all){
    if(country && region(p)!==country)continue;
    const name=flatten(p[1]);
    if(name===q)exact.push(p);
    else if(name.startsWith(q))prefix.push(p);
    else if(name.includes(q)&&rest.length<16)rest.push(p);
    if(!q&&prefix.length===16)break;
  }
  return exact.concat(prefix,rest).slice(0,16);
}
export function camera(place:Place,zoom:number) {
  const {x,y}=locate(place);
  const origin=(n:number)=>Math.min(0,Math.max(1-zoom,.5-zoom*n));
  return {left:origin(x),top:origin(y),zoom};
}
export function nearest(all:Place[],x:number,y:number,zoom:number) {
  let radius=(.06/zoom)**2;
  let result:Place|undefined;
  for(const p of all){
    const point=locate(p),d=(point.x-x)**2+((point.y-y)*.64)**2;
    if(d<radius){result=p;radius=d;}
  }
  return result;
}
export function daylight(hour:number):'night'|'morning'|'afternoon'{return hour<5||hour>=19?'night':hour<12?'morning':'afternoon';}
export function reelPath(district:string|null,place?:string){
  const p=[district&&'district='+encodeURIComponent(district),place&&'place='+encodeURIComponent(place)].filter(Boolean);
  return '/api/mirador/screen'+(p.length?'?'+p.join('&'):'');
}

/** Great-circle distance between two public town centers, never the handset. */
export function townDistance(origin:Place,p:Place){
  const rad=Math.PI/1800000;
  const lat=(p[2]-origin[2])*rad,lon=(p[3]-origin[3])*rad;
  const a=Math.sin(lat/2)**2+Math.cos(origin[2]*rad)*Math.cos(p[2]*rad)*Math.sin(lon/2)**2;
  return 12742*Math.asin(Math.sqrt(Math.min(1,a)));
}
export function around(all:Place[],pin:Place){
  const seen=new Set<string>([flatten(pin[1])]);
  const rows=all.filter(p=>p[0]!==pin[0]&&region(p)===region(pin)&&
    Math.abs(p[2]-pin[2])<=9000&&Math.abs(p[3]-pin[3])<=11000)
    .map(p=>({p,distance:townDistance(pin,p)})).sort((a,b)=>a.distance-b.distance);
  return rows.filter(({p,distance})=>{
    const name=flatten(p[1]);
    if(distance>95||distance<.25||seen.has(name))return false;
    seen.add(name);return true;
  }).slice(0,5);
}
export function locationUpdate(original:string|undefined,saved:boolean,code:string,remember:boolean){
  return original===code&&saved===remember?'unchanged':remember?'save':'session';
}
