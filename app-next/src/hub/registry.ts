import type { ComponentType } from 'react';
import { driver } from '../roxi/driver';
import type { IconName } from './icons';

/**
 * Every district's room: what is on its table and in what order. A tool's screen is loaded the first
 * time it is opened, so twenty tools cost nothing to somebody who opens one.
 */
export type ToolProps = {
  district: string;
  /** What it was opened with: an id, a code. */
  with?: string;
  onBack: () => void;
  open: (tool: string, start?: string) => void;
};

type Tool = {
  icon: IconName;
  /** Its own screen, or something the app already had. */
  screen?: () => ComponentType<ToolProps>;
  go?: () => void;
};

export const TOOLS: Record<string, Tool> = {
  ask: { icon: 'search', screen: () => require('../ask/Ask').Ask },
  shop: { icon: 'tag', go: () => driver.show({ kind: 'shop', query: '' }) },
  sell: { icon: 'camera', go: () => driver.show({ kind: 'sell', fields: {} }) },
  mine: { icon: 'pen', go: () => driver.show({ kind: 'mine' }) },
  fiado: { icon: 'book', go: () => driver.show({ kind: 'fiado' }) },
  company: { icon: 'company', screen: () => require('../salud/Company').Company },
  sunrise: { icon: 'sun', screen: () => require('../sunrise/Sunrise').Sunrise },
  vitals: { icon: 'beat', screen: () => require('../vitals/Vitals').Vitals },
  sheet: { icon: 'body', screen: () => require('../salud/Sheet').Sheet },
  speak: { icon: 'voice', screen: () => require('../salud/Speak').Speak },
  read: { icon: 'read', screen: () => require('../read/Read').Read },
  care: { icon: 'pill', screen: () => require('../salud/Care').Care },
  calm: { icon: 'water', screen: () => require('../salud/Calm').Calm },
  emergency: { icon: 'phone', screen: () => require('../salud/Emergency').Emergency },
  aid: { icon: 'aid', screen: () => require('../salud/Aid').Aid },
  board: { icon: 'page', screen: () => require('../board/Board').Board },
  post: { icon: 'page', screen: () => require('../board/Post').Post },
  publishPost: { icon: 'plus', screen: () => require('../board/PublishPost').PublishPost },
  safety: { icon: 'shield', screen: () => require('./Safety').Safety },
  stall: { icon: 'stall', screen: () => require('../stall/Stall').Stall },
  deal: { icon: 'code', screen: () => require('../stall/Deal').Deal },
  trade: { icon: 'tag', screen: () => require('../trade/Trade').Trade },
  wanted: { icon: 'search', screen: () => require('../stall/Wanted').Wanted },
  hour: { icon: 'clock', screen: () => require('../stall/Hour').Hour },
  bring: { icon: 'company', screen: () => require('../shop/Bring').Bring },
  godparent: { icon: 'heart', screen: () => require('../stall/Godparent').Godparent },
  alerts: { icon: 'bell', screen: () => require('../alerts/Alerts').Alerts },
  lights: { icon: 'town', screen: () => require('../atlas/Lights').Lights },
  trick: { icon: 'gauge', screen: () => require('../trick/Trick').Trick },
  cuts: { icon: 'bolt', screen: () => require('../atlas/Cuts').CutsScreen },
  bridge: { icon: 'bridge', screen: () => require('../atlas/Bridge').Bridge },
  gift: { icon: 'gift', screen: () => require('../atlas/Gift').GiftScreen },
  furniture: { icon: 'square', screen: () => require('../furniture/Furniture').Furniture },
  works: { icon: 'bricks', screen: () => require('../work/Works').Works },
  measures: { icon: 'scale', screen: () => require('../work/Measures').Measures },
  moon: { icon: 'moon', screen: () => require('../work/Moon').Moon },
  harvest: { icon: 'sprout', screen: () => require('../work/Harvest').Harvest },
  price: { icon: 'tag', screen: () => require('../work/Price').Price },
  quote: { icon: 'page', screen: () => require('../work/QuoteTool').QuoteTool },
  power: { icon: 'bolt', screen: () => require('../home/Power').Power },
  inside: { icon: 'tap', screen: () => require('../inside/Inside').Inside },
  cv: { icon: 'pen', screen: () => require('../work/Cv').Cv },
  moto: { icon: 'moto', screen: () => require('../moto/Moto').Moto },
  trip: { icon: 'route', screen: () => require('../work/Trip').Trip },
  interview: { icon: 'company', screen: () => require('../work/Interview').Interview },
  letters: { icon: 'letters', screen: () => require('../letters/Letters').Letters },
  english: { icon: 'mic', screen: () => require('../learn/SayIt').SayIt },
  cards: { icon: 'cards', screen: () => require('../learn/Cards').Cards },
  pet: { icon: 'medal', screen: () => require('../animals/Pet').Pet },
  poster: { icon: 'poster', screen: () => require('../animals/Poster').Poster },
  candle: { icon: 'candle', screen: () => require('../quiet/Candle').Candle },
  rescue: { icon: 'phone', screen: () => require('../quiet/Rescue').Rescue },
  present: { icon: 'film', screen: () => require('../present/Present').Present },
  film: { icon: 'video', screen: () => require('../film/Film').Film },
  street: { icon: 'town', screen: () => require('../street/Street').Street },
};

export { ROOMS, type Room, type Stage } from './rooms';
