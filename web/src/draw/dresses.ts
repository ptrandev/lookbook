import { panel } from './cloth.ts';
import { crease } from './color.ts';
import { MOCK_NECK, armhole, bust, buttons, chestPocket } from './details.ts';
import { at, both, left, path, right } from './geometry.ts';
import { emblem } from './marks.ts';
import { ease, hasCollar, hasStraps, hem, neckline } from './measure.ts';
import { drapes, dressWidth, skirtEdge } from './skirts.ts';
import { blob, line } from './svg.ts';
import { roundNeck, torso, vNeck } from './torso.ts';
import type { Piece, Width } from './types.ts';

/** y of the waist seam. */
const SEAM = 306;

const hasV = (it: Piece) => it.neck === 'v' || it.shape === 'wrap' || hasCollar(it);

function outline(it: Piece, e: number, bottom: string): string {
  const n = neckline(it);
  if (hasStraps(it)) {
    return path`M${left(31)} 154L${left(43)} 158C${left(45)} 196 ${left(49)} 226 ${left(58.5 + e)} 246${bottom}
      C${right(49)} 226 ${right(45)} 196 ${right(43)} 158L${right(31)} 154
      C${right(27)} 210 ${left(27)} 210 ${left(31)} 154Z`;
  }
  const neck = hasV(it) ? vNeck(n, 27) : roundNeck(n, 27, it.sleeveless ? 15 : 14);
  if (it.sleeveless) {
    return path`M${left(27)} 151C${left(40)} 158 ${left(52)} 162 ${left(63)} 167
      C${left(55)} 196 ${left(53)} 226 ${left(58.5 + e)} 246${bottom}C${right(53)} 226 ${right(55)} 196 ${right(63)} 167
      C${right(52)} 162 ${right(40)} 158 ${right(27)} 151${neck}`;
  }
  return torso(e, neck, bottom, { width: 27, drop: it.shoulder === 'dropped' ? 6 : 1 });
}

const waistSeam = (it: Piece, width: Width) => {
  const half = width(SEAM);
  const d = `M${left(half)} ${SEAM - 1}C${left(20)} ${SEAM + 4} ${right(20)} ${SEAM + 4} ${right(half)} ${SEAM - 1}`;
  return line(d, crease(it.col), 1.5, 0.8);
};

const darts = (it: Piece) =>
  both((s) => line(`M${at(s, 27)} 252C${at(s, 24)} 280 ${at(s, 24)} 320 ${at(s, 30)} 366`, crease(it.col), 1.3, 0.5));

function overlap(it: Piece, n: number, hemY: number): string {
  const stitch = crease(it.col);
  const edge = `M${left(44)} ${SEAM}C${left(38)} ${SEAM + 90} ${left(18)} ${hemY - 90} ${left(8)} ${hemY + 14}`;
  const back = `C${left(12)} ${hemY - 90} ${left(34)} ${SEAM + 90} ${left(44)} ${SEAM}Z`;
  const bodice = `M${left(1)} ${n - 3}C${left(16)} ${n + 28} ${left(32)} ${n + 54} ${left(48)} ${SEAM - 4}`;
  return (
    line(bodice, stitch, 1.7, 0.9) +
    blob(`${edge}L${left(1)} ${hemY + 14}${back}`, '#0b1030', 'opacity=".12"') +
    line(edge, stitch, 1.7, 0.9)
  );
}

function buttonFront(it: Piece, n: number, hemY: number): string {
  const count = it.nb ?? Math.max(6, Math.round((hemY - n) / 34));
  return (
    line(`M${left(7)} 160V${hemY + 14}M${right(7)} 160V${hemY + 14}`, crease(it.col), 1.1, 0.65) +
    buttons(n + 14, hemY - 16, count, it.btn ?? '#fbfaf4', it.bq)
  );
}

function seams(it: Piece, width: Width, hemY: number): string {
  const n = neckline(it);
  if (it.shape === 'wrap') return waistSeam(it, width) + overlap(it, n, hemY);
  const waist = it.shape === 'full' || it.belted ? waistSeam(it, width) : '';
  return (it.shape === 'fitted' ? darts(it) : waist) + (hasCollar(it) ? buttonFront(it, n, hemY) : '');
}

/** Edge of the neckline. Collars are drawn later. */
function neckBinding(it: Piece): string {
  if (hasCollar(it)) return '';
  const n = neckline(it);
  const stitch = (d: string) => line(d, crease(it.col), 1, 0.75);
  if (hasStraps(it)) return stitch(`M${left(34.5)} 155C${left(31)} 214 ${right(31)} 214 ${right(34.5)} 155`);
  if (hasV(it)) {
    return both((s) => {
      const x = (v: number) => at(s, v);
      return stitch(`M${x(30.5)} 152.5C${x(26)} ${(155 + n) / 2} ${x(11)} ${n - 9} ${x(0)} ${n + 5}`);
    });
  }
  if (it.neck === 'mock') return panel(it, MOCK_NECK);
  return stitch(`M${left(30.5)} 152C${left(17)} ${n + 5.5} ${right(17)} ${n + 5.5} ${right(30.5)} 152`);
}

const wrapTie = (it: Piece) =>
  panel(
    it,
    path`M${left(46)} ${SEAM + 2}C${left(50)} ${SEAM + 22} ${left(48)} ${SEAM + 40} ${left(51)} ${SEAM + 58}
    L${left(43)} ${SEAM + 60}C${left(42)} ${SEAM + 40} ${left(43)} ${SEAM + 20} ${left(41)} ${SEAM + 4}Z`,
  ) +
  panel(
    it,
    path`M${left(50)} ${SEAM - 7}C${left(40)} ${SEAM - 11} ${left(36)} ${SEAM - 6} ${left(36)} ${SEAM}
    C${left(37)} ${SEAM + 7} ${left(45)} ${SEAM + 9} ${left(51)} ${SEAM + 5}Z`,
  );

export function dress(it: Piece): string {
  const e = ease(it);
  const hemY = hem(it);
  const width = dressWidth(it);
  const hasSeam = it.belted === true || it.shape === 'fitted' || it.shape === 'full' || it.shape === 'wrap';
  const inner =
    bust(it.col) +
    (it.sleeveless ? '' : armhole(e, it.col)) +
    drapes(it, width, hasSeam ? SEAM : SEAM + 10, hemY) +
    seams(it, width, hemY);
  return (
    panel(it, outline(it, e, skirtEdge(it, width, 246, hemY)), { inner }) +
    neckBinding(it) +
    (it.shape === 'wrap' ? wrapTie(it) : '') +
    (it.pocket ? chestPocket(it) : '') +
    emblem(it)
  );
}
