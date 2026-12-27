// Tuck, collar, sleeve and button rules. `flatlay.settle` in Python has the same rules, and tests/test_settle.py
// compares them.

import { BUTTONINGS, type Buttoning } from '../draw/buttonings.ts';

export type Tucks = Record<string, string>;

export interface Wearable {
  id: string;
  category: string;
  rank: number | null;
  styles: string[];
  tuck: string | null;
  /** The collar can be open. */
  collar: boolean;
  /** The sleeves are long, so they can be rolled. */
  sleeves: boolean;
  /** Some of the buttons can stay open. */
  buttons: boolean;
}

const LOOSE = ['out', 'open', 'mid', 'roll'];

/** What follows the hem style in a style such as "out+collar+sleeves", in this order. */
const EXTRAS = ['collar', 'sleeves', ...BUTTONINGS] as const;
type Extra = (typeof EXTRAS)[number];

/** The style without its extras: "full" for "full+collar". */
export const hemOf = (style = '') => style.split('+')[0] ?? '';

const has = (style: string, extra: Extra) => style.split('+').slice(1).includes(extra);

const join = (hem: string, keep: (extra: Extra) => boolean) => [hem, ...EXTRAS.filter(keep)].join('+');

export const hasOpenCollar = (style = '') => has(style, 'collar');
export const hasRolledSleeves = (style = '') => has(style, 'sleeves');
export const buttoningOf = (style = '') => BUTTONINGS.find((name) => has(style, name));

/** The style with another hem and the same extras. */
export const withHem = (style: string, hem: string) => join(hem, (extra) => has(style, extra));

export const withCollar = (style: string, open: boolean) =>
  join(hemOf(style), (extra) => (extra === 'collar' ? open : has(style, extra)));

export const withSleeves = (style: string, rolled: boolean) =>
  join(hemOf(style), (extra) => (extra === 'sleeves' ? rolled : has(style, extra)));

export const withButtoning = (style: string, buttoning?: Buttoning) =>
  join(
    hemOf(style),
    (extra) => extra === buttoning || (!BUTTONINGS.some((name) => name === extra) && has(style, extra)),
  );

/** True if no part of the hem is tucked in. */
export const isLoose = (style: string) => LOOSE.includes(hemOf(style));

export function canOpenCollar(piece: Wearable, style: string): boolean {
  return piece.collar && !['open', 'ralph'].includes(hemOf(style));
}

/** A closed cardigan that hangs out can have open buttons. */
export const canOpenButtons = (piece: Wearable, style: string) => piece.buttons && hemOf(style) === 'out';

/** A tie keeps the collar of a shirt buttoned. */
const canWearOpenCollar = (piece: Wearable, style: string, hasTie: boolean) =>
  canOpenCollar(piece, style) && !(hasTie && piece.category === 'shirts');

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
  let rolledOver = false;
  for (const [n, piece] of [...tops.entries()].reverse()) {
    const pick = chosen[piece.id] ?? '';
    let style = piece.styles.includes(hemOf(pick))
      ? hemOf(pick)
      : usualStyle(piece, n === 0, n === tops.length - 1, hasTie);
    // Nothing can be tucked in over a dress.
    if (!isLoose(style) && tops.slice(0, n).some((under) => under.category === 'dresses')) style = 'out';
    // A tucked layer also tucks in the layers below it.
    if (tuckedOver && piece.category !== 'outerwear') style = 'full';
    tuckedOver ||= !isLoose(style);
    // Rolled sleeves also roll the long sleeves below them.
    rolledOver ||= piece.sleeves && hasRolledSleeves(pick);
    const keepsCollar = hasOpenCollar(pick) && canWearOpenCollar(piece, style, hasTie);
    const buttoning = canOpenButtons(piece, style) ? buttoningOf(pick) : undefined;
    const keeps = (extra: Extra) => {
      if (extra === 'sleeves') return rolledOver && piece.sleeves;
      return extra === 'collar' ? keepsCollar : extra === buttoning;
    };
    settled[piece.id] = join(style, keeps);
  }
  return settled;
}
