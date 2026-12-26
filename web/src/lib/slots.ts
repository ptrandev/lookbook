// The slots of an outfit and the rows of the outfit panel.

import { isDress, isTop } from './pieces.ts';
import type { Item } from './types.ts';

interface Slot {
  name: string;
  categories: string[];
  rank: number;
}

/** From outer to inner layer. */
const TOPS: Slot[] = [
  { name: 'Jacket', categories: ['outerwear'], rank: 4 },
  { name: 'Sweater or cardigan', categories: ['knitwear', 'fleece'], rank: 3 },
  { name: 'Shirt', categories: ['shirts'], rank: 2 },
  { name: 'Dress', categories: ['dresses'], rank: 1.5 },
  { name: 'T-shirt or polo', categories: ['tshirts', 'polos'], rank: 1 },
  { name: 'Base layer', categories: ['underlayers'], rank: 0 },
];

const slot = (name: string, ...categories: string[]): Slot => ({ name, categories, rank: -1 });

const BOTTOM_NAMES: Record<string, string> = { trousers: 'Trousers', skirts: 'Skirt' };
const BOTTOM = slot('Trousers or skirt', 'trousers', 'skirts');
const SHOES = slot('Shoes', 'footwear');
const ACCESSORIES = [
  slot('Hat', 'hats'),
  slot('Scarf', 'scarves'),
  slot('Tie', 'ties'),
  slot('Belt', 'belts'),
  slot('Watch', 'watches'),
  slot('Glasses', 'eyewear'),
];
const ALL = [...TOPS, BOTTOM, SHOES, ...ACCESSORIES];

/** A worn piece, or a link to add one from a category. */
export type Row = { kind: 'piece'; piece: Item } | { kind: 'offer'; category: string; text: string };

export function isSameSlot(a: Item, b: Item): boolean {
  return ALL.some((s) => s.categories.includes(a.category) && s.categories.includes(b.category));
}

export function slotName(piece: Item): string {
  return BOTTOM_NAMES[piece.category] ?? ALL.find((s) => s.categories.includes(piece.category))?.name ?? '';
}

/** An offer for the first of these categories that has pieces in the closet. */
function offers(name: string, categories: string[], owned: ReadonlySet<string>): Row[] {
  const category = categories.find((c) => owned.has(c));
  if (!category) return [];
  return [{ kind: 'offer', category, text: `Add ${name.toLowerCase().replace('t-shirt', 'T-shirt')}` }];
}

const pieceRow = (piece: Item): Row => ({ kind: 'piece', piece });

/** The worn tops from outer to inner layer, with an offer for each empty slot. */
export function topRows(pieces: Item[], owned: ReadonlySet<string>): Row[] {
  const rows = pieces
    .filter(isTop)
    .toReversed()
    .map((piece) => ({ rank: piece.rank ?? 0, rows: [pieceRow(piece)] }));
  for (const { name, categories, rank } of TOPS) {
    if (pieces.some((piece) => categories.includes(piece.category))) continue;
    const before = rows.findIndex((row) => row.rank < rank);
    rows.splice(before < 0 ? rows.length : before, 0, { rank, rows: offers(name, categories, owned) });
  }
  return rows.flatMap((row) => row.rows);
}

function slotRows(slots: Slot[], pieces: Item[], owned: ReadonlySet<string>): Row[] {
  return slots.flatMap(({ name, categories }) => {
    const worn = pieces.filter((piece) => categories.includes(piece.category));
    return worn.length ? worn.map(pieceRow) : offers(name, categories, owned);
  });
}

/** Bottoms and shoes. There's no offer for a bottom with a dress. */
export function bottomRows(pieces: Item[], owned: ReadonlySet<string>): Row[] {
  const worn = pieces.filter((piece) => BOTTOM.categories.includes(piece.category));
  const free = pieces.some(isDress) ? [] : BOTTOM.categories;
  const bottom = worn.length
    ? worn.map(pieceRow)
    : free.flatMap((category) => offers(BOTTOM_NAMES[category] ?? '', [category], owned));
  return [...bottom, ...slotRows([SHOES], pieces, owned)];
}

export const accessoryRows = (pieces: Item[], owned: ReadonlySet<string>) => slotRows(ACCESSORIES, pieces, owned);
