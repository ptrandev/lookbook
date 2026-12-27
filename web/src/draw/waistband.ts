import { panel, shape } from './cloth.ts';
import { STEEL, crease, lum, mix } from './color.ts';
import { CENTER, WAIST, left, path, right } from './geometry.ts';
import { blob, dashed, line, outlined } from './svg.ts';
import type { Piece } from './types.ts';

/**
 * Top edge of the cloth below a waistband, from the right corner to the left one. It sags more than the waistband,
 * so nothing shows above the band that could look like its back.
 */
export const underBand = (top: number) => `C${right(20)} ${top + 9} ${left(20)} ${top + 9} ${left(WAIST - 3)} ${top}`;

export function waistband(it: Piece, top: number, loops: boolean): string {
  const half = WAIST - 3;
  const y = (v: number) => top + v;
  const loop = (x: number) =>
    blob(
      `M${CENTER + x - 2} ${y(-2)}h4v19h-4z`,
      mix(it.col, lum(it.col) < 0.25 ? 0.1 : -0.1),
      outlined(crease(it.col), '.7'),
    );
  return panel(
    it,
    path`M${left(half)} ${y(-1)}C${left(20)} ${y(3)} ${right(20)} ${y(3)} ${right(half)} ${y(-1)}
    L${right(half + 2)} ${y(13)}C${right(20)} ${y(18)} ${left(20)} ${y(18)} ${left(half + 2)} ${y(13)}Z`,
    { pat: it.elastic ? 'rib' : it.pat, inner: loops ? [-34, -15, 15, 34].map(loop).join('') : '' },
  );
}

export function belt(it: Piece, top: number): string {
  const y = (v: number) => top + v;
  const metal = it.metal ?? STEEL;
  const metalEdge = it.metal ? '#6b5118' : '#5f666e';
  const arc = (half: number, v: number) =>
    `M${left(half)} ${y(v)}C${left(20)} ${y(v + 4)} ${right(20)} ${y(v + 4)} ${right(half)} ${y(v)}`;
  const strap = path`${arc(WAIST - 2, -1.4)}
    L${right(WAIST - 1)} ${y(12)}C${right(20)} ${y(16)} ${left(20)} ${y(16)} ${left(WAIST - 1)} ${y(12)}Z`;
  const stitches = line(
    arc(WAIST, 2.5) + arc(WAIST, 10),
    mix(it.col, lum(it.col) < 0.3 ? 0.3 : -0.3),
    0.7,
    0.7,
    dashed('1.6 1.2'),
  );
  const buckle = `M${left(9)} ${y(3.2)}h17v12.8h-17z`;
  return (
    shape(strap, it.col, { inner: stitches }) +
    `<path d="${buckle}" fill="${mix(it.col, 0.06)}" ${outlined(metalEdge, 3.4)} stroke-linejoin="round"/>` +
    `<path d="${buckle}" fill="none" ${outlined(metal, 2.1)} stroke-linejoin="round"/>` +
    line(`M${left(8)} ${y(9.6)}h7`, metal, 1.8, 1) +
    blob(`M${right(13)} ${y(2)}h3.5v13.5h-3.5z`, it.metal ? it.col : metal, outlined(metalEdge, '.7'))
  );
}
