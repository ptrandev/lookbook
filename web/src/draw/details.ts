import { panel, rib } from './cloth.ts';
import { crease, lum, mix } from './color.ts';
import { CENTER, at, beside, both, left, path, repeat, right, through } from './geometry.ts';
import { ease, hem } from './measure.ts';
import { person } from './person.ts';
import { blob, dot, line } from './svg.ts';
import { tuckEdge } from './torso.ts';
import type { PartTuck, Piece, Point } from './types.ts';

export const armhole = (e: number, color: string) =>
  both((s) => {
    const x = (v: number) => at(s, v);
    const d = `M${x(75 + e * 0.6)} 180C${x(62.5 + e)} 200 ${x(57.5 + e)} 222 ${x(57.5 + e)} 246`;
    return line(d, crease(color), 1.5, 0.8);
  });

export const raglan = (e: number, color: string) =>
  both((s) =>
    line(`M${at(s, 27)} 156C${at(s, 40)} 186 ${at(s, 56)} 216 ${at(s, 58.5 + e)} 246`, crease(color), 1.9, 0.8),
  );

/** Shadow under the bust of a curved body. */
export const bust = (color: string) =>
  person.curved
    ? both((s) =>
        line(`M${at(s, 20)} 247C${at(s, 28)} 252 ${at(s, 42)} 249 ${at(s, 50)} 234`, crease(color), 1.6, 0.32),
      )
    : '';

/** Folds from the armholes and above the hem. A front tuck has its own folds above the hem. */
export function folds(it: Piece, tuck: number, e = ease(it)): string {
  const y = tuck || hem(it);
  const side = (s: number) => {
    const x = (v: number) => at(s, v);
    const chest = person.curved ? '' : `M${x(50)} 212C${x(44)} 226 ${x(34)} 232 ${x(26)} 234`;
    const low = it.front ? '' : `M${x(54.5 + e)} ${y - 40}C${x(46)} ${y - 52} ${x(38)} ${y - 58} ${x(30)} ${y - 74}`;
    return line(`M${x(54.5 + e)} 262C${x(44)} 276 ${x(36)} 282 ${x(24)} 284${low}${chest}`, crease(it.col), 1.6, 0.4);
  };
  return both(side) + bust(it.col);
}

/** Folds above the waistband of a full tuck. */
export const gathers = (y: number, color: string) =>
  line(
    path`M${left(40)} ${y + 6}C${left(38)} ${y - 8} ${left(34)} ${y - 16} ${left(28)} ${y - 24}
    M${right(36)} ${y + 6}C${right(35)} ${y - 8} ${right(31)} ${y - 14} ${right(26)} ${y - 22}M${left(16)} ${y + 6}
    L${left(14)} ${y - 14}M${right(18)} ${y + 6}L${right(17)} ${y - 12}`,
    crease(color),
    1.5,
    0.6,
  );

type Pleat = readonly [number, number, number, number, number, number];

/** A strip along the edge of a front or half tuck. It gets thinner toward both ends and the gathered spot. */
function alongEdge(it: Piece, tuck: PartTuck, width: number, side: number): string {
  const edge = tuckEdge(tuck, ease(it), hem(it));
  const last = edge.length - 1;
  const strip = edge.map((point, i): [Point, number] => [
    point,
    width * Math.min(1, i / 2, (last - i) / 2, Math.abs(point[0] - CENTER) / 14),
  ]);
  return `${through(edge)}${through(beside(strip, side).reverse(), 'L')}Z`;
}

/** Folds beside a front tuck: distance from the center and height above the waistband, from the gathered end outward. */
const PLEATS = {
  left: [
    [10, -2, 26, 9, 45, 8],
    [8.5, 0, 21, 21, 40, 31],
    [7, 1, 12, 20, 21, 36],
  ],
  right: [
    [10, -1, 25, 14, 48, 18],
    [8, 1, 16, 23, 30, 37],
    [11, -3, 23, 3, 35, 0],
  ],
} as const;

/** A fold as a thin wedge, wide at the gathered end. */
const pleat = (s: number, y: number, [x1, y1, x2, y2, x3, y3]: Pleat) =>
  path`M${at(s, x1)} ${y - y1}Q${at(s, x2)} ${y - y2} ${at(s, x3)} ${y - y3}
    Q${at(s, x2 - 0.5)} ${y - y2 - 2.2} ${at(s, x1 - 1.5)} ${y - y1 - 1.5}Z`;

/** Folds that spread out from a front or half tuck, and the shade of the cloth that rolls under at its edge. */
export function spread(it: Piece, tuck: PartTuck): string {
  const { y } = tuck;
  const pleats = PLEATS.left.map((p) => pleat(-1, y, p)).join('') + PLEATS.right.map((p) => pleat(1, y, p)).join('');
  return (
    blob(alongEdge(it, tuck, 5, 1), crease(it.col), 'opacity=".22"') + blob(pleats, crease(it.col), 'opacity=".5"')
  );
}

/** Shadow on the bottom. It ends at the corners, which can hang out beside the bottom. */
export const tuckShadow = (it: Piece, tuck: PartTuck) => blob(alongEdge(it, tuck, 6, -1), '#0b1020', 'opacity=".16"');

/** A row of buttons down the center. */
export const buttons = (from: number, to: number, count: number, color: string, radius = 2.1) =>
  repeat(count, (i) => dot(CENTER, from + ((to - from) * i) / (count - 1), radius, color));

export const ribBand = (e: number, hemY: number, height: number, color: string) =>
  rib(
    path`M${left(57.5 + e)} ${hemY - height}C${left(30)} ${hemY - height + 5} ${right(30)} ${hemY - height + 5} ${right(57.5 + e)} ${hemY - height}
    L${right(54.5 + e)} ${hemY + 3}
    C${right(30)} ${hemY + 8} ${left(30)} ${hemY + 8} ${left(54.5 + e)} ${hemY + 3}Z`,
    color,
  );

export function rolledEdge(it: Piece): string {
  const e = ease(it);
  const y = hem(it);
  const shadow = `M${left(54 + e)} ${y - 3}C${left(30)} ${y + 1.5} ${right(30)} ${y + 1.5} ${right(54 + e)} ${y - 3}`;
  return (
    line(shadow, '#0b1020', 5, 0.13) +
    both((s) => {
      const x = (v: number) => at(s, v);
      const d = path`M${x(47 + e)} ${y - 3}C${x(45 + e)} ${y - 12} ${x(41 + e)} ${y - 17} ${x(34 + e)} ${y - 21}
        M${x(25)} ${y}C${x(24)} ${y - 7} ${x(21)} ${y - 12} ${x(17)} ${y - 15}`;
      return line(d, crease(it.col), 1.3, 0.5);
    })
  );
}

export const crewRib = (n: number, color: string, height: number) =>
  rib(
    path`M${left(30.5)} 151C${left(17)} ${n + 7} ${right(17)} ${n + 7} ${right(30.5)} 151L${right(30.5 - height)} 149.5
    C${right(15)} ${n - height} ${left(15)} ${n - height} ${left(30.5 - height)} 149.5Z`,
    color,
  );

export const vRib = (n: number, color: string, height = 6) =>
  both((s) => {
    const x = (v: number) => at(s, v);
    return rib(
      path`M${x(30.5)} 151C${x(22)} ${(151 + n) / 2} ${x(11)} ${n - 12} ${x(0)} ${n + height}V${n - height + 1}
      C${x(7)} ${n - 22} ${x(16)} ${(147 + n) / 2 - 6} ${x(24)} 148.5Z`,
      color,
    );
  });

export const MOCK_NECK = path`M${left(27)} 152C${left(16)} 170 ${right(16)} 170 ${right(27)} 152L${right(22)} 136
  C${right(12)} 146 ${left(12)} 146 ${left(22)} 136Z`;

export function chestPocket(it: Piece, y = 212, width = 29, height = 33): string {
  const d = `M${right(25)} ${y}h${width}v${height - 6}l${-width / 2} 6l${-width / 2} -6z`;
  return (
    panel(it, d, { color: mix(it.col, lum(it.col) < 0.5 ? 0.05 : -0.03) }) +
    line(`M${right(25)} ${y + 5}h${width}`, crease(it.col), 0.9, 0.6)
  );
}
