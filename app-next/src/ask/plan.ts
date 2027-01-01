import type {Hit} from './askFacts.ts';
import {plain} from './listen.ts';
import {bikeParts, findProduct, requestOffers, roofMaterials, roomAction, toolAction, type SceneAction} from '../market/studioActions.ts';
import {STUDIO as W} from '../words/studio.ts';

export type Plan = {title:string; district:string; actions:SceneAction[]; remember:boolean};

export function repairOf(text:string) {
  const q=plain(text);
  if (/\b(no (?:necesito|quiero|busco|tengo)|ya (?:arregle|repare|no)|ofrezco|vendo|reparo|arreglo techos|hago reparaciones|como (?:reparar|arreglar))\b/.test(q)) return null;
  if (/\b(?:se (?:me |nos )?llueve (?:la |mi )?casa|techo (?:con goteras?|gotea|se llueve|roto)|(?:una |la )?gotera (?:del|en (?:el|mi)) techo|goteras? en (?:la|mi) casa)\b/.test(q) ||
      (/\btecho\b/.test(q) && /\b(repar\w*|arregl\w*|gotera\w*|filtraci\w*|gotea\w*|llueve|entra agua)\b/.test(q))) return 'roof';
  if (/\b(moto|motocicleta)\b/.test(q) && /\b(mecanic[oa]|taller|repar\w*|arregl\w*|no (?:arranca|enciende|prende)|se apaga)\b/.test(q)) return 'bike';
  return null;
}

// An ordered set of destinations, never a queue of side effects. The question
// stays on the native Back stack. A correction recomputes everything locally.
export function planFor(text:string,hits:Hit[]):Plan|null {
  const q=plain(text.trim());
  if (!q || q.length>160 || /\b(?:emergencia|socorro|ayuda urgente|peligro|herid\w*|accidente|sangr\w*|gas|violencia|abuso|suicid\w*|incendio|atrapad\w*|golpe\w*|dolor|duele|amenaz\w*|salud|embaraz\w*|violeta|rescate|nino|nina|menor|estafa)\b/.test(q)) return null;
  if (hits.some(hit=>['emergency','aid','rescue','company','vitals','sheet','care','trick'].includes(hit.id))) return null;
  if (/\b(?:ya no|no (?:estoy|quiero|necesito|busco|me avis\w*)|olvida\w*|cancel\w*)\b/.test(q)) return null;
  const top=hits[0]?.screen;
  if (top?.kind==='sell' || (top?.kind==='tool' && top.tool==='wanted')) return null;
  const remember=!/[@:+]|https?|\d(?:[ -]?\d){7,}|\b(?:cedula|telefono|direccion|celular de|whatsapp|contrasena|cuenta bancaria|tarjeta)\b/.test(q);
  const repair=repairOf(q);
  if (repair==='roof') return {title:W.home,district:'hogar',remember,actions:[
    requestOffers(text,W.roofAsk),roofMaterials(),roomAction('yavayago',W.transport)]};
  if (repair==='bike') return {title:W.repair,district:'movilidad',remember,actions:[
    requestOffers(text,W.bikeAsk),toolAction('movilidad','moto'),bikeParts()]};
  if (top?.kind==='hub' && top.district==='trabajo') {
    return {title:W.job,district:'trabajo',remember:false,actions:[
      roomAction('trabajo',W.work),toolAction('trabajo','cv'),toolAction('trabajo','interview'),toolAction('yavayago','trip')]};
  }
  if (top?.kind==='tool' && top.tool==='poster') return {title:W.lost,district:'animales',remember:false,actions:[
    toolAction('animales','poster'),roomAction('animales',W.posts),roomAction('comunidad',W.help)]};
  if (top?.kind==='shop' && top.query && /\b(?:motos?|motocicletas?)\b/.test(q) &&
      !/\b(?:repuestos?|piezas?|cascos?|aceite|llantas?|baterias?|frenos?|mecanico|vender|venta de repuestos)\b/.test(q)) {
    return {title:W.compare,district:'movilidad',remember,actions:[
      findProduct(top.query,W.findBike),requestOffers(top.query),{...toolAction('mercado','wanted'),screen:{
        kind:'tool',district:'mercado',tool:'wanted',with:top.query}},toolAction('movilidad','moto')]};
  }
  return null;
}

export const lifetime=7*24*60*60*1000;
export function planKey(member:string|undefined) {
  return member ? 'studio.plan.v1.'+Array.from(member,c=>c.codePointAt(0)!.toString(16).padStart(6,'0')).join('') : null;
}
export function readPlan(raw:string|null,now:number):{text:string;until:number}|null {
  if (!raw) return null;
  try {
    const {text,until}=JSON.parse(raw);
    if (typeof text==='string' && text.trim() && text.length<=160 && Number.isSafeInteger(until) && until>now && until<=now+lifetime)
      return {text,until};
  } catch {}
  return null;
}
