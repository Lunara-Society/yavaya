import { CARD_POINTS } from '@/config/papers';
import { PAPER, type Picture, type Sheet } from '@/ui/roxi/letter/pdf';

/** Where each paper goes on its sheet (docs/roxi/PAPERS.md). */
export type Made = Picture & { card: boolean };
/** What is left white around a paper that has not the shape of a sheet: a receipt, a photo. */
const MARGIN = 28;
/** Between the two sides of a card. */
const GAP = 40;
/** A paper whose shape is this near that of the sheet fills it. */
const ALIKE = 0.08;

function alone(picture: Picture): Sheet {
  const lying = picture.width > picture.height;
  const [width, height] = lying ? [PAPER.height, PAPER.width] : [PAPER.width, PAPER.height];
  const alike = Math.abs(picture.width / picture.height / (width / height) - 1) < ALIKE;
  const k = Math.min((width - (alike ? 0 : 2 * MARGIN)) / picture.width, (height - (alike ? 0 : 2 * MARGIN)) / picture.height);
  const [wide, tall] = [picture.width * k, picture.height * k];
  return { width, height, pictures: [{ ...picture, wide, tall, x: (width - wide) / 2, y: (height - tall) / 2 }] };
}
/** One or two cards of their real size, one over the other, as an office copies them. */
function ofCards(cards: readonly Picture[]): Sheet {
  const sizes = cards.map(({ width, height }) => (width >= height ? [CARD_POINTS.long, CARD_POINTS.short] : [CARD_POINTS.short, CARD_POINTS.long]) as [number, number]);
  const all = sizes.reduce((sum, [, tall]) => sum + tall, 0) + GAP * (cards.length - 1);
  let top = PAPER.height / 2 + all / 2;
  return { ...PAPER, pictures: cards.map((card, i) => { const [wide, tall] = sizes[i]!; const y = top - tall; top = y - GAP; return { ...card, wide, tall, x: (PAPER.width - wide) / 2, y }; }) };
}

export function sheetsOf(made: readonly Made[], together: boolean): Sheet[] {
  const sheets: Sheet[] = [];
  for (let i = 0; i < made.length; i += 1) {
    if (!together || !made[i]!.card) { sheets.push(alone(made[i]!)); continue; }
    const pair = made[i + 1]?.card ? [made[i]!, made[i + 1]!] : [made[i]!];
    sheets.push(ofCards(pair));
    i += pair.length - 1;
  }
  return sheets;
}
