import { isColor, isNumber, isRecord, numbers, oneOf, pick, within, type Limits } from './checks.ts';
import { lum, mix } from './color.ts';
import { isMark, ownMarks } from './marks.ts';
import { isPattern } from './patterns.ts';
import { KINDS, WORDS, type Kind, type PatternColors, type Piece, type Slot } from './types.ts';

// Agents edit the closet files by hand, so nothing in them can be trusted. Unknown and invalid values are dropped here.
// This is also what keeps file content from injecting markup into the SVG.

const PLAIN = '#c4c4c4';

const COLORS = [
  ...([
    'collar',
    'lining',
    'sleeveCol',
    'zip',
    'trim',
    'btn',
    'rib',
    'ribBand',
    'placket',
    'stitch',
    'stripes',
  ] as const),
  ...(['lace', 'sole', 'tab', 'toe', 'brim', 'metal', 'dial', 'hands', 'second', 'strap', 'sock'] as const),
] as const;

const FLAGS = [
  ...(['long', 'sleeveless', 'pocket', 'hood', 'high', 'ribHem'] as const),
  ...(['crease', 'nohem', 'drape', 'adjust', 'elastic', 'knee'] as const),
] as const;

const NUMBERS = {
  len: [3, 62],
  e: [0, 40],
  rise: [5, 20],
  waist: [12, 26],
  inseam: [8, 42],
  opening: [3, 24],
  width_mm: [20, 120],
  sw: [0.3, 40],
  sg: [1, 80],
  aw: [12, 200],
  ah: [12, 200],
  bq: [1, 5],
  nb: [2, 14],
  ribW: [2, 14],
  ribH: [4, 40],
  v: [180, 320],
  n: [155, 260],
  quilt: [8, 60],
  thick: [3, 24],
  pleat: [0, 2],
} satisfies Record<string, Limits>;

const LEGS = {
  hip: [40, 110],
  th: [40, 120],
  kn: [25, 130],
  ki: [2, 40],
  ho: [20, 140],
  hi: [2, 60],
} satisfies Record<string, Limits>;

type Given = Record<string, unknown>;

const text = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');
const isSlot = (v: unknown): v is Slot => typeof v === 'string' && Object.hasOwn(KINDS, v);

const words = (given: Given) => ({
  neck: oneOf(WORDS.neck, given.neck),
  cut: oneOf(WORDS.cut, given.cut),
  shape: oneOf(WORDS.shape, given.shape),
  shoulder: oneOf(WORDS.shoulder, given.shoulder),
  hem: oneOf(WORDS.hem, given.hem),
  end: oneOf(WORDS.end, given.end),
  cuff: oneOf(WORDS.cuff, given.cuff),
});

function tileSize(v: unknown): readonly [number, number] | undefined {
  const sizes: unknown[] = Array.isArray(v) && v.length === 2 ? v : [];
  const [width, height] = sizes;
  const limits = [4, 400] as const;
  return isNumber(width) && isNumber(height) ? [within(width, limits), within(height, limits)] : undefined;
}

function patternName(v: unknown, hasTile: boolean): string | undefined {
  if (typeof v !== 'string') return undefined;
  return v === '' || isPattern(v) || (hasTile && Object.hasOwn(ownMarks, v)) ? v : undefined;
}

/** Fill in missing pattern colors with shades of the main color. */
function patternColors(color: string, given: unknown): PatternColors {
  const own: unknown[] = Array.isArray(given) ? given : [];
  const dark = lum(color) < 0.4;
  const pickColor = (i: number, onLight: number, onDark: number) => {
    const v = own[i];
    return isColor(v) ? v : mix(color, dark ? onDark : onLight);
  };
  return [
    pickColor(0, -0.38, 0.5),
    pickColor(1, 0.42, -0.45),
    pickColor(2, 0.65, 0.7),
    pickColor(3, -0.55, -0.3),
    pickColor(4, 0.3, 0.6),
  ];
}

/** Watches and glasses have no color of their own: '' lets the drawing pick one. */
function mainColor(slot: Slot, v: unknown): string {
  if (isColor(v)) return v;
  return slot === 'watch' || slot === 'eyewear' ? '' : PLAIN;
}

function details(given: Given): Partial<Piece> {
  const tile = tileSize(given.tile);
  const names = (v: unknown) => (v ? [v].flat().filter(isMark) : undefined);
  return {
    ...pick(given, COLORS, (v) => (isColor(v) ? v : undefined)),
    ...pick(given, FLAGS, (v) => (v ? true : undefined)),
    ...pick(given, ['mark', 'arm'], names),
    ...pick(given, ['pat', 'sleevePat'], (v) => patternName(v, Boolean(tile))),
    ...(tile && { tile }),
    ...(given.fringe ? { fringe: isColor(given.fringe) ? given.fringe : true } : {}),
    ...(Array.isArray(given.welt) && { welt: given.welt.filter(isColor).slice(0, 4) }),
    ...(isRecord(given.sil) && { sil: numbers(given.sil, LEGS) }),
  };
}

function clean(given: Given, slot: Slot): Piece {
  const col = mainColor(slot, given.col);
  const kinds: readonly Kind[] = KINDS[slot];
  const k = oneOf(kinds, given.k) ?? KINDS[slot][0];
  return {
    ...(k === 'gat' && { toe: mix(col, -0.18), lace: mix(col, 0.5) }),
    ...numbers(given, NUMBERS),
    ...words(given),
    ...details(given),
    id: text(given.id),
    name: text(given.name ?? given.id),
    slot,
    layer: text(given.layer),
    k,
    col,
    c: patternColors(col || PLAIN, given.c),
  };
}

/** Validate garments. Items without a known slot are dropped. */
export function garments(items: readonly unknown[]): Piece[] {
  return items.flatMap((given) => (isRecord(given) && isSlot(given.slot) ? [clean(given, given.slot)] : []));
}
