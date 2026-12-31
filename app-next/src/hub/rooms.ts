import { hasMedical, isHere } from './medical.ts';

/** What is in every district's room and in what order: plain facts, without any screen (those are in registry.ts). */
export type Stage = 'body' | 'model' | 'empty';

export type Room = {
  /** The website's page for this district. */
  path: string;
  tools: readonly string[];
  stage: Stage;
  /** The shared board, or the feed, whose newest posts the room shows. */
  posts?: { from: 'board' | 'feed'; key: string };
};

const ALL: Record<string, Room> = {
  mercado: { path: '/mercadito', stage: 'model', tools: ['sell', 'trade', 'stall', 'film', 'present', 'street', 'shop', 'deal', 'wanted', 'fiado', 'bring', 'godparent', 'hour', 'mine', 'alerts'], posts: { from: 'feed', key: 'mercadito' } },
  salud: { path: '/salud', stage: 'body', tools: ['company', 'sunrise', 'vitals', 'aid', 'sheet', 'care', 'read', 'speak', 'calm', 'emergency'], posts: { from: 'board', key: 'salud' } },
  barrio: { path: '/barrio', stage: 'model', tools: ['cuts', 'power', 'trick', 'lights', 'aid', 'emergency'], posts: { from: 'board', key: 'barrio' } },
  comunidad: { path: '/community', stage: 'model', tools: ['trick', 'lights', 'hour', 'godparent'], posts: { from: 'feed', key: 'community' } },
  hogar: { path: '/hogar', stage: 'model', tools: ['inside', 'furniture', 'power', 'works'], posts: { from: 'board', key: 'hogar' } },
  campo: { path: '/campo', stage: 'model', tools: ['moon', 'measures', 'harvest', 'aid', 'film'], posts: { from: 'board', key: 'campo' } },
  negocios: { path: '/negocios', stage: 'model', tools: ['trade', 'price', 'bring', 'film', 'fiado', 'stall', 'power', 'trick'], posts: { from: 'board', key: 'negocios' } },
  servicios: { path: '/services', stage: 'model', tools: ['quote', 'trade', 'film', 'price'] },
  trabajo: { path: '/work', stage: 'model', tools: ['cv', 'interview', 'english', 'trick'], posts: { from: 'feed', key: 'work' } },
  // Keep the address and the member's stored lesson progress while the district is empty.
  aprender: { path: '/aprender', stage: 'empty', tools: [] },
  diaspora: { path: '/diaspora', stage: 'model', tools: ['bridge', 'sunrise', 'gift', 'company', 'read', 'trick'], posts: { from: 'board', key: 'diaspora' } },
  movilidad: { path: '/movilidad', stage: 'model', tools: ['moto', 'trip', 'aid'], posts: { from: 'board', key: 'movilidad' } },
  animales: { path: '/animals', stage: 'model', tools: ['pet', 'poster'], posts: { from: 'feed', key: 'animals' } },
  santuario: { path: '/sanctuary', stage: 'model', tools: ['candle', 'calm'] },
  violeta: { path: '/violeta', stage: 'model', tools: ['rescue', 'emergency', 'calm'] },
  yavayago: { path: '/yavayago', stage: 'model', tools: ['moto', 'trip'] },
};

/** With what this app has. The body belongs to a medical tool: without it, Salud has its own piece on the table, as every room. */
export const ROOMS: Record<string, Room> = Object.fromEntries(Object.entries(ALL).map(([district, room]) => [district, { ...room, stage: !hasMedical && room.stage === 'body' ? 'model' : room.stage, tools: room.tools.filter(isHere) }]));

/** Where a tool lives: in the room somebody is in, when it has it; if not, in the first that does. */
export const homeOf = (tool: string, near?: string): string => (near && ROOMS[near]?.tools.includes(tool) ? near : Object.keys(ROOMS).find((key) => ROOMS[key]!.tools.includes(tool)) ?? 'mercado');
