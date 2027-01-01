import type { CSSProperties } from 'react';
import { inkOn } from './draw';

/** The number of the route in its colour, as on the card behind the windscreen: it is what is looked for from the pavement. */
export const Plate = ({ route, colour, large = false }: { route: string; colour: string; large?: boolean }) => <b className={`bus-plate${large ? ' is-large' : ''}${route.length > 4 ? ' is-long' : ''}`} style={{ '--c': colour, '--i': inkOn(colour) } as CSSProperties}>{route}</b>;
