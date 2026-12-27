import { panel } from './cloth.ts';
import { STEEL, crease } from './color.ts';
import { buttons } from './details.ts';
import { CENTER, WAIST, along, at, both, curve, fixed, left, path, ramp, repeat, right, through } from './geometry.ts';
import { ease, hem, waistY } from './measure.ts';
import { blob, dot, line } from './svg.ts';
import type { Cover, Piece, Point, Width, Word } from './types.ts';
import { underBand, waistband } from './waistband.ts';

/** Half width at the hips, and growth per unit of length below them. */
const FLARE: Record<Word<'shape'>, readonly [hip: number, growth: number]> = {
  pencil: [63, -0.05],
  straight: [64, 0.01],
  'a-line': [67, 0.16],
  pleated: [65, 0.13],
  full: [77, 0.19],
  fitted: [62, -0.045],
  wrap: [66, 0.1],
};
const flareOf = (it: Piece) => FLARE[it.shape ?? 'straight'];

export const skirtHem = (it: Piece) => waistY(it) + (it.len ?? 23) * 10;

/** Growth of the half width from the hips at y0 down to y. Long skirts flare less, to stay inside the picture. */
function growth(it: Piece, y: number, y0: number): number {
  const [hip, rate] = flareOf(it);
  const length = (it.k === 'dress' ? hem(it) : skirtHem(it)) - y0;
  const below = Math.max(0, y - y0);
  if (rate > 0) return below * Math.min(rate, (130 - hip) / Math.max(1, length));
  // Narrow skirts widen again near the floor, to leave room for boots.
  return Math.max(below * rate, -8 + 9 * ramp(y, 500, 690));
}

/** Limit the width where a layer on top holds the cloth in. */
const heldBy =
  (width: (y: number) => number, covers: Cover[] = []): Width =>
  (y, side = 1) =>
    Math.min(
      width(y),
      ...covers.filter((c) => side < 0 || !c.leftOnly).map((c) => c.half + Math.max(0, y - c.hem) * 0.6),
    );

export function skirtWidth(it: Piece): Width {
  const top = waistY(it);
  const hips = top + 72;
  const [hip] = flareOf(it);
  const waist = WAIST - 3;
  return heldBy((y) => {
    if (y >= hips) return hip + growth(it, y, hips);
    return waist + (hip - WAIST + 3) * Math.sin((((y - top) / 72) * Math.PI) / 2);
  }, it.covers);
}

function dressSizes(it: Piece): { waist: number; hips: number } {
  const e = ease(it);
  const close = Math.min(e, 4) / 2;
  const [hip] = flareOf(it);
  switch (it.shape) {
    case 'fitted':
    case 'wrap':
      return { waist: 50 + close, hips: hip + close };
    case 'full':
      return { waist: 50 + close, hips: hip };
    case 'a-line':
      return { waist: 57 + e * 0.6, hips: hip + e * 0.6 };
    default:
      return { waist: 59 + e * 0.8, hips: hip + e * 0.6 };
  }
}

export function dressWidth(it: Piece): Width {
  const { waist, hips } = dressSizes(it);
  const width = along([246, 58.5 + ease(it)], [306, it.belted ? 50 : waist], [388, hips]);
  return heldBy((y) => width(y) + growth(it, y, 388), it.covers);
}

/** Depth of the curve of a hem. */
const sag = (width: Width, hemY: number) => 4 + width(hemY) * 0.06;

function hemCurve(width: Width, hemY: number, shape: Piece['shape']): string {
  const half = width(hemY);
  const depth = sag(width, hemY);
  const low = (x: number) => hemY + depth * (1 - (x / half) ** 2);
  const place = (i: number, count: number) => -half + (2 * half * i) / count;
  if (shape === 'pleated') {
    return repeat(14, (n) => {
      const x = place(n + 1, 14);
      const fold = place(n + 1 - 0.22, 14);
      const end = low(x) - (n < 13 ? 1.5 : 0);
      return `L${fixed(CENTER + fold)} ${fixed(low(fold) + 2.5)}L${fixed(CENTER + x)} ${fixed(end)}`;
    });
  }
  if (shape === 'full') {
    return repeat(7, (n) => {
      const x = place(n + 1, 7);
      const wave = place(n + 1 - 0.5, 7);
      return `Q${fixed(CENTER + wave)} ${fixed(low(wave) + 8)} ${fixed(CENTER + x)} ${fixed(low(x))}`;
    });
  }
  const y = fixed(hemY + depth * 1.3);
  return `C${left(half * 0.5)} ${y} ${right(half * 0.5)} ${y} ${fixed(right(half))} ${hemY}`;
}

/** Outline from y0 on the left, around the hem, and back up on the right. */
export function skirtEdge(it: Piece, width: Width, y0: number, hemY: number): string {
  const count = Math.max(3, Math.round((hemY - y0) / 34));
  const heights = Array.from({ length: count + 1 }, (_, i) => y0 + ((hemY - y0) * i) / count);
  const leftSide = heights.map((y): Point => [CENTER - width(y, -1), y]);
  const rightSide = heights.map((y): Point => [CENTER + width(y), y]).reverse();
  return curve(leftSide) + hemCurve(width, hemY, it.shape) + curve(rightSide);
}

/** A fold from y = `from` to `to` that stays at the same share of the width, -1 to 1. */
function fall(width: Width, share: number, from: number, to: number): string {
  return through(
    [0, 0.33, 0.66, 1].map((t): Point => {
      const y = from + (to - from) * t;
      return [CENTER + share * width(y, Math.sign(share)), y];
    }),
  );
}

interface Cloth {
  width: Width;
  /** Start and end of the folds. */
  from: number;
  to: number;
  stitch: string;
  /** y of the hem at a share of the width. */
  low: (share: number) => number;
}

function pleats({ width, from, to, stitch, low }: Cloth): string {
  return repeat(13, (i) => {
    const share = -1 + (2 * (i + 1)) / 14;
    const inner = share - 0.055;
    const back = [1, 0.66, 0.33, 0].map((t): Point => {
      const y = from + (low(share) - from) * t;
      return [CENTER + share * width(y), y];
    });
    const corner = `L${fixed(CENTER + share * width(to))} ${fixed(low(share))}`;
    const shadow = `${fall(width, inner, from, low(inner))}${corner}${curve(back)}Z`;
    return blob(shadow, '#0b1030', 'opacity=".13"') + line(fall(width, share, from, low(share)), stitch, 1.3, 0.75);
  });
}

function gatheredFolds({ width, from, to, stitch, low }: Cloth): string {
  const folds = [-0.72, -0.43, -0.14, 0.14, 0.43, 0.72].map((share, i) => {
    const corner = `L${fixed(CENTER + (share + 0.11) * width(to))} ${fixed(low(share))}Z`;
    return (
      line(fall(width, share, from + (i % 2 ? 6 : 0), low(share)), stitch, 1.8, 0.6) +
      blob(fall(width, share, from + 30, low(share)) + corner, '#0b1030', 'opacity=".12"')
    );
  });
  const gathers = [-0.85, -0.6, -0.3, 0, 0.3, 0.6, 0.85].map((share, i) =>
    fall(width, share, from, from + 26 + ((i * 7) % 18)),
  );
  return folds.join('') + line(gathers.join(''), stitch, 1.4, 0.55);
}

const softFolds = ({ width, from, stitch, low }: Cloth, wrap: boolean) =>
  (wrap ? [-0.7, -0.35, 0.3, 0.7] : [-0.6, -0.2, 0.25, 0.62])
    .map((share, i) =>
      wrap
        ? line(fall(width, share, from + 60 + (i % 2) * 22, low(share) - 6), stitch, 1.5, 0.38)
        : line(fall(width, share, from + 70 + (i % 2) * 26, low(share) - 4), stitch, 1.6, 0.4),
    )
    .join('');

function narrowFolds(it: Piece, { width, from, to, stitch }: Cloth): string {
  const hips = path`M${left(width(from + 66) - 3)} ${from + 66}
    C${left(40)} ${from + 74} ${left(28)} ${from + 74} ${left(16)} ${from + 69}
    M${right(width(from + 90) - 3)} ${from + 88}
    C${right(44)} ${from + 96} ${right(32)} ${from + 95} ${right(22)} ${from + 90}`;
  const drapes = fall(width, -0.55, from + 110, to - 8) + fall(width, 0.5, from + 130, to - 8);
  const slit = to - from > 200 ? line(`M${right(34)} ${to - 58}V${to + 9}`, stitch, 1.7, 0.85) : '';
  return line(hips, stitch, 1.5, 0.38) + (it.shape === 'straight' ? line(drapes, stitch, 1.5, 0.3) : slit);
}

function folds(it: Piece, cloth: Cloth): string {
  switch (it.shape) {
    case 'pleated':
      return pleats(cloth);
    case 'full':
      return gatheredFolds(cloth);
    case 'a-line':
    case 'wrap':
      return softFolds(cloth, it.shape === 'wrap');
    default:
      return narrowFolds(it, cloth);
  }
}

function hemStitch(it: Piece, width: Width, hemY: number): string {
  if (it.shape === 'pleated' || it.shape === 'full') return '';
  const half = width(hemY);
  const y = hemY - 7;
  const low = y + sag(width, hemY) * 1.3;
  const d = `M${left(half - 1)} ${y}C${left(half * 0.5)} ${low} ${right(half * 0.5)} ${low} ${right(half - 1)} ${y}`;
  return line(d, it.stitch ?? crease(it.col), 1, 0.6);
}

/** Folds from y = `from` down, and the stitches of the hem. */
export function drapes(it: Piece, width: Width, from: number, to: number): string {
  const depth = sag(width, to);
  const low = (share: number) => to + depth * (1 - share * share) - 1;
  return folds(it, { width, from, to, stitch: crease(it.col), low }) + hemStitch(it, width, to);
}

function pockets(it: Piece, y: (v: number) => number): string {
  const jeans = it.pat === 'denim';
  if (!jeans && !it.pocket) return '';
  return both((s) => {
    const x = (v: number) => at(s, v);
    return jeans
      ? line(
          `M${x(19)} ${y(14)}C${x(21)} ${y(33)} ${x(38)} ${y(38)} ${x(58)} ${y(33)}`,
          it.stitch ?? crease(it.col),
          1.6,
          1,
        )
      : line(`M${x(45)} ${y(14)}C${x(48)} ${y(32)} ${x(55)} ${y(46)} ${x(59)} ${y(60)}`, crease(it.col), 1.9, 0.9);
  });
}

function closure(it: Piece, y: (v: number) => number, hemY: number): string {
  if (it.btn) {
    const count = it.nb ?? Math.max(4, Math.round((hemY - y(0)) / 38));
    return (
      line(`M${left(7)} ${y(12)}V${hemY + 14}`, crease(it.col), 1.2, 0.75) +
      buttons(y(26), hemY - 14, count, it.btn, 2.4)
    );
  }
  if (it.pat !== 'denim') return '';
  const fly = `M180 ${y(14)}V${y(78)}M${right(9)} ${y(14)}C${right(9)} ${y(50)} ${right(8)} ${y(66)} 180 ${y(76)}`;
  return line(fly, it.stitch ?? crease(it.col), 1.4, 0.8);
}

export function skirt(it: Piece): string {
  const top = waistY(it);
  const y = (v: number) => top + v;
  const hemY = skirtHem(it);
  const width = skirtWidth(it);
  const jeans = it.pat === 'denim';
  const darts = both((s) => line(`M${at(s, 24)} ${y(14)}L${at(s, 27)} ${y(44)}`, crease(it.col), 1.4, 0.6));
  const inner =
    drapes(it, width, y(12), hemY) + (it.shape === 'pencil' ? darts : '') + pockets(it, y) + closure(it, y, hemY);
  const hasButton = !it.elastic && (Boolean(it.btn) || jeans);
  return (
    panel(it, `M${left(WAIST - 3)} ${top}${skirtEdge(it, width, top, hemY)}${underBand(top)}Z`, { inner }) +
    waistband(it, top, jeans) +
    (hasButton ? dot(CENTER, y(8.5), 2.7, it.btn ?? STEEL) : '')
  );
}
