import { panel } from './cloth.ts';
import { crease } from './color.ts';
import { armhole } from './details.ts';
import { at, both, left, path, right } from './geometry.ts';
import { ease } from './measure.ts';
import { dot, line } from './svg.ts';
import { chestEdge, openNeck, torso, tuckedHem } from './torso.ts';
import type { Piece } from './types.ts';

interface Front {
  drop: number;
  pat?: string;
  /** Draw a button band from its outline. */
  band: (d: string) => string;
  /** y of the open buttons. Those near the closed one are left out. */
  buttons: number[];
  color: string;
  radius: number;
}

const cubic = (t: number, [a, b, c, d]: readonly [number, number, number, number]) => {
  const u = 1 - t;
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
};

/** Distance of `chestEdge` from the center at height y. */
function chestEdgeAt(y: number, n: number): number {
  const upper = y < n - 58;
  const heights = upper ? ([150, 178, 206, n - 58] as const) : ([n - 58, n - 34, n - 14, n] as const);
  let low = 0;
  let high = 1;
  for (let i = 0; i < 20; i++) {
    const middle = (low + high) / 2;
    if (cubic(middle, heights) < y) low = middle;
    else high = middle;
  }
  return cubic(low, upper ? [20, 21, 19.5, 15] : [15, 11, 5, 0]);
}

/** Outline of a button band. The right one lies over the left one at the closed button. */
function bandOutline(side: number, n: number, tuck: number): string {
  const x = (v: number) => at(side, v);
  const [inner, outer] = side < 0 ? [0, 9] : [-5, 6];
  return path`${chestEdge(side, n)}L${x(inner)} ${n + 4}V${tuck + 8}H${x(outer)}V${n + 2}
    C${x(13)} ${n - 12} ${x(20)} ${n - 32} ${x(24)} ${n - 56}C${x(28.5)} 206 ${x(30)} 178 ${x(29)} 150Z`;
}

const looseCloth = (n: number, tuck: number, color: string) =>
  both((s) => {
    const x = (v: number) => at(s, v);
    const d = path`M${x(15)} ${n + 4}C${x(26)} ${n - 6} ${x(36)} ${n - 26} ${x(41)} ${n - 52}
      M${x(30)} ${tuck + 2}C${x(33)} ${tuck - 14} ${x(41)} ${tuck - 26} ${x(50)} ${tuck - 32}
      M${x(42)} ${tuck + 2}C${x(44)} ${tuck - 8} ${x(49)} ${tuck - 14} ${x(55)} ${tuck - 17}
      M${x(19)} ${tuck + 2}C${x(20)} ${tuck - 8} ${x(23)} ${tuck - 16} ${x(28)} ${tuck - 22}`;
    return line(d, crease(color), 1.4, 0.55);
  });

/** Draw a tucked top that is open down to its last button. `tuck` is the y of the waistband. */
export function ralphTuck(it: Piece, tuck: number, { drop, pat = it.pat, band, ...button }: Front): string {
  const e = ease(it);
  const n = tuck - 20;
  const pairs = button.buttons
    .filter((y) => y < n - 14)
    .map((y) => {
      const x = chestEdgeAt(y, n) + 4.6;
      const buttonhole = line(`M${right(x)} ${y - 2.4}v4.8`, crease(it.col), 1.3, 0.9);
      return dot(left(x), y, button.radius, button.color) + buttonhole;
    });
  return (
    both((s) => line(chestEdge(s, n, -1), '#0b1020', 5, 0.12)) +
    panel(it, torso(e, openNeck(n), tuckedHem(e, tuck, it.underHalf), { drop }), { pat, inner: armhole(e, it.col) }) +
    both((s) => band(bandOutline(s, n, tuck))) +
    pairs.join('') +
    dot(right(1), n + 9, button.radius, button.color) +
    looseCloth(n, tuck, it.col)
  );
}
