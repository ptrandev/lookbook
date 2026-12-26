import { WAIST, at, left, path, right } from './geometry.ts';
import type { PartTuck, Piece } from './types.ts';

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

const hangsLeft = (e: number, y: number) => `C${left(52 + e)} 292 ${left(52 + e)} ${y - 46} ${left(57 + e)} ${y}`;
const hangsRight = (e: number, y: number) => `C${right(52 + e)} ${y - 46} ${right(52 + e)} 292 ${right(58.5 + e)} 246`;
const tucksRight = (e: number, y: number) =>
  `C${right(58.5 + e)} ${y - 20} ${right(57.5 + e)} ${y - 42} ${right(58.5 + e)} 246`;

/** Below a half tuck, the right side has to end as high as the layer on top, or it would stick out. */
export function tuckedHem(e: number, y: number, underHalf = false): string {
  const rightSide = underHalf
    ? `L${right(WAIST)} ${y}${tucksRight(e, y)}`
    : path`L${right(WAIST)} ${y + 8}
      C${right(58.5 + e)} ${y - 18} ${right(57.5 + e)} ${y - 42} ${right(58.5 + e)} 246`;
  return `C${left(57.5 + e)} ${y - 42} ${left(58.5 + e)} ${y - 18} ${left(WAIST)} ${y + 8}${rightSide}`;
}

const halfTuck = (e: number, hem: number, y: number) =>
  path`${hangsLeft(e, hem)}C${left(44)} ${hem + 5} ${left(22)} ${hem + 5} ${left(12)} ${hem - 2}
    C${left(9)} ${hem - 26} ${left(8)} ${y + 24} ${right(3)} ${y + 3}
    C${right(20)} ${y + 4} ${right(36)} ${y + 2} ${right(WAIST)} ${y}${tucksRight(e, y)}`;

const halfTuckOverSkirt = (e: number, hem: number, y: number) =>
  path`${hangsLeft(e, hem)}C${left(50)} ${hem + 5} ${left(40)} ${hem + 3} ${left(31)} ${hem - 8}
    C${left(20)} ${hem - 24} ${left(8)} ${y + 20} ${right(14)} ${y + 3}
    C${right(26)} ${y + 4} ${right(38)} ${y + 2} ${right(WAIST)} ${y}${tucksRight(e, y)}`;

const frontTuck = (e: number, hem: number, y: number) =>
  path`${hangsLeft(e, hem)}C${left(52)} ${hem + 4} ${left(42)} ${hem + 4} ${left(34)} ${hem - 3}
    C${left(33)} ${hem - 30} ${left(27)} ${y + 22} ${left(15)} ${y + 3}
    C${left(8)} ${y + 5} ${right(8)} ${y + 5} ${right(15)} ${y + 3}
    C${right(27)} ${y + 22} ${right(33)} ${hem - 30} ${right(34)} ${hem - 3}
    C${right(42)} ${hem + 4} ${right(52)} ${hem + 4} ${right(57 + e)} ${hem}${hangsRight(e, hem)}`;

const frontTuckOverSkirt = (e: number, hem: number, y: number) =>
  path`${hangsLeft(e, hem)}C${left(54)} ${hem + 4} ${left(48)} ${hem + 3} ${left(42)} ${hem - 7}
    C${left(36)} ${hem - 30} ${left(30)} ${y + 20} ${left(17)} ${y + 3}
    C${left(8)} ${y + 5} ${right(8)} ${y + 5} ${right(17)} ${y + 3}
    C${right(30)} ${y + 20} ${right(36)} ${hem - 30} ${right(42)} ${hem - 7}
    C${right(48)} ${hem + 3} ${right(54)} ${hem + 4} ${right(57 + e)} ${hem}${hangsRight(e, hem)}`;

function partTuckedHem(e: number, y: number, { style, soft, y: waist }: PartTuck): string {
  if (style === 'half') return (soft ? halfTuckOverSkirt : halfTuck)(e, y, waist);
  return (soft ? frontTuckOverSkirt : frontTuck)(e, y, waist);
}

/** Pick the hem for how the top is worn. `tuck` is the y of the waistband for a full tuck. */
export function hemEdge(it: Piece, e: number, y: number, tuck: number, curved = false): string {
  if (it.front) return partTuckedHem(e, y, it.front);
  if (tuck) return tuckedHem(e, tuck, it.underHalf);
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
