import { panel } from './cloth.ts';
import { mix } from './color.ts';
import { at, both, left, path, right } from './geometry.ts';
import { hasCollar, hasStraps, isJacket } from './measure.ts';
import { blob, dot, newId } from './svg.ts';
import type { Piece, Point } from './types.ts';

interface Ring {
  /** Half width at the shoulder. */
  width: number;
  /** y at the back of the neck. */
  top: number;
  height: number;
  color?: string;
  pat?: string | undefined;
}

const collarPattern = (it: Piece) => (it.collar ? '' : it.pat);

function jacketRing(it: Piece): Ring {
  if (it.k === 'bomber') return { width: 27, top: 127, height: 7, color: it.trim ?? it.col, pat: 'rib' };
  if (it.k === 'puffer' || it.k === 'parka') return { width: 28, top: 119, height: 5, pat: '' };
  if (it.k === 'blazer') return { width: 27, top: 136, height: 6, color: mix(it.col, 0.04) };
  return { width: 27, top: 128, height: 7, color: it.collar ?? mix(it.col, 0.05) };
}

function neckRing(it: Piece): Ring {
  if (isJacket(it)) return jacketRing(it);
  if (hasCollar(it)) {
    const camp = it.neck === 'camp';
    const color = mix(it.collar ?? it.col, -0.12);
    return { width: 23, top: camp ? 134 : 130, height: camp ? 4 : 6, color, pat: collarPattern(it) };
  }
  if (it.k === 'dress')
    return it.neck === 'mock' ? { width: 24, top: 128, height: 5 } : { width: 27, top: 141, height: 4 };
  if (it.neck === 'mock') return { width: 24, top: 128, height: 5, pat: 'rib' };
  return { width: 30.5, top: 138, height: it.neck === 'v' ? 5 : 6, color: it.rib ?? it.col, pat: 'rib' };
}

/**
 * Draw the part of the neckline behind the neck.
 * With `cutOut`, the inside is transparent, so a garment drawn below shows through.
 */
export function nape(it: Piece, cutOut: boolean): string {
  if (it.k === 'tank' || hasStraps(it)) return '';
  const { width, top, height, ...look } = neckRing(it);
  const arc = (w: number, arcTop: number, y: number, bend: number, middle: number) =>
    `M${left(w)} ${y}C${left(bend)} ${middle} ${left(16)} ${arcTop} 180 ${arcTop}` +
    `C${right(16)} ${arcTop} ${right(bend)} ${middle} ${right(w)} ${y}Z`;
  const band = panel(it, arc(width, top, 153, width - 3, top + 6), look);
  const inner = arc(width - height, top + height, 154, width - height - 2, top + height + 5);
  const id = newId('c');
  if (!cutOut) return band + blob(inner, mix(it.col, -0.42));
  const mask = `<path d="M0 0H360V360H0Z" fill="#fff"/><path d="${inner}"/>`;
  return `<mask id="${id}">${mask}</mask><g mask="url(#${id})">${band}</g>`;
}

/** A flat collar with a notch and no band. */
const campCollar = (it: Piece) =>
  both((s) => {
    const x = (v: number) => at(s, v);
    const look = { color: it.collar ?? it.col, pat: collarPattern(it) };
    const lapel = it.apart
      ? `M${x(21)} 163L${x(32)} 177L${x(41)} 191C${x(36)} 200 ${x(29)} 208 ${x(21)} 215Z`
      : path`M${x(14.5)} 161L${x(28)} 176L${x(37)} 190C${x(27)} 198 ${x(12)} 204 ${x(0)} 207
        C${x(5)} 193 ${x(10)} 176 ${x(14.5)} 161Z`;
    const fold = it.apart ? `M${x(21)} 163L${x(20)} 139` : `M${x(14.5)} 161C${x(17.5)} 155 ${x(20)} 150 ${x(20)} 139`;
    const corner = it.apart ? `${x(45)} 181L${x(32)} 177` : `${x(41)} 181L${x(28)} 176`;
    const leaf = `${fold}C${x(27)} 141 ${x(42)} 150 ${x(47)} 164L${corner}Z`;
    return panel(it, lapel, look) + panel(it, leaf, look);
  });

const TIPS: Partial<Record<NonNullable<Piece['neck']>, Point>> = {
  spread: [34, 187],
  point: [21, 196],
  'button-down': [23, 193],
  polo: [28, 190],
};

/** Where the fold ends at the front, and how far the tip moves outward. */
function collarFront(it: Piece): { fold: Point; spread: number } {
  if (it.apart) return { fold: [21, 181], spread: 13 };
  if (it.undone) return { fold: it.tied ? [3, 163] : [15, 179], spread: 8 };
  if (it.tied) return { fold: [3, 163], spread: 3 };
  return { fold: it.neck === 'polo' ? [7, 176] : [6, 171], spread: 0 };
}

/** Draw the front of a collar: the band inside the fold, then the leaf from the neck to the tip. */
export function collar(it: Piece): string {
  if (it.neck === 'camp') return campCollar(it);
  const tip = it.neck && TIPS[it.neck];
  if (!tip) return '';
  const { fold, spread } = collarFront(it);
  const color = it.collar ?? it.col;
  const pat = collarPattern(it);
  const [tipX, tipY] = [tip[0] + spread, tip[1]];
  const [foldX, foldY] = fold;
  const wide = it.apart ? 45 : 41;
  const top = it.neck === 'polo' ? 138.5 : 136.5;
  return both((s) => {
    const x = (v: number) => at(s, v);
    const start = it.apart
      ? `M${x(foldX)} ${foldY}C${x(22)} 168 ${x(21)} 154 ${x(20)} ${top}`
      : `M${x(foldX)} ${foldY}C${x(foldX + 7)} ${foldY - 8} ${x(20)} 156 ${x(20)} ${top}`;
    const bandEnd = it.undone ? `${x(foldX)} ${foldY}` : `${x(Math.max(0, foldX - 6))} ${foldY + 4}`;
    const bandEdge = it.apart
      ? `C${x(19)} 156 ${x(19.5)} 168 ${x(18)} 180`
      : `C${x(16.5)} 156 ${x(foldX + 2)} ${foldY - 7} ${bandEnd}`;
    const band = () => panel(it, `${start}L${x(19)} 146${bandEdge}Z`, { color: mix(color, -0.16), pat });
    const leaf = path`${start}C${x(27)} ${top + 2} ${x(wide - 4)} 148 ${x(wide)} 161
      C${x(wide - 1)} 171 ${x((wide + tipX) / 2 + 1)} ${(tipY + 172) / 2 + 3} ${x(tipX)} ${tipY}Z`;
    return (
      (it.tied ? '' : band()) +
      panel(it, leaf, { color, pat }) +
      (it.neck === 'button-down' ? dot(x(tipX + 0.6), tipY - 6, 1.6, it.btn ?? '#fbfaf4') : '')
    );
  });
}

/** The inside of the back, visible through an open front. */
export function insideBack(it: Piece, e: number, hemY: number): string {
  const x = 58.5 + e;
  const d = path`M${left(30)} 148L${left(70)} 190L${left(x - 4)} ${hemY - 8}
    C${left(30)} ${hemY - 2} ${right(30)} ${hemY - 2} ${right(x - 4)} ${hemY - 8}L${right(70)} 190L${right(30)} 148
    C${right(14)} 138 ${left(14)} 138 ${left(30)} 148Z`;
  return `<path d="${d}" fill="${it.lining ?? mix(it.col, -0.32)}"/>`;
}

/** The inside of the back, visible through the neckline of an empty garment. */
export function insideNeck(color: string, n: number, width: number): string {
  const y = 159 + (n - 151) * 1.4;
  const d = path`M${left(width)} 152C${left(14)} 143 ${right(14)} 143 ${right(width)} 152
    C${right(width)} ${y} ${left(width)} ${y} ${left(width)} 152Z`;
  return `<path d="${d}" fill="${mix(color, -0.35)}"/>`;
}
