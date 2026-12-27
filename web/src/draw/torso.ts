import { CENTER, WAIST, at, curve, left, path, right } from './geometry.ts';
import { isKnit } from './measure.ts';
import type { PartTuck, Piece, Point } from './types.ts';

/** The opening below the last closed button of a cardigan. */
export interface Parting {
  from: number;
  gap: number;
}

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

/** Edge of a full tuck from left to right. The cloth has some slack, so it folds over the waistband at the sides. */
export function slackEdge(e: number, y: number): Point[] {
  const corner = 42 + e * 0.6;
  return [
    [left(corner), y + 6],
    [left(33), y + 7],
    [left(19), y + 3.6],
    [left(9), y + 1.8],
    [right(9), y + 1.8],
    [right(17), y + 3.2],
    [right(30), y + 6],
    [right(corner), y + 7.2],
  ];
}

/** `armpit` is the y where the side starts. */
export function tuckedHem(e: number, y: number, covered = false, armpit = 246): string {
  const side = 58.5 + e;
  if (covered) {
    // A layer below another top is narrower at the waist, or it would stick out beside it.
    const [waist, end] = [48 + e, WAIST - 6];
    return path`C${left(waist)} ${y - 42} ${left(waist)} ${y - 18} ${left(end)} ${y + 8}L${right(end)} ${y + 8}
      C${right(waist)} ${y - 18} ${right(waist)} ${y - 42} ${right(side)} ${armpit}`;
  }
  const edge = slackEdge(e, y);
  const [startX, startY] = edge[0] ?? [left(side), y];
  const endY = edge.at(-1)?.[1] ?? y;
  return path`C${left(side - 3)} ${y - 50} ${left(side - 0.5)} ${y - 32} ${left(side - 2)} ${y - 16}
    C${left(side - 3.5)} ${y - 2} ${left(side - 9)} ${startY} ${startX} ${startY}${curve(edge)}
    C${right(side - 9)} ${endY} ${right(side - 3.5)} ${y - 1} ${right(side - 2)} ${y - 15}
    C${right(side - 0.5)} ${y - 32} ${right(side - 3)} ${y - 50} ${right(side)} ${armpit}`;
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

/** Hem of a front that is buttoned down to y = `from` and parts below it. `gap` is half the opening at the hem. */
function partedHem(e: number, y: number, { from, gap }: Parting): string {
  const half = (s: number) => [`${at(s, 56 + e)} ${y}`, `${at(s, gap)} ${y + 3}`] as const;
  const [[outerLeft, innerLeft], [outerRight, innerRight]] = [half(-1), half(1)];
  return path`C${left(52 + e)} 292 ${left(51.5 + e)} ${y - 46} ${outerLeft}
    C${left(48)} ${y + 3} ${left(gap + 14)} ${y + 4} ${innerLeft}
    C${left(gap)} ${y - (y - from) * 0.35} ${left(2)} ${from + (y - from) * 0.3} 180 ${from}
    C${right(2)} ${from + (y - from) * 0.3} ${right(gap)} ${y - (y - from) * 0.35} ${innerRight}
    C${right(gap + 14)} ${y + 4} ${right(48)} ${y + 3} ${outerRight}
    C${right(51.5 + e)} ${y - 46} ${right(52 + e)} 292 ${right(58.5 + e)} 246`;
}

/** Pick the hem for how the top is worn. `tuck` is the y of the waistband for a full tuck. */
export function hemEdge(it: Piece, e: number, y: number, tuck: number, curved = false, parting?: Parting): string {
  if (parting) return partedHem(e, y, parting);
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
