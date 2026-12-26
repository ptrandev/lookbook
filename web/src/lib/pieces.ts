import { capitalize } from './names.ts';
import type { Item } from './types.ts';

export type Closet = ReadonlyMap<string, Item>;

export const isTop = (piece: Item) => piece.rank !== null;
export const isDress = (piece: Pick<Item, 'category'>) => piece.category === 'dresses';
export const isBottom = (piece: Item) => piece.category === 'trousers' || piece.category === 'skirts';

const title = (piece: Item) => piece.name || piece.item;

const hasBrand = (piece: Item) => piece.brand !== '' && piece.brand !== 'unknown';

export const heading = (piece: Item) => capitalize(title(piece));

export const label = (piece: Item) => (hasBrand(piece) ? `${piece.brand} ${title(piece)}` : title(piece));

/** Brand, name, and color. */
export const fullName = (piece: Item) => sentence(label(piece), piece.color);

export function brandLine(piece: Item, otherwise: string): string {
  if (hasBrand(piece)) return piece.brand;
  return piece.owned || piece.retired ? 'No brand' : otherwise;
}

/** A note for pieces that aren't in the closet. */
export function ownershipNote(piece: Item): string {
  if (piece.owned) return '';
  return piece.retired ? 'retired' : 'wishlist';
}

export function sentence(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(', ');
}

/** Looks up pieces by id and skips deleted ones. */
export function piecesOf(ids: readonly string[], closet: Closet): Item[] {
  return ids.map((id) => closet.get(id)).filter((piece) => piece !== undefined);
}

/** Sorts the tops from inner to outer layer, followed by the other pieces. */
export function sortLayers(pieces: Item[]): Item[] {
  return pieces.toSorted((a, b) => (a.rank ?? 9) - (b.rank ?? 9));
}

/** Adds the pieces marked as always worn, such as glasses. */
export function withAlwaysWorn(pieces: Item[], closet: Closet): Item[] {
  const always = [...closet.values()].filter((piece) => piece.always_worn && !pieces.includes(piece));
  return [...pieces, ...always];
}
