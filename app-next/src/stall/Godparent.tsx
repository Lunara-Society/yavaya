import type { ToolProps } from '../hub/registry';
import { Sell } from '../shop/Sell';

/** "Padrino del barrio": the sell form, for a neighbour who does not use the phone. */
export const Godparent = ({ onBack }: ToolProps) => <Sell fields={NOTHING} onClose={onBack} behalf />;
const NOTHING: Record<string, string> = {};
