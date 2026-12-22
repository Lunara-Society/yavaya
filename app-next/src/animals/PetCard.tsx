import type { RefObject } from 'react';
import Svg, { Defs, Line, LinearGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { PET as W } from '../words/pets';
import { FlatMedal } from './Medal';
import { ageOf, dateOf, planOf } from './petFacts';
import type { Animal } from './pets';

/** The card as it is sent: its medal, what it has been given and what comes next. */
export const CARD = { width: 1080, height: 1350 };
const ROWS = 5;
const ROW = 62;
const upper = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

export function PetCard({ animal, today, width, drawing }: { animal: Animal; today: string; width: number; drawing: RefObject<Svg | null> }) {
  const now = dateOf(today);
  const age = ageOf(animal.born, today);
  const name = (what: Animal['given'][number]['what']) => W.shots[animal.species][what];
  const had = [...animal.given].sort((a, b) => b.on.localeCompare(a.on)).slice(0, ROWS).map(({ what, on }) => ({ what: name(what), day: W.day(dateOf(on), now) }));
  const next = planOf(animal, today).map((step) => ({ what: name(step.what), day: step.from <= today ? W.dueNow : upper(W.day(dateOf(step.from), now)) }));
  const list = (head: string, rows: { what: string; day: string }[], y: number) => [
    <SvgText key={head} x={90} y={y} fontFamily="serif" fontSize={40} fill="#DDBB79">{head}</SvgText>,
    ...rows.flatMap(({ what, day }, i) => [
      <SvgText key={`${head}${i}a`} x={90} y={y + ROW * (i + 1)} fontFamily="sans-serif" fontSize={34} fill="#E9EDF5">{what}</SvgText>,
      <SvgText key={`${head}${i}b`} x={990} y={y + ROW * (i + 1)} fontFamily="sans-serif" fontSize={34} fill="#C9CEDA" textAnchor="end">{day}</SvgText>,
    ]),
  ];
  return (
    <Svg ref={drawing} width={width} height={(width * CARD.height) / CARD.width} viewBox={`0 0 ${CARD.width} ${CARD.height}`}>
      <Defs>
        <LinearGradient id="pet-night" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#1D222D" /><Stop offset="0.4" stopColor="#10141D" /><Stop offset="1" stopColor="#07090E" /></LinearGradient>
      </Defs>
      <Rect width={CARD.width} height={CARD.height} fill="url(#pet-night)" />
      <Rect x={34} y={34} width={CARD.width - 68} height={CARD.height - 68} rx={36} fill="none" stroke="#DDBB79" strokeOpacity={0.55} strokeWidth={2} />
      <FlatMedal name={animal.name} face={animal.face} size={430} x={325} y={78} />
      <SvgText x={540} y={574} fontFamily="serif" fontSize={64} fill="#F5E4C1" textAnchor="middle">{animal.name}</SvgText>
      <SvgText x={540} y={626} fontFamily="sans-serif" fontSize={34} fill="#C9CEDA" textAnchor="middle">{`${W.kinds[animal.species]}, ${W.ageWords(age.n, age.unit)}`}</SvgText>
      {list(W.cardNext, next, 716)}
      <Line x1={90} y1={934} x2={990} y2={934} stroke="#DDBB79" strokeOpacity={0.35} strokeWidth={2} />
      {had.length ? list(W.cardHad, had.slice(0, 4), 996) : null}
      <SvgText x={540} y={1286} fontFamily="sans-serif" fontSize={25} fill="#9AA1B0" textAnchor="middle">{W.cardFoot}</SvgText>
    </Svg>
  );
}
