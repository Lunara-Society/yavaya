import { useEffect, useRef, useState } from 'react';
import type { ToolProps } from '../hub/registry';
import { Room, Waiting } from '../hub/kit';
import { SUNRISE as W } from '../words/sunrise';
import { Join } from './Join';
import { Morning } from './Morning';
import { People } from './People';
import { codeIn, needsYou } from './sunFacts';
import { Theirs } from './Theirs';
import { useSunrise } from './useSunrise';

/**
 * "Buenos días" (platform/docs/SUNRISE.md): whoever lives alone raises the sun in their window, and the people they chose
 * see it. It opens where there is something to do: an invitation, somebody of theirs without sun, or their own window.
 */
type Page = 'morning' | 'people' | 'theirs' | 'join';
const STARTS: Readonly<Record<string, Page>> = { gente: 'people', 'los-mios': 'theirs', codigo: 'join' };

export function Sunrise({ with: start, onBack, open }: ToolProps) {
  const sun = useSunrise();
  const code = codeIn(start);
  const [page, setPage] = useState<Page | null>(code ? 'join' : STARTS[start ?? ''] ?? null);
  // Where it opens is decided once, when it is known who they are to each other.
  const decided = useRef(page !== null);
  useEffect(() => {
    if (decided.current || sun.loading) return;
    decided.current = true;
    const looksAfter = sun.theirs.some(needsYou) || (sun.theirs.length > 0 && sun.mine === null && sun.lastAt === null);
    setPage(looksAfter ? 'theirs' : 'morning');
  }, [sun.lastAt, sun.loading, sun.mine, sun.theirs]);

  /** The street was opened from their own window: that is where "back" goes. */
  const cameFrom = useRef(false);

  if (page === null) return <Room title={W.title} onBack={onBack}><Waiting /></Room>;
  if (page === 'join') return <Join code={code} mail={sun.mail} onBack={() => (start ? onBack() : setPage('theirs'))} onJoined={(whose) => { sun.reload(); setPage(whose === 'mine' ? 'theirs' : 'morning'); }} />;
  if (page === 'people') return <People sun={sun} onTheirs={() => { cameFrom.current = true; setPage('theirs'); }} onBack={() => (start === 'gente' ? onBack() : setPage('morning'))} />;
  if (page === 'theirs') return <Theirs sun={sun} onBack={() => (cameFrom.current ? setPage('morning') : onBack())} onJoin={() => setPage('join')} onMine={() => setPage('morning')} open={open} />;
  return <Morning sun={sun} onBack={onBack} onPeople={() => setPage('people')} onTheirs={() => { cameFrom.current = true; setPage('theirs'); }} open={open} />;
}
