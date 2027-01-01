import {repairOf} from '../ask/plan.ts';
import {interpret} from '../market/alma.ts';
import {around, flatten, type Place} from '../market/geography.ts';
import {STUDIO as W} from '../words/studio.ts';

// Match only a written town, never the device's location. The local place
// index is loaded by callers on a draft or an empty result, not on startup.
export function mentionedTown(input:string, places:Place[]) {
  const match=/\ben\s+([\p{L} '\-]+?)(?=\s+(?:hoy|manana|esta|este|el|antes|para|a las|que|con|por|como|de menos|hasta|maximo|no mas|sin|y)\b|[.,;:?!]|$)/u.exec(flatten(input));
  if (!match) return null;
  const name=match[1]!.trim();
  const found=places.filter(p=>flatten(p[1])===name);
  if (!found.length) return null;
  return {name:found[0]![1], exact:found.length===1 ? found[0]! : null};
}

export function nearbySearches(query:string,places:Place[]) {
  const intent=interpret(query);
  if (!intent?.city || !intent.term || /[^\p{L}\p{M}\d .,$'¿?!¡-]/u.test(query)) return [];
  const pin=mentionedTown(query,places)?.exact;
  if (!pin || flatten(pin[1])!==intent.city) return [];
  const where=flatten(query).indexOf(' en '+intent.city);
  if (where<0 || query!==query.normalize('NFC')) return [];
  const start=where+4;
  const results=around(places,pin).map(({p})=>({
    name:p[1], query:query.slice(0,start)+p[1]+query.slice(start+intent.city.length),
  })).filter(item=>item.query.length<=80 && places.filter(p=>flatten(p[1])===flatten(item.name)).length===1);
  return results.slice(0,3);
}

export function requestSeed(input:string,places:Place[]) {
  const original=input.trim().slice(0,160);
  const repair=repairOf(original);
  const intent=interpret(original);
  const place=mentionedTown(original,places);
  const bike=/^(?:motos?|motocicletas?)$/.test(intent?.term??'');
  const mechanic=repair==='bike' || original===W.mechanic;
  const service=repair==='roof' || original===W.roof || mechanic;
  if (original===W.service) return {title:'',details:'',category:'services',place:'',budget:'',currency:null};
  const title=mechanic ? W.mechanic : service ? W.roof : bike ? 'Moto' : original.slice(0,84);
  const category=service?'services':bike?'vehicles':/^zapatos$/i.test(original)?'fashion':'';
  // Strict limits ("menos de") remain in the text. A published maximum
  // at the boundary would permit a price the person explicitly ruled out.
  const budget=intent?.limit && !intent.strict && intent.limit<1_000_000_000 ? String(intent.limit) : '';
  return {title,details:original===title || (!service && !bike && original.length<=84) ? '' : original,
    category,place:place?.name??'',budget,currency:intent?.currency??null};
}
