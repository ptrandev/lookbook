import type { Buttoning } from './buttonings.ts';

/** [x, y], or [y, value] in a profile. */
export type Point = readonly [number, number];
/** Map a distance from the center line, at height y, to a new distance. */
export type Fit = (distance: number, height: number) => number;
/** Half width of the cloth at height y. `side` is -1 for left, 1 for right. */
export type Width = (y: number, side?: number) => number;
export type Pose = 'down' | 'pocket';

export const HAIR_STYLES = ['tousled', 'short', 'buzz', 'curly', 'bob', 'long', 'bun', 'none'] as const;
export type HairStyle = (typeof HAIR_STYLES)[number];

/** Measurements are in inches around, scaled to a height of 68 inches. */
export interface Frame {
  chest?: number;
  waist?: number;
  hips?: number;
  /** 'straight' or 'curved'. */
  shape?: string;
  skin?: string;
  hair?: string;
  hairColor?: string;
}

/** Garment kinds per slot. The first one replaces an unknown kind. */
export const KINDS = {
  top: [
    ...(['tee', 'shirt', 'polo', 'tank', 'dress', 'sweater', 'cardigan', 'vest'] as const),
    ...(['jacket', 'bomber', 'coach', 'puffer', 'parka', 'blazer'] as const),
  ],
  bottom: ['chino', 'jeans', 'fatigue', 'skirt'],
  shoes: ['runner', 'gat', 'derby', 'boat', 'chelsea'],
  hat: ['cap', 'beanie'],
  scarf: ['scarf'],
  tie: ['tie'],
  belt: ['belt'],
  watch: ['watch'],
  eyewear: ['glasses'],
} as const;
export type Slot = keyof typeof KINDS;
export type Kind = (typeof KINDS)[Slot][number];

export const WORDS = {
  neck: ['crew', 'v', 'mock', 'scoop', 'button-down', 'point', 'spread', 'camp', 'polo'],
  cut: ['slim', 'regular', 'relaxed', 'boxy', 'oversized'],
  shape: ['pencil', 'straight', 'a-line', 'pleated', 'full', 'fitted', 'wrap'],
  shoulder: ['set-in', 'dropped', 'raglan'],
  hem: ['straight', 'curved', 'ribbed', 'split'],
  end: ['pointed', 'square'],
  cuff: ['band', 'rib', 'gather'],
} as const;
export type Word<K extends keyof typeof WORDS> = (typeof WORDS)[K][number];

/** Pattern colors. patterns.ts names them in its parameters. */
export type PatternColors = readonly [string, string, string, string, string];

/** Distances from the center line: hip, thigh, outer and inner knee, outer and inner hem. */
export interface Legs {
  hip: number;
  th: number;
  kn: number;
  ki: number;
  ho: number;
  hi: number;
}

/** A front or half tuck at waistband height y. */
export interface PartTuck {
  style: 'front' | 'half';
  y: number;
}

/** A layer worn over a skirt or dress. `half` is half its width. */
export interface Cover {
  hem: number;
  half: number;
  leftOnly: boolean;
}

/** A validated garment, see clean.ts. Colors are #rrggbb. */
export interface Piece {
  id: string;
  name: string;
  slot: Slot;
  /** Name of the layer, for example "Jacket". */
  layer: string;
  k: Kind;
  col: string;
  c: PatternColors;
  pat?: string;
  sleevePat?: string;
  /** Tile size when `pat` is one of the closet's own marks. */
  tile?: readonly [number, number];
  mark?: string[];
  /** Marks on the sleeves. */
  arm?: string[];

  neck?: Word<'neck'>;
  cut?: Word<'cut'>;
  shape?: Word<'shape'>;
  shoulder?: Word<'shoulder'>;
  hem?: Word<'hem'>;
  end?: Word<'end'>;
  cuff?: Word<'cuff'>;

  /** Inches from neck point to hem, or from waistband to hem for a skirt. */
  len?: number;
  /** Ease per side, in drawing units. */
  e?: number;
  rise?: number;
  /** Inches from neck point to waistband. */
  waist?: number;
  inseam?: number;
  opening?: number;
  width_mm?: number;
  sil?: Partial<Legs>;
  /** Stripe width and gap, argyle tile width and height. */
  sw?: number;
  sg?: number;
  aw?: number;
  ah?: number;
  /** Button radius and count. */
  bq?: number;
  nb?: number;
  /** Rib height at the neck and at the hem. */
  ribW?: number;
  ribH?: number;
  /** y of a cardigan's V, and y of the neckline. */
  v?: number;
  n?: number;
  quilt?: number;
  thick?: number;
  pleat?: number;

  collar?: string;
  lining?: string;
  sleeveCol?: string;
  zip?: string;
  trim?: string;
  btn?: string;
  rib?: string;
  ribBand?: string;
  placket?: string;
  stitch?: string;
  stripes?: string;
  lace?: string;
  sole?: string;
  tab?: string;
  toe?: string;
  brim?: string;
  metal?: string;
  dial?: string;
  hands?: string;
  second?: string;
  strap?: string;
  sock?: string;
  fringe?: string | true;
  welt?: string[];

  long?: boolean;
  sleeveless?: boolean;
  pocket?: boolean;
  hood?: boolean;
  high?: boolean;
  ribHem?: boolean;
  crease?: boolean;
  nohem?: boolean;
  drape?: boolean;
  adjust?: boolean;
  elastic?: boolean;
  knee?: boolean;

  // Set by layers.ts from how the garment is worn.
  tuck?: string;
  open?: boolean;
  /** Top buttons open. */
  undone?: boolean;
  /** Long sleeves rolled to just below the elbow. */
  rolled?: boolean;
  /** Which buttons of a closed cardigan are open. */
  buttoning?: Buttoning;
  tied?: boolean;
  /** The collar lies open. */
  apart?: boolean;
  front?: PartTuck;
  /** Tucked in below another top. */
  covered?: boolean;
  /** y of a rolled hem. */
  rolledHem?: number;
  belted?: boolean;
  covers?: Cover[];
  /** Color inside a low shoe: sock or skin. */
  foot?: string;
}
