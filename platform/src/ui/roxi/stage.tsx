'use client';

import { useEffect, useRef, type MutableRefObject } from 'react';
import type { Reply } from '@/server/domains/roxi/writing/reply';
import type { ChatWords } from './chat';
import { RoxiHalo } from './halo';
import type { Trouble } from './listening';
import { IDLE_RAW, publishRoxiState } from './state-bus';
import './stage.css';

/**
 * Talking with free hands: cooking, driving a stall, with the child in arms. Her Halo (docs/roxi/HALO.md), what is heard and
 * what she says in letters that are read from a table, and one button. The Halo shows only what is happening: it opens
 * while she listens, turns while the answer comes, and its light beats with each word that is heard or said.
 */
type Turn = { text: string; reply?: Reply; failed?: 'failed' | 'tooMany' };
type Lock = { release: () => Promise<void> };
/** How long the light of one word lasts, and how bright it is. */
const [FADES_MS, BRIGHT] = [420, 0.85];
const [FEW_CHOICES, FEW_EXAMPLES] = [4, 3];

export function Stage({ words, examples, hearing, asking, saying, trouble, last, beat, press, talk, hush, leave }: {
  words: ChatWords; /** What can be said to her: shown until they say something. */ examples: readonly string[]; hearing: string | null; asking: boolean; /** What she is saying; null in silence. */ saying: string | null; trouble: Trouble | null; last?: Turn;
  beat: MutableRefObject<number>; press: (chip: string) => void; talk: () => void; hush: () => void; leave: () => void;
}) {
  const box = useRef<HTMLDialogElement>(null);
  const level = useRef(0);
  const reply = last?.reply;
  const made = Boolean(reply?.list || reply?.ad || reply?.alert);

  useEffect(() => { box.current?.showModal(); return () => publishRoxiState({ ...IDLE_RAW }); }, []);
  useEffect(() => {
    publishRoxiState({ available: true, open: true, phase: 'live', orb: hearing !== null ? 'listening' : saying !== null ? 'speaking' : 'idle', waiting: asking, problem: trouble === 'blocked' || Boolean(last?.failed) });
  }, [hearing, saying, asking, trouble, last?.failed]);
  // A list written, an ad finished or a reminder saved: gold passes over her once.
  useEffect(() => { if (made) publishRoxiState({ completedAt: Date.now() }); }, [made, reply]);
  useEffect(() => {
    let frame = requestAnimationFrame(function fade() {
      level.current = Math.max(0, 1 - (performance.now() - beat.current) / FADES_MS) * BRIGHT;
      frame = requestAnimationFrame(fade);
    });
    return () => cancelAnimationFrame(frame);
  }, [beat]);
  // The telephone does not go to sleep in the middle of a conversation.
  useEffect(() => {
    let lock: Lock | null = null;
    let here = true;
    void (navigator as { wakeLock?: { request: (what: 'screen') => Promise<Lock> } }).wakeLock?.request('screen').then((got) => { if (here) lock = got; else void got.release(); }).catch(() => undefined);
    return () => { here = false; void lock?.release(); };
  }, []);

  const quiet = hearing === null && saying === null && !asking;
  const ends = reply ? (reply.asks ?? reply.lines[reply.lines.length - 1] ?? '') : '';
  const says = hearing !== null ? hearing || words.listening : asking ? last?.text ?? '' : saying !== null ? saying : trouble ? words[trouble] : last?.failed ? words[last.failed] : ends || words.freeLead;
  const fresh = !last && (quiet || hearing === '');
  const chips = fresh ? examples.slice(0, FEW_EXAMPLES) : quiet ? (reply?.chips ?? []).slice(0, FEW_CHOICES) : [];
  return (
    <dialog ref={box} className="st" aria-label={words.free} onCancel={(event) => { event.preventDefault(); leave(); }}>
      <button type="button" className="st-close" onClick={leave}>{words.close}</button>
      <div className="st-room">
      <div className="st-halo"><RoxiHalo level={level} className="st-face" /></div>
      <p className={hearing !== null ? 'st-says is-theirs' : asking ? 'st-says is-asking' : says.length > 90 ? 'st-says is-long' : 'st-says'} aria-live="polite">{says}</p>
      {chips.length ? <p className={fresh ? 'st-chips is-example' : 'st-chips'}>{fresh ? <span>{words.example}</span> : null}{chips.map((chip) => <button key={chip} type="button" onClick={() => press(chip)}>{fresh ? `«${chip}»` : chip}</button>)}</p> : null}
      </div>
      <div className="st-do">
        {reply && quiet ? <button type="button" className="st-side" onClick={leave}>{words.see}</button> : <span />}
        <button type="button" className={hearing === null ? 'st-mic' : 'st-mic is-on'} disabled={asking} aria-pressed={hearing !== null} aria-label={hearing === null ? words.press : words.stop} onClick={talk}>
          {hearing === null
            ? <svg viewBox="0 0 24 24" width="36" height="36" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" /></svg>
            : <svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" /></svg>}
        </button>
        {saying !== null ? <button type="button" className="st-side" onClick={hush}>{words.quiet}</button> : <span />}
      </div>
    </dialog>
  );
}
