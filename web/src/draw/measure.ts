import { NECK } from './geometry.ts';
import type { Kind, Piece, Word } from './types.ts';

const EASE: Record<Word<'cut'>, number> = { slim: 3, regular: 7, relaxed: 11, boxy: 15, oversized: 17 };
const JACKETS: readonly Kind[] = ['bomber', 'jacket', 'coach', 'puffer', 'parka', 'blazer'];
const KNITS: readonly Kind[] = ['sweater', 'vest', 'cardigan'];

export const isJacket = (it: Piece) => JACKETS.includes(it.k);
export const isKnit = (it: Piece) => KNITS.includes(it.k);

/** Extra width per side, compared with the body. */
export function ease(it: Piece): number {
  if (it.e !== undefined) return it.e;
  const layer = isJacket(it) ? 6 : isKnit(it) ? 2 : 0;
  return EASE[it.cut ?? 'regular'] + layer;
}

/** y of the hem of a top. Tops other than dresses are drawn 3% shorter than they measure. */
export function hem(it: Piece): number {
  if (it.rolledHem) return it.rolledHem;
  return it.k === 'dress' ? NECK + (it.len ?? 40.5) * 10 : NECK + (it.len ?? 26.5) * 9.7;
}

/** y of the waistband. */
export const waistY = (it: Piece) => NECK + (it.waist ?? 17.5) * 10;
/** The front rise follows the body, so it is an inch longer than it is tall. */
export const crotchY = (it: Piece) => waistY(it) + ((it.rise ?? 11.5) - 1) * 10;

const COLLARS: readonly unknown[] = ['point', 'spread', 'button-down', 'camp', 'polo'];

export const hasCollar = (it: Piece) =>
  it.k === 'shirt' || it.k === 'polo' || (it.k === 'dress' && COLLARS.includes(it.neck));

export const hasStraps = (it: Piece) => it.k === 'dress' && it.sleeveless === true && it.neck === 'scoop';

const NECKLINES: Record<Word<'neck'>, number> = {
  crew: 172,
  'button-down': 178,
  point: 178,
  spread: 178,
  polo: 188,
  camp: 204,
  v: 206,
  mock: 150,
  scoop: 194,
};

/** y of the lowest point of the neckline. */
export function neckline(it: Piece): number {
  if (it.undone) return 218;
  if (it.k === 'dress' && it.shape === 'wrap') return 232;
  if (it.n) return it.n;
  return it.neck === 'crew' && it.k === 'sweater' ? 175 : NECKLINES[it.neck ?? 'crew'];
}

/** How a front hangs. `chest` and `gap` are half the opening at the chest and at the hem. */
export interface Hang {
  ease: number;
  hem: number;
  flare: number;
  chest: number;
  gap: number;
  /** y where the front closes, or 0. */
  v: number;
  /** Zipped halfway: y of the slider, or 0. */
  mid: number;
}

const FLARE: Partial<Record<Kind, number>> = { bomber: -5, puffer: -3, blazer: 2, parka: 3, jacket: -2, coach: 1 };

export function hang(it: Piece): Hang {
  const mid = it.tuck === 'mid' ? 262 : 0;
  const lapels = it.k === 'blazer' && !it.open ? 286 : 0;
  return {
    ease: ease(it),
    hem: hem(it),
    flare: FLARE[it.k] ?? 0,
    chest: it.open ? 21 : 0,
    gap: it.open ? 27 : 0,
    v: mid || lapels,
    mid,
  };
}
