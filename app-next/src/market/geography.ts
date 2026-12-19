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
