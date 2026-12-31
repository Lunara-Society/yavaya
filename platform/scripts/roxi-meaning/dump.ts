import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { MORE_ASKS } from '@/server/domains/roxi/school/more-asks';
import { OURS } from '@/server/domains/roxi/school/ours';
import * as words from '@/server/domains/roxi/writing/care-words';
import { INTENTS, PHRASES } from '@/server/domains/roxi/writing/intents';
import { OF_A_BODY, OF_A_BODY_LAST, OF_SOMETHING_ELSE, OF_SOMETHING_ELSE_LAST } from '../../tests/fixtures/roxi-care-asked';
import { ASKED, ASKED_FOR_REAL, ASKED_LAST, ASKED_LATER } from '../../tests/fixtures/roxi-everyday';
import { ASKED_OF_LESSONS, ASKED_OF_LESSONS_LAST, OF_NO_LESSON, TAUGHT } from '../../tests/fixtures/roxi-lessons-asked';

/** What the table learns from that is ours, and what it must never see: the questions of the exams. */
const folder = process.argv[2];
if (!folder) throw new Error('usage: dump.ts <folder>');
mkdirSync(folder, { recursive: true });
/** What is said of a life in danger, or by somebody sad, says nothing for or against an illness. */
const CARE = ['health', 'emergency', 'violence', 'self_harm', 'company'];
writeFileSync(path.join(folder, 'ours.json'), JSON.stringify({
  phrases: Object.fromEntries(INTENTS.map((what) => [what, PHRASES[what]!.split('|')])),
  care: CARE,
  titles: Object.values(TAUGHT).flat(),
  asks: [...OURS.flatMap(({ asks }) => asks), ...Object.values(MORE_ASKS).flatMap((all) => all.split('|'))],
  words,
  exams: [...[...ASKED_OF_LESSONS, ...ASKED_OF_LESSONS_LAST].map(([text]) => text), ...OF_NO_LESSON, ...[ASKED, ASKED_LATER, ASKED_LAST, ASKED_FOR_REAL].flat().map((one) => String(one[0])), ...OF_A_BODY, ...OF_A_BODY_LAST, ...OF_SOMETHING_ELSE, ...OF_SOMETHING_ELSE_LAST],
}));
