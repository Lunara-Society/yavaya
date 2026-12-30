/**
 * What an AI wrote for the class, taken out of whatever it came wrapped in: a block of code, a sentence before it, or several
 * blocks one after another. A chat cannot always reach a website, so its person copies its answer and pastes it whole.
 */
export type Given = { lessons: unknown[]; abilities: unknown[] };

/** A block of code of a chat. Matches "```json\n[1]\n```"; rejects "`x`". Tester: https://regex101.com/?flavor=javascript&flags=g&regex=%60%60%60%5B%5Cw-%5D%2A%5Cs%2A%28%5B%5Cs%5CS%5D%2A%3F%29%60%60%60 */
const BLOCK = /```[\w-]*\s*([\s\S]*?)```/g;
/** What a telephone puts for a straight quote, where JSON needs one: beside a brace, a comma or a colon. The ones inside a sentence stay. */
const CURLY = /(?<=[{[,:]\s*)[“”]|[“”](?=\s*[,:}\]])/g;

const parsed = (text: string): unknown => { try { return JSON.parse(text); } catch { return undefined; } };
const OPENS: Readonly<Record<string, string>> = { '{': '}', '[': ']' };
/** Every whole object or list in a text, one after another, whatever is written between them. */
function pieces(text: string): unknown[] {
  const out: unknown[] = [];
  for (let at = 0; at < text.length; at += 1) {
    if (!OPENS[text[at]!]) continue;
    const closing: string[] = [];
    let quoted = false;
    let end = -1;
    for (let i = at; i < text.length; i += 1) {
      const letter = text[i]!;
      if (quoted) { if (letter === '\\') i += 1; else if (letter === '"') quoted = false; continue; }
      if (letter === '"') quoted = true;
      else if (OPENS[letter]) closing.push(OPENS[letter]!);
      else if (letter === closing[closing.length - 1]) { closing.pop(); if (!closing.length) { end = i; break; } }
    }
    // A brace that nobody closes is of a sentence, or of an answer that was cut: looking for its end again from each letter would take forever.
    if (end < 0) break;
    const one = parsed(text.slice(at, end + 1));
    if (one !== undefined) { out.push(one); at = end; }
  }
  return out;
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Null when there is nothing in it that looks like a lesson. */
export function readGiven(text: string): Given | null {
  const tidy = text.replace(CURLY, '"');
  const blocks = [...tidy.matchAll(BLOCK)].map(([, inside]) => inside!);
  const whole = parsed(tidy.trim());
  const found = whole !== undefined ? [whole] : pieces(blocks.length ? blocks.join('\n') : tidy);
  const out: Given = { lessons: [], abilities: [] };
  const take = (value: unknown): void => {
    if (Array.isArray(value)) { value.forEach(take); return; }
    if (!isObject(value)) return;
    if (Array.isArray(value.lessons) || Array.isArray(value.abilities)) {
      if (Array.isArray(value.lessons)) out.lessons.push(...value.lessons);
      if (Array.isArray(value.abilities)) out.abilities.push(...value.abilities);
    } else if ('kind' in value || 'slug' in value) out.lessons.push(value);
    else if ('needs' in value || ('name' in value && 'what' in value)) out.abilities.push(value);
  };
  found.forEach(take);
  return out.lessons.length || out.abilities.length ? out : null;
}
