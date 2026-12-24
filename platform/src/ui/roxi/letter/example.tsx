'use client';

import { useMemo } from 'react';
import type { Locale } from '@/i18n/config';
import { labelOf, type LettersContent } from '@/i18n/letters/type';
import { FIELDS, shapeOf, type Given, type LetterKind } from '@/server/domains/roxi/letters/kinds';
import { writeLetter } from '@/server/domains/roxi/letters/write';
import { PAGE } from './paint';
import { usePaper } from './use-paper';

/** Nobody's names: they only show what the paper looks like once it is filled in. */
const NOBODY: Given = { me: 'Ana Pérez', other: 'Luis Rivas', child: 'Sofía Pérez', company: 'Panadería La Espiga', school: 'Escuela Rubén Darío', phone: '8888 0000', place: 'Estelí', currency: 'NIO', every: 'month', interest: 'none', time: '15:00' };
const DAYS: Record<string, string> = { date: '2027-01-15', first: '2027-01-31', last: '2027-01-31', until: '2027-01-29', valid: '2027-02-15', start: '2022-03-01', boughtOn: '2027-01-08', from: '2027-02-04', to: '2027-02-05' };
const ITEMS = { es: [{ what: 'Puerta de cedro', many: '2', each: '3500' }, { what: 'Instalación', many: '1', each: '900' }], en: [{ what: 'Cedar door', many: '2', each: '3500' }, { what: 'Fitting', many: '1', each: '900' }] };

/** The top of a paper, small, as it lies on the shelf. */
export function Example({ kind, locale, words }: { kind: LetterKind; locale: Locale; words: LettersContent }) {
  const sheet = useMemo(() => {
    const given = Object.fromEntries(FIELDS[kind].ask.filter((key) => key !== 'items').map((key) => [key, DAYS[key] && shapeOf(kind, key) === 'date' ? DAYS[key] : ((NOBODY as Record<string, string>)[key] ?? labelOf(words, kind, key).hint ?? '')]));
    return writeLetter(kind, { ...given, items: ITEMS[locale] ?? ITEMS.es }, locale, words).sheet;
  }, [kind, locale, words]);
  const { box } = usePaper(sheet, [], words.ui.page);
  return <span ref={box} className="lt-small" aria-hidden="true"><canvas width={PAGE.width / 8} height={PAGE.height / 8} /></span>;
}
