import type { AidFor } from '@/server/domains/roxi/guides/aid';

/** The window of an office, with its board. The number is how many kinds of help there are: nothing on it is made up. */
export function Counter({ turn, number, label }: { turn: string; number: number | null; label: string }) {
  return (
    <svg className="ay-counter" viewBox="0 0 400 230" role="img" aria-label={label}>
      <path className="ay-wall" d="M0 0h400v230H0z" />
      <path className="ay-tile" d="M0 178h400v52H0z" />
      <path className="ay-joint" d="M0 204h400M50 178v26M130 178v26M210 178v26M290 178v26M370 178v26M10 204v26M90 204v26M170 204v26M250 204v26M330 204v26" />
      {/* The window: glass, its opening for the papers, and the ledge. */}
      <path className="ay-frame" d="M34 34h198v132H34z" />
      <path className="ay-room" d="M44 44h178v112H44z" />
      <path className="ay-shelf" d="M44 84h178M44 118h178" />
      <path className="ay-file is-a" d="M56 56h11v28H56zM69 52h9v32h-9zM80 58h12v26H80z" /><path className="ay-file is-b" d="M96 54h10v30H96zM180 56h11v28h-11zM193 52h12v32h-12z" />
      <path className="ay-file is-a" d="M60 92h12v26H60zM74 96h9v22h-9zM186 92h10v26h-10zM198 94h13v24h-13z" />
      <path className="ay-lamp" d="M133 44v14" /><path className="ay-shade" d="M116 72c2-10 9-14 17-14s15 4 17 14z" />
      <path className="ay-glass" d="M44 156 110 44h34L78 156zM98 156l66-112h12l-66 112z" />
      <path className="ay-gap" d="M100 156v-14a33 33 0 0 1 66 0v14z" />
      <path className="ay-ledge" d="M22 160h222v14H22z" />
      {/* The paper that is being handed over. */}
      <g className="ay-paper"><path className="ay-sheet" d="M112 138h44v34h-44z" /><path className="ay-ink" d="M119 146h30M119 152h30M119 158h18" /><path className="ay-seal" d="M138 161l4.500 5 8-10" /></g>
      {/* The board of the turns. */}
      <path className="ay-rod" d="M286 0v40M350 0v40" />
      <rect className="ay-board" x="262" y="40" width="112" height="100" rx="8" />
      <text className="ay-turn" x="318" y="68" textAnchor="middle">{turn}</text>
      <text className="ay-number" x="318" y="122" textAnchor="middle">{number === null ? '?' : String(number).padStart(2, '0')}</text>
    </svg>
  );
}

/** One for each person that the help may be for: known at a glance, for whoever reads little. */
const WHO: Record<AidFor, string> = {
  old: 'M20 8.5a4 4 0 1 0 0-.01M17 14.500c-3 1.500-4.500 5-4 10l1 7M19 15l5 3.500 5 2M14 31l-3 9M15.500 30l5 4v6M29 20.500V40',
  baby: 'M24 13a6 6 0 1 0 .01 0M21.500 9.500c1-2.500 4-3 5-1M14 27c4-3 16-3 20 0l-2 11c-4 3-12 3-16 0zM19 32c3 2 7 2 10 0',
  school: 'M13 18c0-9 22-9 22 0v20a2 2 0 0 1-2 2H15a2 2 0 0 1-2-2zM19 11.500V8h10v3.500M18 27h12v9H18zM18 31h12M20 18h8',
  study: 'M5 18 24 10l19 8-19 8zM13 22v9c5 5 17 5 22 0v-9M41 19.500V31',
  disability: 'M21 9.500a3.500 3.500 0 1 0 0-.01M21 15v11h11l5 10M21 19.500h9M16 21a11 11 0 1 0 15 14',
  home: 'M7 24 24 9l17 15M12 21v18h24V21M20 39V28h8v11',
  food: 'M9 22h30v6c0 7-5 11-15 11S9 35 9 28zM5 22h38M17 16c-2-3 2-4 0-7M24 16c-2-3 2-4 0-7M31 16c-2-3 2-4 0-7',
};
export const Person = ({ who }: { who: AidFor }) => <svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true"><path d={WHO[who]} /></svg>;
