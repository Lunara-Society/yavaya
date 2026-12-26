import { BUS_RULES as R } from '@/config/business-rules';
import { vector, type Line, type Point } from './network';

/**
 * "Avísame dónde bajarme" (docs/BUS.md): from where the telephone is, how many stops are left. It is worked out here, on the telephone, and
 * goes nowhere. It only looks at the road between where they got on and a little after where they get off.
 */
export type Along = { /** Metres from the start of the line. */ far: number; /** Metres from the road. */ off: number };
export type Ahead = 'riding' | 'soon' | 'next' | 'here' | 'passed';
export type Progress = { at: Along; /** Stops until theirs, theirs included. */ left: number; /** Which stop of the line comes now. */ next: number; metres: number; ahead: Ahead };

/** The point of the road that is nearest. Where the road passes twice by the same place, the one that follows from where they were. */
export function along(line: Line, on: number, off: number, here: Point, before: number | null): Along {
  const [first, last] = [line.far[on]! - R.slack, line.far[off]! + R.slack];
  let run = 0; let best: Along = { far: line.far[on]!, off: Infinity }; let least = Infinity;
  for (let i = 1; i < line.path.length; i += 1) {
    const [n, e] = vector(line.path[i - 1]!, line.path[i]!);
    const long = Math.hypot(n, e); const start = run; run += long;
    if (!long || run < first || start > last) continue;
    const [hn, he] = vector(line.path[i - 1]!, here);
    const part = Math.max(0, Math.min(1, (hn * n + he * e) / (long * long)));
    const [far, away] = [start + part * long, Math.hypot(hn - part * n, he - part * e)];
    // Without knowing where they were, the first time that the road passes by; knowing it, what is near it and not behind.
    const jump = before === null ? (far - line.far[on]!) * 0.01 : far < before ? (before - far) * 0.3 : (far - before) * 0.04;
    const cost = away + Math.max(0, jump);
    if (cost < least) { least = cost; best = { far, off: away }; }
  }
  return best;
}

export function progress(line: Line, on: number, off: number, here: Point, before: number | null): Progress {
  const at = along(line, on, off, here, before);
  let next = on;
  while (next < off && line.far[next]! <= at.far + R.atStop) next += 1;
  const metres = Math.round(line.far[off]! - at.far);
  const left = off - next + 1;
  const ahead: Ahead = metres < -R.passed ? 'passed' : metres <= R.atStop ? 'here' : left <= 1 ? 'next' : left <= R.warnStops ? 'soon' : 'riding';
  return { at, left, next, metres, ahead };
}
