import { panel, rib } from './cloth.ts';
import { collar } from './collars.ts';
import { crease, mix } from './color.ts';
import { armhole, chestPocket } from './details.ts';
import { at, both, left, path, repeat } from './geometry.ts';
import { patchPocket } from './knits.ts';
import { emblem } from './marks.ts';
import { ease, hem, type Hang } from './measure.ts';
import { dot, line } from './svg.ts';
import type { Piece } from './types.ts';

/** Outline of one half of a front that opens. */
export function halfFront(side: number, { ease: e, hem: y, flare, chest, gap, v }: Hang): string {
  const x = (distance: number) => at(side, distance);
  const bottom = 58.5 + e + flare;
  const zipped = `${x(chest)} 300 ${x(chest)} 262C${x(chest)} 220 `;
  const open = `${zipped}${x(22)} 180 ${x(25)} 150Z`;
  const closed = `${zipped}${x(0)} 200 ${x(0)} 178L${x(18)} 150Z`;
  const lapels = `${x(0)} 310 ${x(0)} ${v}C${x(14)} 220 ${x(27)} 166 ${x(25)} 150Z`;
  const edge = chest ? open : closed;
  return path`M${x(27)} 149C${x(44)} 156 ${x(58.5 + e)} 163 ${x(77 + e * 0.6)} 179
    C${x(75 + e * 0.6)} 206 ${x(62.5 + e)} 226 ${x(60.5 + e)} 250
    C${x(56 + e + flare * 0.4)} ${(250 + y) / 2} ${x(bottom)} ${y - 40} ${x(bottom)} ${y}
    C${x(60)} ${y + 5} ${x(gap + 14)} ${y + 5} ${x(gap)} ${y + 3}
    C${x(Math.max(0, gap - 2))} ${(260 + y) / 2} ${v ? lapels : edge}`;
}

/** Ribbed hem of one half of an open front. */
function splitRib(side: number, e: number, y: number, gap: number, color: string): string {
  const x = (v: number) => at(side, v);
  const outer = 58.5 + e;
  const top = y - 14;
  return rib(
    path`M${x(outer)} ${top}C${x(60)} ${top + 5} ${x(gap + 14)} ${top + 5} ${x(gap)} ${top + 3}
    V${y + 3}C${x(gap + 14)} ${y + 6} ${x(60)} ${y + 6} ${x(outer - 3)} ${y + 1}Z`,
    color,
  );
}

const moved = (x: number, inner: string) => `<g transform="translate(${x} 0)">${inner}</g>`;

/** A shirt worn open. Under another layer it opens less. */
export function openShirt(it: Piece, covered: boolean): string {
  const [chest, gap] = covered ? [11, 13] : [21, 27];
  const e = ease(it);
  const y = hem(it) - 4;
  const front = both((s) => {
    const x = (v: number) => at(s, v);
    const fold = `M${x(58.5 + e)} 274C${x(50)} 286 ${x(44)} 290 ${x(34)} 292`;
    const placket = `M${x(28)} 190C${x(chest + 8)} 230 ${x(chest + 8)} 300 ${x(gap + 8)} ${y + 4}`;
    return panel(it, halfFront(s, { ease: e, hem: y, flare: 0, chest, gap, v: 0, mid: 0 }), {
      inner: armhole(e + 1, it.col) + line(fold, crease(it.col), 1.6, 0.4) + line(placket, crease(it.col), 1.1, 0.7),
    });
  });
  return (
    front +
    (it.ribHem ? both((s) => splitRib(s, e, y, gap, it.col)) : '') +
    repeat(5, (i) => dot(left(chest + 4 + i * 0.8), 214 + (i * (y - 236)) / 4, 2, it.btn ?? '#fbfaf4')) +
    (it.pocket ? moved(9, chestPocket(it, 216, 32, 35)) : '') +
    (it.mark ? moved(8, emblem(it)) : '') +
    collar(it)
  );
}

export function openCardigan(it: Piece, covered: boolean): string {
  const [chest, gap] = covered ? [12, 14] : [19, 25];
  const e = ease(it);
  const y = hem(it);
  const v = it.v ?? 238;
  const count = it.nb ?? 5;
  const half = (s: number) => {
    const x = (distance: number) => at(s, distance);
    const band = path`M${x(20)} 149C${x(20)} 184 ${x(chest)} 206 ${x(chest - 1)} ${v}
      C${x(chest - 1)} 300 ${x(gap - 2)} ${y - 40} ${x(gap - 1)} ${y + 2}H${x(gap + 9)}
      C${x(gap + 8)} ${y - 40} ${x(chest + 9)} 300 ${x(chest + 9)} ${v}
      C${x(chest + 10)} 206 ${x(30)} 184 ${x(28)} 149Z`;
    return (
      panel(it, halfFront(s, { ease: e, hem: y - 2, flare: -2, chest, gap, v: 0, mid: 0 }), {
        pat: it.pat || 'knit',
        inner: armhole(e + 1, it.col) + (it.pocket ? patchPocket(it, s, y, gap + 9, 56) : ''),
      }) +
      splitRib(s, e - 2, y - 2, gap, it.col) +
      rib(band, it.trim ?? mix(it.col, 0.05))
    );
  };
  const button = (i: number) =>
    dot(
      left(chest + 4 + ((gap - chest) * i) / (count - 1)),
      v + 10 + ((y - 16 - v) * i) / (count - 1),
      3,
      it.btn ?? '#4a3524',
    );
  return both(half) + repeat(count, button);
}
