import type { SetKey } from '@/config/studio-3d';
import type { Build } from './types';
import { caja } from './caja';
import { botella, cafe, frasco } from './envases';
import { letras } from './letras';
import { mesa } from './mesa';
import { valla } from './valla';
import { vitrina } from './vitrina';

export const SETS: Record<SetKey, Build> = { valla, letras, mesa, vitrina, caja, cafe, frasco, botella };
