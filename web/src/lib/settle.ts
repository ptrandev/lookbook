// Tuck and collar rules. `flatlay.settle` in Python has the same rules, and tests/test_settle.py compares them.

export type Tucks = Record<string, string>;

export interface Wearable {
  id: string;
  category: string;
  rank: number | null;
  styles: string[];
  tuck: string | null;
  collar: boolean;
}

const LOOSE = ['out', 'open', 'mid', 'roll'];
const COLLAR = '+collar';

/** The style without the collar suffix: "full" for "full+collar". */
export const hemOf = (style = '') => style.split('+')[0] ?? '';

export const hasOpenCollar = (style = '') => style.endsWith(COLLAR);

export const withCollar = (style: string, open: boolean) => hemOf(style) + (open ? COLLAR : '');

/** True if no part of the hem is tucked in. */
export const isLoose = (style: string) => LOOSE.includes(hemOf(style));

export function canOpenCollar(piece: Wearable, style: string): boolean {
  return piece.collar && !['open', 'ralph'].includes(hemOf(style));
}

/** The default style. Jackets and outer shirts without a tie are open over another layer. */
function usualStyle(piece: Wearable, isFirst: boolean, isLast: boolean, hasTie: boolean): string {
  if (piece.tuck) return piece.tuck;
  const hangs = piece.category === 'outerwear' || (piece.category === 'shirts' && isLast && !hasTie);
  return hangs && !isFirst && piece.styles.includes('open') ? 'open' : 'out';
}

/**
 * Returns the style of each top. `chosen` holds the styles that the user picked.
 * The pieces must be sorted from inner to outer layer.
 */
export function settle(pieces: readonly Wearable[], chosen: Tucks): Tucks {
  const tops = pieces.filter((piece) => piece.rank !== null);
  const hasTie = pieces.some((piece) => piece.category === 'ties');
  const settled: Tucks = {};
  let tuckedOver = false;
  for (const [n, piece] of [...tops.entries()].reverse()) {
    const pick = chosen[piece.id];
    let style = piece.styles.includes(hemOf(pick))
      ? hemOf(pick)
      : usualStyle(piece, n === 0, n === tops.length - 1, hasTie);
    // Nothing can be tucked in over a dress.
    if (!isLoose(style) && tops.slice(0, n).some((under) => under.category === 'dresses')) style = 'out';
    // A tucked layer also tucks in the layers below it.
    if (tuckedOver && piece.category !== 'outerwear') style = 'full';
    tuckedOver ||= !isLoose(style);
    const buttoned = hasTie && piece.category === 'shirts';
    settled[piece.id] = withCollar(style, hasOpenCollar(pick) && canOpenCollar(piece, style) && !buttoned);
  }
  return settled;
}
