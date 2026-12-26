// Random outfits for "Surprise me".

import type { Outfit } from './outfit.ts';
import { isDress, isTop } from './pieces.ts';
import { canOpenCollar, hemOf, isLoose, settle, withCollar } from './settle.ts';
import type { Item, Tucks } from './types.ts';

/** Returns a number from 0 to 1, like Math.random. */
type Random = () => number;

const TROUSERS_OR_SKIRTS = ['trousers', 'skirts'];
const TEES = ['tshirts', 'polos'];
const SWEATERS = ['knitwear', 'fleece'];

function choose<T>(list: readonly T[], random: Random): T[] {
  const one = list[Math.floor(random() * list.length)];
  return one === undefined ? [] : [one];
}

class RandomPicker {
  constructor(
    private readonly pieces: Item[],
    private readonly random: Random,
  ) {}

  has(...categories: string[]): boolean {
    return this.pieces.some((piece) => categories.includes(piece.category));
  }

  /** Picks one piece from these categories. Empty if there is none. */
  any(...categories: string[]): Item[] {
    return choose(
      this.pieces.filter((piece) => categories.includes(piece.category)),
      this.random,
    );
  }

  maybe(chance: number, ...categories: string[]): Item[] {
    return this.random() < chance ? this.any(...categories) : [];
  }

  openCardigan(chance: number): Item[] {
    if (this.random() >= chance) return [];
    return choose(this.pieces.filter(opensOverDress), this.random);
  }
}

const opensOverDress = (piece: Item) => piece.category === 'knitwear' && piece.styles.includes('open');

function dressOutfit(picker: RandomPicker): Item[] {
  return [
    ...picker.any('dresses'),
    ...picker.openCardigan(0.4),
    ...picker.maybe(0.5, 'outerwear'),
    ...picker.any('footwear'),
  ];
}

function shirtOrTee(picker: RandomPicker, random: Random): Item[] {
  const shirt = picker.has('shirts') && (random() < 0.6 || !picker.has(...TEES));
  if (shirt) {
    return [...picker.maybe(0.5, 'underlayers'), ...picker.maybe(0.25, 'tshirts'), ...picker.any('shirts')];
  }
  return [...picker.maybe(0.2, 'underlayers'), ...picker.any(...TEES)];
}

function separates(picker: RandomPicker, random: Random): Item[] {
  const sweater = picker.has('shirts', ...TEES) ? 0.5 : 1;
  return [
    ...shirtOrTee(picker, random),
    ...picker.maybe(sweater, ...SWEATERS),
    ...picker.maybe(0.6, 'outerwear'),
    ...picker.any(...TROUSERS_OR_SKIRTS),
    ...picker.any('footwear'),
  ];
}

// The weights of the tuck styles. Covered tops are only in or out, because partial tucks don't show.
// A ralph tuck and an unbuttoned shirt need a layer under them.
const CHANCES = {
  covered: { out: 50, full: 50 },
  tee: { out: 35, full: 35, front: 15, half: 5, roll: 10 },
  shirt: { out: 30, full: 45, front: 17, half: 8 },
  layeredShirt: { open: 30, out: 10, ralph: 28, full: 18, front: 9, half: 5 },
  sweater: { out: 55, front: 25, full: 20 },
  cardigan: { out: 60, open: 40 },
  jacket: { open: 60, mid: 22, out: 18 },
};
type Situation = keyof typeof CHANCES;

function randomStyle(piece: Item, situation: Situation, random: Random): string {
  const odds = Object.entries(CHANCES[situation]).filter(([style]) => piece.styles.includes(style));
  let left = random() * odds.reduce((sum, [, chance]) => sum + chance, 0);
  for (const [style, chance] of odds) {
    left -= chance;
    if (left < 0) return style;
  }
  return 'out';
}

function situationOf(piece: Item, isFirst: boolean, isLast: boolean): Situation {
  if (!isLast) return 'covered';
  if (piece.category === 'shirts') return isFirst ? 'shirt' : 'layeredShirt';
  return piece.category === 'knitwear' ? 'sweater' : 'tee';
}

/** A random style for a top, or undefined if it has one style. `under` are the layers below it. */
function tuckFor(piece: Item, under: Item[], isLast: boolean, random: Random): string | undefined {
  const overDress = under.some(isDress);
  const opens = isLast && under.length > 0 && opensOverDress(piece);
  if (opens && (overDress || piece.tuck_rule !== 'either')) return randomStyle(piece, 'cardigan', random);
  if (piece.tuck_rule !== 'either' || piece.category === 'underlayers' || isDress(piece)) return undefined;
  const style = randomStyle(piece, situationOf(piece, under.length === 0, isLast), random);
  // A tuck includes the layers below, so an untucked-only layer keeps the top untucked.
  const staysOut = overDress || under.some((top) => top.tuck_rule === 'untucked-only');
  return staysOut && !isLoose(style) ? 'out' : style;
}

export function randomTucks(pieces: Item[], random: Random): Tucks {
  const tops = pieces.filter((piece) => isTop(piece) && piece.category !== 'outerwear');
  const tucks: Tucks = {};
  for (const [n, piece] of tops.entries()) {
    const style = tuckFor(piece, tops.slice(0, n), n === tops.length - 1, random);
    if (style) tucks[piece.id] = style;
    if (!piece.collar || random() >= 0.3) continue;
    const settled = hemOf(settle(pieces, tucks)[piece.id]);
    if (canOpenCollar(piece, settled)) tucks[piece.id] = withCollar(settled, true);
  }
  const jacket = pieces.find((piece) => piece.category === 'outerwear');
  if (jacket) tucks[jacket.id] = randomStyle(jacket, 'jacket', random);
  return tucks;
}

export function randomOutfit(items: Iterable<Item>, random: Random = Math.random): Outfit {
  const pieces = [...items].filter((piece) => piece.owned && !piece.always_worn);
  const picker = new RandomPicker(pieces, random);
  const dress = picker.has('dresses') && (random() < 0.35 || !picker.has(...TROUSERS_OR_SKIRTS));
  const outfit = dress ? dressOutfit(picker) : separates(picker, random);
  // A closet can have accessories only.
  const chosen = outfit.length ? outfit : choose(pieces, random);
  return { picked: chosen.map(({ id }) => id), tucked: randomTucks(chosen, random) };
}
