/**
 * Teaches Roxi to understand what people write (src/server/domains/roxi/writing/hear.ts) from the ways of asking in
 * phrases-*.ts, and stores it in learned.json:
 *
 *   npx tsx scripts/roxi-learn.ts           learn and store
 *   npx tsx scripts/roxi-learn.ts --check   also how well it does on phrases kept out, five times
 *
 * A softmax regression, one weight for each number and intent, learned by going over the phrases many times. It takes
 * about a minute and always gives the same result on the same machine. Run it after any change of a phrase or a hint:
 * tests/unit/roxi-writing.test.ts fails if it was forgotten.
 */
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const FILE = resolve(__dirname, '../src/server/domains/roxi/writing/learned.json');

async function main() {
  const { INTENTS, PHRASES, taught } = await import('../src/server/domains/roxi/writing/intents');
  const { blocksOf, BUCKETS, numbersOf } = await import('../src/server/domains/roxi/writing/hear');
  const lessons = INTENTS.flatMap((what, y) => PHRASES[what]!.split('|').map((text) => ({ text, y })));
  const blocks = lessons.map(({ text }) => blocksOf(text));
  const many = INTENTS.length;

  /** How rare each number is: one that is everywhere ("de", "mi") says little. */
  const rarityOf = (from: typeof blocks) => {
    const seen = new Float64Array(BUCKETS);
    for (const one of from) for (const block of [one.words, one.pieces, one.things, one.hints]) for (const at of block.keys()) seen[at]! += 1;
    return seen.map((times) => (times === 0 ? 0 : Math.log((1 + from.length) / (1 + times)) + 1));
  };

  function learn(which: number[], rounds: number) {
    const rarity = rarityOf(which.map((i) => blocks[i]!));
    const inputs = which.map((i) => numbersOf(blocks[i]!, (at) => rarity[at]!));
    const weights = new Float32Array(BUCKETS * many);
    const steps = new Float32Array(BUCKETS * many).fill(0.05);
    const base = new Float64Array(many);
    const order = which.map((_, i) => i);
    let seed = 2_026;
    // Mulberry32: the same shuffle every time.
    const random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296; };
    const FORGET = 0.05 / which.length;
    const out = new Float64Array(many);
    for (let round = 0; round < rounds; round += 1) {
      for (let i = order.length - 1; i > 0; i -= 1) { const j = Math.floor(random() * (i + 1)); [order[i], order[j]] = [order[j]!, order[i]!]; }
      for (const i of order) {
        out.set(base);
        for (const [at, value] of inputs[i]!) for (let c = 0, from = at * many; c < many; c += 1) out[c]! += weights[from + c]! * value;
        const highest = Math.max(...out);
        let all = 0;
        for (let c = 0; c < many; c += 1) all += out[c] = Math.exp(out[c]! - highest);
        for (let c = 0; c < many; c += 1) out[c] = out[c]! / all - (c === lessons[which[i]!]!.y ? 1 : 0);
        for (const [at, value] of inputs[i]!) {
          for (let c = 0, from = at * many; c < many; c += 1) {
            const slope = out[c]! * value + FORGET * weights[from + c]!;
            steps[from + c]! += slope * slope;
            weights[from + c]! -= (0.6 * slope) / Math.sqrt(steps[from + c]!);
          }
        }
        for (let c = 0; c < many; c += 1) base[c]! -= 0.002 * out[c]!;
      }
    }
    return { rarity, weights, base };
  }

  if (process.argv.includes('--check')) {
    let [first, three] = [0, 0];
    for (let part = 0; part < 5; part += 1) {
      const { rarity, weights, base } = learn(lessons.map((_, i) => i).filter((i) => i % 5 !== part), 30);
      for (let i = part; i < lessons.length; i += 5) {
        const out = Float64Array.from(base);
        for (const [at, value] of numbersOf(blocks[i]!, (one) => rarity[one]!)) for (let c = 0; c < many; c += 1) out[c]! += weights[at * many + c]! * value;
        const best = [...out].map((total, c) => [total, c] as const).sort((a, b) => b[0] - a[0]).slice(0, 3).map(([, c]) => c);
        if (best[0] === lessons[i]!.y) first += 1;
        if (best.includes(lessons[i]!.y)) three += 1;
      }
    }
    console.log(`kept out: first ${((first / lessons.length) * 100).toFixed(1)}%, among three ${((three / lessons.length) * 100).toFixed(1)}%`);
  }

  const { rarity, weights, base } = learn(lessons.map((_, i) => i), 30);
  const rarest = Math.max(...rarity);
  let loudest = 0;
  for (const weight of weights) loudest = Math.max(loudest, Math.abs(weight));
  const [starts, who, votes]: [number[], number[], number[]] = [[0], [], []];
  for (let at = 0; at < BUCKETS; at += 1) {
    for (let c = 0; c < many; c += 1) {
      const vote = Math.round((weights[at * many + c]! / loudest) * 127);
      // A whisper changes nothing and would make the file five times bigger.
      if (Math.abs(vote) >= 5) { who.push(c); votes.push(vote); }
    }
    starts.push(who.length);
  }
  const pack = (list: ArrayBufferView) => Buffer.from(list.buffer, list.byteOffset, list.byteLength).toString('base64');
  writeFileSync(FILE, `${JSON.stringify({
    of: taught(), rarest, loudest,
    rarity: pack(Uint8Array.from(rarity, (value) => (value === 0 ? 0 : Math.max(1, Math.round((value / rarest) * 255))))),
    starts: pack(Uint32Array.from(starts)), who: pack(Uint8Array.from(who)), votes: pack(Int8Array.from(votes)), base: [...base].map((value) => Number(value.toFixed(4))),
  })}\n`);
  console.log(`${lessons.length} phrases, ${many} things, ${votes.length} votes, ${createHash('sha256').update(taught()).digest('hex').slice(0, 8)}`);
}
void main();
