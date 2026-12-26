import type { Locale } from '@/i18n/config';
import { writingWords } from '@/i18n/writing';
import { intlLocale } from '@/ui/mercadito/format';
import type { Lesson } from '../school/lesson';
import type { Now } from '../school/play';
import { NOTHING, type Reply } from './reply-known';

/** What Roxi says of what a teacher taught her (docs/roxi/SCHOOL.md). Who wrote it is always said under it. */
export function answerLesson(now: Now, locale: Locale): Reply {
  const words = writingWords(locale).lesson;
  if (now.is === 'left') return { ...NOTHING, lines: [words.left] };
  const { lesson } = now;
  if (now.is === 'answer') {
    const { title, lines, steps, sources, read } = now.lesson;
    const day = read ? new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${read}T12:00:00Z`)) : null;
    return {
      ...NOTHING, lines: [...lines], ...(steps ? { guide: { title, steps } } : {}),
      small: [words.note, ...(day ? [words.read(day)] : [])].join(' '),
      links: (sources ?? []).map(({ name, url }) => ({ label: name, href: url })),
    };
  }
  if (now.is === 'made') {
    const again = [...(now.more ? [words.another] : []), words.restart];
    return { ...NOTHING, lines: [words.made], made: now.text, small: words.note, ...(now.lesson.tip ? { asks: now.lesson.tip } : {}), chips: again };
  }
  const { questions } = now.lesson;
  const { ask, example, options, optional } = questions[now.at]!;
  return {
    ...NOTHING,
    // The name of the recipe first: whoever was misunderstood sees it at once.
    lines: [...(now.again ? [words.again] : now.at === 0 ? [`${lesson.title}. ${words.begin(questions.length)}`] : []), ask],
    small: [...(example ? [words.example(example)] : []), ...(questions.length > 1 ? [`${words.step(now.at + 1, questions.length)}.`] : [])].map((line) => (/[.!?]$/.test(line) ? line : `${line}.`)).join(' '),
    chips: [...(options ?? []), ...(optional ? [words.skip] : [])], ...(options ? { pick: true as const } : {}),
  };
}

/** She did not understand, and these may be what they want: pressed, their name asks for them. */
export const whichLesson = (lessons: readonly Lesson[], locale: Locale): Reply => ({ ...NOTHING, lines: [writingWords(locale).lesson.which], chips: lessons.map(({ title }) => title) });

/** The same for her brain, as something to go by and not to repeat. */
const MOST = 700;
export const digest = (lesson: Lesson): string => (lesson.kind === 'answer' ? [lesson.title, ...lesson.lines, ...(lesson.steps ?? [])].join('. ') : `${lesson.title}. Pregunta lo que falte de esto: ${lesson.questions.map(({ ask }) => ask).join(' ')} Un ejemplo del texto: ${lesson.results[0]!.replace(/\s*\n\s*/g, ' / ')}`).slice(0, MOST);
