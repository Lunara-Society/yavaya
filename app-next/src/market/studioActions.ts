import { ROOMS } from '../hub/rooms.ts';
import { screenForPath, type Screen } from '../roxi/driver.ts';
import { TOOLS } from '../words/hubs.ts';
import { STUDIO as W } from '../words/studio.ts';
import { showcases } from './showcase.ts';

export type SceneAction = { label: string; icon: string; screen: Screen };
export type WallCue = { seconds:number; subject:Subject; paused?:boolean; audible?:boolean };
export type Subject = 'moto' | 'zapatos' | 'mercado' | 'district';

// These cut points belong to the 29-second local Mercadito v2 master only.
// A different edit, a poster or a transition always leads to neutral actions.
export function subjectAt(key: string, seconds = 0, duration = 0): Subject {
  if (key === 'movilidad') return 'moto';
  if (key !== 'mercado') return 'district';
  if (Math.abs(duration - 29) < .25) {
    if (seconds >= 3.93 && seconds < 7.1) return 'zapatos';
    if (seconds >= 7.77 && seconds < 24.94) return 'moto';
  }
  return 'mercado';
}

// Read once at the tap. The lower-frequency lighting events can be several
// frames behind a visible cut, especially on a busy device.
export function wallCue(key:string,player:{readonly currentTime:number;readonly duration:number}|null):WallCue {
  const at=player?.currentTime ?? 0;
  const duration=player?.duration ?? 0;
  const seconds=Number.isFinite(at) && at>0 && at<duration ? at : 0;
  return {seconds,subject:subjectAt(key,seconds,duration)};
}

export function pathAction(path: string, label: string, icon: string): SceneAction {
  const screen = screenForPath(path);
  if (!screen) throw Error('Unknown studio destination: ' + path);
  return {label, icon, screen};
}
export function toolAction(district: string, tool: string, label = TOOLS[tool]!.title): SceneAction {
  return pathAction('/app/' + district + '/' + tool, label, tool);
}
export function findProduct(query: string, label: string): SceneAction {
  return {label, icon:'shop', screen:{kind:'shop', query:query.slice(0,80)}};
}
export function requestOffers(query: string, label:string = W.offers): SceneAction {
  return {label, icon:'trade', screen:{kind:'tool', district:'mercado', tool:'trade', with:'new:' + query.trim().slice(0,160)}};
}
export function roomAction(key: string, label: string): SceneAction {
  return pathAction(ROOMS[key]!.path, label, key);
}

const tools: Record<string, string[]> = {
  salud: ['company', 'care', 'read', 'emergency'],
  yavayago: ['trip','moto'],
  servicios: ['quote','price'],
  trabajo: ['cv','interview','english'],
  comunidad: ['godparent','hour','trick'],
  animales: ['poster','pet'],
  violeta: ['rescue','calm','emergency'],
  hogar: ['works','furniture','power'],
  campo: ['harvest','measures','moon'],
  barrio: ['cuts','lights','trick'],
  diaspora: ['bridge','gift','sunrise'],
  santuario: ['candle','calm'],
  negocios: ['price','stall'],
};

export const motoHelp = () => requestOffers(W.mechanic, W.workshop);
export const bikeParts = () => findProduct('repuestos para moto', W.parts);
export const roofMaterials = () => findProduct('zinc', W.materials);

export function studioActions(key: string, subject: Subject): SceneAction[] {
  const room = Object.hasOwn(ROOMS,key) ? ROOMS[key] : undefined;
  if (!room || room.stage === 'empty') return [];
  const actions = (tools[key] ?? []).filter(tool => room.tools.includes(tool)).map(tool => toolAction(key,tool));
  if (key === 'movilidad' || (key === 'mercado' && subject === 'moto')) {
    return [findProduct('moto', W.findBike), bikeParts(), motoHelp(), toolAction('movilidad','moto'),
      {label:W.sellBike,icon:'sell',screen:{kind:'sell',fields:{title:'Moto'}}}];
  }
  if (key === 'mercado' && subject === 'zapatos') {
    return [findProduct('zapatos',W.shoeSearch), requestOffers('Zapatos'),
      {label:W.shoeSale,icon:'sell',screen:{kind:'sell',fields:{title:'Zapatos'}}}];
  }
  if (key === 'mercado') return [toolAction(key,'ask',W.find), requestOffers(''),
    toolAction(key,'sell'), toolAction(key,'wanted')];
  if (key === 'hogar') actions.unshift(requestOffers(W.roof, W.roofAsk));
  if (key === 'servicios') actions.unshift(requestOffers(W.service,W.service),pathAction('/cotizaciones', W.estimates,'quote'));
  if (key === 'negocios') actions.unshift(pathAction('/mi-negocio/resultados',W.results,'trade'),
    pathAction('/cotizaciones',W.estimates,'quote'));
  if (key === 'campo') actions.push(requestOffers(''));
  return actions;
}

export function districtName(screen: Screen) {
  const key = 'district' in screen ? screen.district : 'mercado';
  return showcases.find(entry=>entry.key===key)?.title ?? W.market;
}

// The first shortcut and the expanded list use exactly the same reviewed destination.
// Keep the sensitive room discreet on the wall. Only its own panel names its tools.
export function studioShortcut(key:string, subject:Subject) {
  const actions=studioActions(key,subject);
  if (!actions.length) return null;
  const primary=key==='violeta' ? actions.find(a=>a.icon==='calm') : actions[0];
  if (!primary) return null;
  const short:Record<string,string>=W.shortcuts;
  return {...primary,label:short[key] ?? primary.label};
}
