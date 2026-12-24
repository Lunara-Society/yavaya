'use client';

import { lettersEs } from '@/i18n/letters/es';
import type { LetterKind } from '@/server/domains/roxi/letters/kinds';
import { Example } from './example';
import { Letter, type LetterProps } from './letter';

export const Paper = (props: LetterProps) => <Letter {...props} locale="es" words={lettersEs} />;
export const Small = ({ kind }: { kind: LetterKind }) => <Example kind={kind} locale="es" words={lettersEs} />;
