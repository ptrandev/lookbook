import { CENTER, WAIST, at, curve, left, path, right } from './geometry.ts';
import { isKnit } from './measure.ts';
import type { PartTuck, Piece, Point } from './types.ts';

/** Edge of a shirt that is open down to y = n: a long, narrow V. `offset` moves it away from the center. */
export function chestEdge(side: number, n: number, offset = 0, command = 'M'): string {
  const x = (v: number) => at(side, v + offset);
  return path`${command}${x(20)} 150C${x(21)} 178 ${x(19.5)} 206 ${x(15)} ${n - 58}
    C${x(11)} ${n - 34} ${x(5)} ${n - 14} ${x(0)} ${n}`;
}

// Necklines run from the right shoulder to the left one.
export const roundNeck = (n: number, width: number, curve = 14) =>
  `C${right(curve)} ${n} ${left(curve)} ${n} ${left(width)} 151Z`;
export const vNeck = (n: number, width: number) =>
  path`C${right(width - 5)} ${(151 + n) / 2} ${right(9)} ${n - 14} 180 ${n}
    C${left(9)} ${n - 14} ${left(width - 5)} ${(151 + n) / 2} ${left(width)} 151Z`;
export const openNeck = (n: number) =>
  path`${chestEdge(1, n, 0, 'L')}C${left(5)} ${n - 14} ${left(11)} ${n - 34} ${left(15)} ${n - 58}
    C${left(19.5)} 206 ${left(21)} 178 ${left(20)} 150Z`;

// Hems run from the left armpit to the right one.
const straightHem = (e: number, y: number) =>
  path`C${left(52 + e)} 292 ${left(51.5 + e)} ${y - 46} ${left(56 + e)} ${y}
    C${left(30)} ${y + 5} ${right(30)} ${y + 5} ${right(56 + e)} ${y}
    C${right(51.5 + e)} ${y - 46} ${right(52 + e)} 292 ${right(58.5 + e)} 246`;

const curvedHem = (e: number, y: number) =>
  path`C${left(52 + e)} 292 ${left(51.5 + e)} ${y - 66} ${left(56 + e)} ${y - 27}
    C${left(48 + e * 0.6)} ${y - 16} ${left(42)} ${y} ${left(22)} ${y}L${right(22)} ${y}
    C${right(42)} ${y} ${right(48 + e * 0.6)} ${y - 16} ${right(56 + e)} ${y - 27}
    C${right(51.5 + e)} ${y - 66} ${right(52 + e)} 292 ${right(58.5 + e)} 246`;

/** A layer below another top is narrower at the waist, or it would stick out beside it. */
export function tuckedHem(e: number, y: number, covered = false): string {
  const [upper, lower, end] = covered ? [48 + e, 48 + e, WAIST - 6] : [57.5 + e, 58.5 + e, WAIST];
  return path`C${left(upper)} ${y - 42} ${left(lower)} ${y - 18} ${left(end)} ${y + 8}L${right(end)} ${y + 8}
    C${right(lower)} ${y - 18} ${right(upper)} ${y - 42} ${right(58.5 + e)} 246`;
}

/** How far the edge of a front tuck hangs below the waistband, `x` from the center. Photos use the same curve. */
function billow(x: number): number {
  const inches = Math.max(0, x - 7) / 10;
  return 1 + 18 * (1 - Math.exp(-((inches / 2.1) ** 1.4))) + inches;
}

/** Right half of the edge of a front tuck, from the center outward. A short top hangs down less. */
function tuckedSide(e: number, hem: number, y: number): Point[] {
  const corner = 46 + e;
  const scale = Math.min(1, Math.max(0.3, (hem - y) / billow(corner)));
  return [0, 6, corner * 0.3, corner * 0.5, corner * 0.75, corner].map((x) => [right(x), y + scale * billow(x)]);
}

/** Edge of the side that hangs out in a half tuck, from its hem up to the gathered spot. */
function looseSide(hem: number, y: number): Point[] {
  const drop = hem - y - 9;
  return [1, 0.72, 0.45, 0.22, 0.06].map((part) => {
    const below = part * drop;
    return [left(5 + 14 * (1 - Math.exp(-below / 25))), y + 1 + below];
  });
}

/** Edge of a front or half tuck from left to right, without the rounded corners. */
export function tuckEdge({ style, y }: PartTuck, e: number, hem: number): Point[] {
  const side = tuckedSide(e, hem, y);
  const other =
    style === 'half' ? looseSide(hem, y) : side.map(([x, below]): Point => [2 * CENTER - x, below]).reverse();
  return [...other, ...side.slice(style === 'half' ? 0 : 1)];
}

/** The cloth is gathered behind the button of the trousers and hangs over the waistband at the sides. */
function partTuckedHem(it: Piece, tuck: PartTuck, e: number, hem: number): string {
  const { y } = tuck;
  const bulge = isKnit(it) ? 3.5 : 1;
  const edge = tuckEdge(tuck, e, hem);
  const [x, start] = edge[0] ?? [CENTER, y];
  const low = edge.at(-1)?.[1] ?? y;
  const side = 58 + e + bulge;
  const round = 11 + bulge;
  const leftSide =
    tuck.style === 'half'
      ? path`C${left(58 + e)} 292 ${left(57.5 + e)} ${hem - 46} ${left(57 + e)} ${hem}C${left(48)} ${hem + 4} ${x - 12} ${hem + 5} ${x - 4} ${hem + 1}
        C${x - 1} ${hem} ${x - 0.5} ${start + 4} ${x} ${start}`
      : path`C${left(57 + e)} 282 ${left(side)} ${y - 34} ${left(side)} ${low - round}
        C${left(side)} ${low - 3} ${left(53 + e)} ${low + 1.5} ${x} ${low}`;
  return path`${leftSide}${curve(edge)}
    C${right(53 + e)} ${low + 1.5} ${right(side)} ${low - 3} ${right(side)} ${low - round}
    C${right(side)} ${y - 34} ${right(57 + e)} 282 ${right(58.5 + e)} 246`;
}

/** Pick the hem for how the top is worn. `tuck` is the y of the waistband for a full tuck. */
export function hemEdge(it: Piece, e: number, y: number, tuck: number, curved = false): string {
  if (it.front) return partTuckedHem(it, it.front, e, y);
  if (tuck) return tuckedHem(e, tuck, it.covered);
  return (curved ? curvedHem : straightHem)(e, y);
}

/** Outline of a closed top with sleeves. `drop` lowers the shoulder seam. */
export function torso(e: number, neck: string, hem: string, { width = 24, drop = 0 } = {}): string {
  const shoulder = (s: number) => `${at(s, 58.5 + e)} 166`;
  const seam = (s: number) => `${at(s, 77 + e * 0.6)} ${180 + drop}`;
  return path`M${left(width)} 151C${left(44)} 160 ${shoulder(-1)} ${seam(-1)}
    C${left(72 + e * 0.6)} 206 ${left(61.5 + e)} 226 ${left(58.5 + e)} 246${hem}
    C${right(61.5 + e)} 226 ${right(72 + e * 0.6)} 206 ${seam(1)}
    C${shoulder(1)} ${right(44)} 160 ${right(width)} 151${neck}`;
}
