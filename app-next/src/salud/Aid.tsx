import { useState } from 'react';
import type { ToolProps } from '../hub/registry';
import { useTown } from '../hub/PlaceField';
import { useLocal } from '../local/store';
import type { Who } from '../words/aid';
import { isTopic, start, whoIn, type Note, type Spot } from './aidFacts';
import { AidGuide } from './AidGuide';
import { AidList } from './AidList';
import { AidPractice } from './AidPractice';
import { countryOf } from './emergencyNumbers';

/**
 * "Primeros auxilios": what to do right now, before help comes. It opens on what happened when it is told ("respira",
 * "respira:baby"), or on the beat ("ritmo"); everything in it works without signal and without an account.
 */
const BEAT = 'ritmo';
type Page = 'list' | typeof BEAT | Spot;

function pageOf(asked: string | undefined): Page {
  if (asked === BEAT) return BEAT;
  const [topic, who] = asked?.split(':') ?? [];
  if (!isTopic(topic)) return 'list';
  return start(topic, whoIn(topic).find(({ value }) => value === who)?.value as Who | undefined);
}

export function Aid({ with: asked, onBack }: ToolProps) {
  const [town] = useTown();
  const [page, setPage] = useState<Page>(() => pageOf(asked));
  const [notes, setNotes] = useLocal<Note[]>('auxilios', []);
  const country = countryOf(town?.code);
  const toList = () => setPage('list');
  if (page === 'list') return <AidList country={country} notes={notes} onForget={() => setNotes([])} onPick={(topic) => setPage(start(topic))} onPractise={() => setPage(BEAT)} onBack={onBack} />;
  if (page === BEAT) return <AidPractice onBack={toList} />;
  return <AidGuide from={page} country={country} notes={notes} onNote={setNotes} onBack={toList} />;
}
