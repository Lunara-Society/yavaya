/**
 * How much a board carries and how much it sinks. Nobody knows which wood it will be, so it is reckoned with the weakest of those
 * used here, cedar (Cedrela), wet and full of knots, and from it only what 95 of 100 boards exceed. Numbers and method: Wood Handbook,
 * US Forest Service, chapters 5 and 7 (docs/hogar/FURNITURE.md). It is about the wood; the joints have to be made well besides.
 */
import { WOOD } from './lumber.ts';
import { crossesAt, deepOf, legsAt, type Kind, type Measures } from './build.ts';

const G = 9.81;
/** Cedar, green: what breaks it and how stiff it is on average (table 5-5a), and how much that varies (table 5-6). */
const CEDAR = { rupture: 51.7e6, stiff: 9.0e9, ruptureVaries: 0.16, stiffVaries: 0.22 };
/** 95 of 100 are above the average less this many times what it varies. */
const NEARLY_ALL = 1.645;
/** What is left of its strength with the knots that a poor grade allows (No. 3), and what is taken off for the years and to be safe. */
const KNOTS = 0.26;
const YEARS_AND_SAFETY = 2.1;
const ALLOWED = (CEDAR.rupture * (1 - NEARLY_ALL * CEDAR.ruptureVaries) * KNOTS) / YEARS_AND_SAFETY;
const STIFF = CEDAR.stiff * (1 - NEARLY_ALL * CEDAR.stiffVaries);
/** After some years with weight on it, wood has sunk about as much again. */
const CREEP = 2;
/** More than this, one part in so many of its length, and the eye sees it. Ours. */
const SEEN = 200;
const MM = 1000;

type Section = { wide: number; tall: number; many?: number };
/** Metres it sinks in the middle after some years, with `kilos` spread over it. */
const sunk = ({ wide, tall, many = 1 }: Section, span: number, kilos: number): number => (5 * kilos * G * span ** 3 * CREEP) / (384 * STIFF * ((many * wide * tall ** 3) / 12));
/** Kilos, spread over it, that it carries without breaking and without its sinking being seen. */
function carries(section: Section, span: number): number {
  const { wide, tall, many = 1 } = section;
  const breaking = (8 * ALLOWED * ((many * wide * tall ** 2) / 6)) / (span * G);
  return Math.min(breaking, (span / SEEN) / sunk(section, span, 1));
}

const FLAT: Section = { wide: WOOD.board.wide, tall: WOOD.board.thick };
const BEAMS: Section = { wide: WOOD.post.thick, tall: WOOD.post.wide, many: 2 };
const CM = 100;

/** What one shelf carries, what it sinks with the weight that it is given, and whether a wall in the middle would do. */
export type Shelf = { holds: number; sinks: number; fine: boolean };
export function shelfWith({ long, middle }: Measures, kilos: number): Shelf {
  const inside = long / CM - 2 * WOOD.board.thick;
  const [span, spans] = middle ? [(inside - WOOD.board.thick) / 2, 2] : [inside, 1];
  const holds = Math.floor(carries(FLAT, span) * spans);
  return { holds, sinks: sunk(FLAT, span, kilos / spans) * MM, fine: kilos <= holds };
}

/** People sit every so many centimetres, and each may be heavy. */
export const PERSON = { room: 60, kilos: 100 };
export const seatsOf = (long: number): number => Math.max(1, Math.floor(long / PERSON.room));
/** The longest stretch between two legs that carries everybody who fits on it, or whatever a table is loaded with. */
export function beamsHold(long: number, middle: boolean): number {
  const legs = legsAt(long / CM, middle);
  const span = legs[1]! - legs[0]!;
  return Math.floor(carries(BEAMS, span) * (legs.length - 1));
}
/** What all the cross-pieces under a top carry together. */
export function crossesHold({ long, boards, middle }: Measures): number {
  const inside = deepOf('table', boards) - 4 * WOOD.post.thick;
  return Math.floor(carries({ wide: WOOD.batten.thick, tall: WOOD.batten.wide, many: crossesAt(legsAt(long / CM, middle)).length }, inside));
}
/** Whether it needs legs in the middle too. */
export const needsMiddle = (kind: Kind, long: number): boolean => kind !== 'shelf' && beamsHold(long, false) < seatsOf(long) * PERSON.kilos;

/** A cubic metre of dry wood of these; between cedar and pine. */
const KILOS_IN_CUBIC = 500;
export const weightOf = (pieces: ReadonlyArray<{ stock: { thick: number; wide: number }; long: number }>): number => pieces.reduce((sum, { stock, long }) => sum + stock.thick * stock.wide * long, 0) * KILOS_IN_CUBIC;
/** How hard its top has to be pulled for it to come over, empty: a shelf is tall and thin, so very little. */
export const pullOf = (kilos: number, high: number): number => (kilos * (deepOf('shelf', 1) / 2)) / (high / CM);
