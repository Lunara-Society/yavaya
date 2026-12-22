import { useState } from 'react';
import type { ToolProps } from '../hub/registry';
import { Director } from './Director';
import { Publish } from './Publish';

/** "Filmá y vendé": filmed with somebody saying what to show, then published to sell. Opened from an advert, it already knows what it sells. */
export function Film({ with: sells, onBack }: ToolProps) {
  const [film, setFilm] = useState<string | null>(null);
  if (!film) return <Director onBack={onBack} onFilm={setFilm} problem={null} />;
  return <Publish uri={film} sells={sells} again={() => setFilm(null)} onBack={() => setFilm(null)} />;
}
