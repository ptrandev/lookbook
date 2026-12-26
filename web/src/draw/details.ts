import { panel, rib } from './cloth.ts';
import { crease, lum, mix } from './color.ts';
import { CENTER, at, both, left, path, repeat, right } from './geometry.ts';
import { ease, hem } from './measure.ts';
import { person } from './person.ts';
import { dot, line } from './svg.ts';
import type { PartTuck, Piece } from './types.ts';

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

export const folds = (e: number, y: number, color: string) =>
  both((s) => {
    const x = (v: number) => at(s, v);
    const chest = person.curved ? '' : `M${x(50)} 212C${x(44)} 226 ${x(34)} 232 ${x(26)} 234`;
    const d = path`M${x(54.5 + e)} 262C${x(44)} 276 ${x(36)} 282 ${x(24)} 284
      M${x(54.5 + e)} ${y - 40}C${x(46)} ${y - 52} ${x(38)} ${y - 58} ${x(30)} ${y - 74}${chest}`;
    return line(d, crease(color), 1.6, 0.4);
  }) + bust(color);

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

/** Folds that run toward a front or half tuck. */
export function pulls({ y, style }: PartTuck, color: string): string {
  const side = (s: number) => {
    const x = (v: number) => at(s, v);
    return path`M${x(20)} ${y - 2}C${x(30)} ${y + 4} ${x(42)} ${y + 18} ${x(50)} ${y + 38}
      M${x(16)} ${y - 10}C${x(30)} ${y - 10} ${x(44)} ${y - 2} ${x(53)} ${y + 12}`;
  };
  return line(side(-1) + (style === 'front' ? side(1) : ''), crease(color), 1.5, 0.5);
}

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
