import type { MessageKey, Translator } from '@/i18n';
import { busEs } from '@/i18n/dictionaries/bus';
import type { BusWord, BusWords } from '@/ui/bus/tell';

const [OURS, ROXI] = ['bus.', 'bus.say.'];
/** Every word of the page, for the part of it that runs on the telephone. What Roxi says stays here. */
export const busWords = (t: Translator): BusWords => Object.fromEntries((Object.keys(busEs) as MessageKey[]).filter((key) => key.startsWith(OURS) && !key.startsWith(ROXI)).map((key) => [key.slice(OURS.length) as BusWord, t(key)])) as BusWords;
