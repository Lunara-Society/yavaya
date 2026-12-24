'use client';

import { lettersEn } from '@/i18n/letters/en';
import type { LetterKind } from '@/server/domains/roxi/letters/kinds';
import { Example } from './example';
import { Letter, type LetterProps } from './letter';

export const Paper = (props: LetterProps) => <Letter {...props} locale="en" words={lettersEn} />;
export const Small = ({ kind }: { kind: LetterKind }) => <Example kind={kind} locale="en" words={lettersEn} />;
