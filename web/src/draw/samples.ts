// Garments for the tests. The sizes match what figure.py sends.

import type { Frame } from './types.ts';

export type Sample = Record<string, unknown> & { id: string };

/** The body that all shapes are drawn for. */
export const REFERENCE: Frame = {
  chest: 34,
  waist: 26,
  hips: 34.5,
  shape: 'straight',
  skin: '#f4d3b5',
  hair: 'tousled',
  hairColor: '#1c191b',
};
export const BODIES: Record<string, Frame> = {
  reference: REFERENCE,
  full: { chest: 48, waist: 44, hips: 48, shape: 'straight', skin: '#8d5a3c', hair: 'curly', hairColor: '#141010' },
  curved: { chest: 40, waist: 32, hips: 42, shape: 'curved', skin: '#5b3a29', hair: 'long', hairColor: '#b98b52' },
};

const top = (k: string, col: string, more: object = {}): Sample => ({
  id: k,
  slot: 'top',
  k,
  col,
  name: `Sample ${k}`,
  layer: k,
  len: 27,
  e: 7,
  ...more,
});
const bottom = (k: string, col: string, more: object = {}): Sample => ({
  id: k,
  slot: 'bottom',
  k,
  col,
  waist: 17.5,
  ...more,
});
const shoe = (k: string, col: string, more: object = {}): Sample => ({ id: k, slot: 'shoes', k, col, ...more });
const extra = (slot: string, k: string, more: object = {}): Sample => ({ id: k, slot, k, ...more });

export const TEE = top('tee', '#f3f1ec', { neck: 'crew', pocket: true });
export const SHIRT = top('shirt', '#bcd0e8', {
  pat: 'oxford',
  neck: 'button-down',
  hem: 'curved',
  long: true,
  len: 29,
  pocket: true,
});
export const SWEATER = top('sweater', '#8a3b3b', { neck: 'v', long: true, e: 9 });
export const CARDIGAN = top('cardigan', '#2f3f5c', { long: true, pocket: true, stripes: '#ffffff' });
export const JACKET = top('jacket', '#6a4a32', { long: true, e: 13, neck: 'point' });
export const DRESS = top('dress', '#7d3b45', { len: 47, neck: 'crew' });
export const CHINO = bottom('chino', '#b7a37e', { rise: 11.5, inseam: 29.5, pleat: 2, crease: true });
export const SKIRT = bottom('skirt', '#59664f', { len: 27, shape: 'pleated' });
export const RUNNER = shoe('runner', '#e8e2d4');
export const CAP = extra('hat', 'cap', { col: '#2f4a6b' });
export const BEANIE = extra('hat', 'beanie', { col: '#a5453a' });
export const SCARF = extra('scarf', 'scarf', { col: '#8d8d92', pat: 'tartan', fringe: true });
export const TIE = extra('tie', 'tie', { col: '#5c2230', pat: 'knit', end: 'square', width_mm: 60 });
export const BELT = extra('belt', 'belt', { col: '#4a2f1e' });
export const WATCH = extra('watch', 'watch', { strap: '#3a2a20' });
export const GLASSES = extra('eyewear', 'glasses');

/** At least one garment of each kind, with its optional details. */
export const GARMENTS: Sample[] = [
  TEE,
  top('tee', '#26303f', { id: 'dropped-tee', shoulder: 'dropped', long: true, pat: 'stripe', cuff: 'rib' }),
  top('tee', '#f1efe8', { id: 'hoop-tee', pat: 'hoops', c: ['#33506a'] }),
  top('tank', '#ececec'),
  SHIRT,
  top('shirt', '#7d8f74', { id: 'camp', neck: 'camp', pocket: true, pat: 'hibiscus' }),
  top('shirt', '#f0efe8', {
    id: 'placket',
    neck: 'spread',
    long: true,
    placket: '#223344',
    ribHem: true,
    sleeveCol: '#334455',
  }),
  top('polo', '#55657a', { neck: 'polo', collar: '#ffffff' }),
  SWEATER,
  top('sweater', '#d8cbb0', { id: 'mock', neck: 'mock', pat: 'aran', shoulder: 'raglan', long: true }),
  top('sweater', '#34506b', { id: 'crew-knit', neck: 'crew', pat: 'fairisle', long: true }),
  top('vest', '#4d5b45', { neck: 'v', pat: 'argyle', rib: '#223322' }),
  CARDIGAN,
  JACKET,
  top('bomber', '#25304a', { long: true, stripes: '#ffffff', trim: '#111111' }),
  top('coach', '#394b3f', { long: true, len: 28 }),
  top('puffer', '#2b2b30', { long: true, quilt: 20 }),
  top('parka', '#5a5f45', { long: true, len: 36, hood: true }),
  top('blazer', '#28304a', { long: true, len: 29, pat: 'herringbone' }),
  DRESS,
  top('dress', '#aa5533', { id: 'wrap', shape: 'wrap', len: 45, long: true }),
  top('dress', '#33506a', { id: 'shirt-dress', shape: 'a-line', neck: 'point', len: 42, long: true, pocket: true }),
  top('dress', '#111418', { id: 'slip', shape: 'fitted', neck: 'scoop', sleeveless: true, len: 46 }),
  top('dress', '#c9b27a', { id: 'swing', shape: 'full', neck: 'mock', sleeveless: true, len: 40 }),
  CHINO,
  bottom('jeans', '#3d5a80', { stitch: '#c58b4a', drape: true, opening: 9, pat: 'denim' }),
  bottom('fatigue', '#6b6f4b', { adjust: true, knee: true, nohem: true }),
  bottom('chino', '#222222', { id: 'elastic', elastic: true, sil: { hip: 72, kn: 60 } }),
  SKIRT,
  bottom('skirt', '#3d5a80', { id: 'denim-skirt', shape: 'a-line', pat: 'denim', len: 20 }),
  bottom('skirt', '#8c3f3f', { id: 'button-skirt', shape: 'full', btn: '#ffffff', len: 28 }),
  bottom('skirt', '#444a55', { id: 'pencil-skirt', shape: 'pencil', pocket: true, len: 26, sock: '#eeeeee' }),
  bottom('skirt', '#777d88', { id: 'straight-skirt', shape: 'straight', elastic: true, len: 34 }),
  RUNNER,
  shoe('runner', '#40506a', { id: 'high-runner', high: true, thick: 12, welt: ['#ffffff', '#cc3333'] }),
  shoe('gat', '#f2f0ea'),
  shoe('derby', '#3a2418'),
  shoe('boat', '#7a5230', { lace: '#ffffff' }),
  shoe('chelsea', '#2a201c', { tab: '#c0a060' }),
  CAP,
  BEANIE,
  SCARF,
  TIE,
  { ...TIE, id: 'pointed-tie', end: 'pointed' },
  BELT,
  { ...BELT, id: 'gold-belt', metal: '#c9a24a' },
  WATCH,
  { ...WATCH, id: 'steel-watch', strap: undefined, dial: '#223355' },
  GLASSES,
];
