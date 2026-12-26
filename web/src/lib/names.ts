// Labels for the values in the closet files.

export const CATEGORY_NAMES: Record<string, string> = {
  outerwear: 'Outerwear',
  knitwear: 'Knitwear',
  fleece: 'Fleece',
  shirts: 'Shirts',
  polos: 'Polos',
  tshirts: 'T-shirts',
  underlayers: 'Base layers',
  dresses: 'Dresses',
  trousers: 'Trousers',
  skirts: 'Skirts',
  footwear: 'Shoes',
  hats: 'Hats',
  scarves: 'Scarves',
  ties: 'Ties',
  belts: 'Belts',
  watches: 'Watches',
  eyewear: 'Glasses',
};

/** Labels for photos of a similar item. */
export const PHOTO_NAMES: Record<string, string> = { 'stand-in': 'Similar item', 'retail-close': 'Close match' };

export const FORMALITY_NAMES: Record<string, string> = { 1: 'Casual', 2: 'Smart-casual', 3: 'Dressy' };

export const WARMTH_NAMES: Record<string, string> = {
  1: 'Hot days',
  2: 'Warm days',
  3: 'Mild days',
  4: 'Cold days',
  5: 'Coldest days',
};

const CATEGORY_ORDER = Object.keys(CATEGORY_NAMES);

/** Compares by the order of CATEGORY_NAMES. */
export function byCategory(a: { category: string }, b: { category: string }): number {
  return CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category);
}

export function count(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

export function capitalize(text: string): string {
  return text.slice(0, 1).toUpperCase() + text.slice(1);
}
