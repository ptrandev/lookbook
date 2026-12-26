import { panel, rib, shape } from './cloth.ts';
import { STEEL, crease, mix } from './color.ts';
import { CENTER, at, both, left, path, repeat, right } from './geometry.ts';
import { emblem } from './marks.ts';
import { blob, dot, line, lowered, outlined } from './svg.ts';
import type { Piece } from './types.ts';

function beanie(it: Piece): string {
  const ribs = line(
    path`M180 26C179 37 176 46 174 54M180 26C181 37 184 46 186 54M${left(18)} 30
    C${left(23)} 42 ${left(24)} 50 ${left(23)} 58M${right(18)} 30C${right(23)} 42 ${right(24)} 50 ${right(23)} 58`,
    crease(it.col),
    1.2,
    0.6,
  );
  const cuff = path`M${left(38)} 54C${left(20)} 49 ${right(20)} 49 ${right(38)} 54C${right(39)} 62 ${right(39)} 70 ${right(37)} 78
    C${right(20)} 73 ${left(20)} 73 ${left(37)} 78C${left(39)} 70 ${left(39)} 62 ${left(38)} 54Z`;
  return lowered(
    -3,
    rib(`M${left(35)} 68C${left(42)} 11 ${right(42)} 11 ${right(35)} 68Z`, it.col, ribs) +
      rib(cuff, mix(it.col, 0.05)) +
      emblem(it),
  );
}

function cap(it: Piece): string {
  const stitch = crease(it.col);
  const strap = (s: number) => {
    const x = (v: number) => at(s, v);
    return `M${x(30)} 64L${x(37)} 62C${x(38)} 68 ${x(37)} 74 ${x(35)} 78L${x(30)} 76Z`;
  };
  const crown = `M${left(37)} 70C${left(42)} 11 ${right(42)} 11 ${right(37)} 70C${right(20)} 60 ${left(20)} 60 ${left(37)} 70Z`;
  const panels = path`M180 26V62M${left(12)} 28C${left(27)} 38 ${left(31)} 52 ${left(31)} 68
    M${right(12)} 28C${right(27)} 38 ${right(31)} 52 ${right(31)} 68`;
  const brim = path`M${left(34)} 69C${left(20)} 58 ${right(20)} 58 ${right(34)} 69C${right(39)} 76 ${right(38)} 85 ${right(31)} 84
    C${right(14)} 75 ${left(14)} 75 ${left(31)} 84C${left(38)} 85 ${left(39)} 76 ${left(34)} 69Z`;
  const brimStitches = path`M${left(33)} 74C${left(19)} 64 ${right(19)} 64 ${right(33)} 74
    M${left(34)} 78C${left(17)} 68 ${right(17)} 68 ${right(34)} 78`;
  const eyelets = both((s) => dot(at(s, 21), 38, 1, mix(it.col, -0.4)));
  return (
    both((s) => panel(it, strap(s), { color: mix(it.col, -0.12) })) +
    panel(it, crown, { inner: line(panels, stitch, 1.1, 0.65) + eyelets }) +
    blob('M176 27q4 -4 8 0z', mix(it.col, 0.1), outlined(stitch, '.8')) +
    panel(it, brim, { color: it.brim ?? mix(it.col, -0.06), inner: line(brimStitches, stitch, 0.9, 0.7) }) +
    lowered(-3, emblem(it))
  );
}

export const hat = (it: Piece) => (it.k === 'beanie' ? beanie(it) : cap(it));

function fringe(it: Piece, d: string): string {
  if (!it.fringe) return '';
  return line(d, it.fringe === true ? mix(it.col, -0.12) : it.fringe, 2, 1);
}

export function scarf(it: Piece): string {
  const endFolds = path`M${right(14)} 190C${right(16)} 230 ${right(18)} 270 ${right(18)} 304
    M${right(26)} 190C${right(28)} 230 ${right(31)} 270 ${right(32)} 302`;
  const loop = path`M${left(37)} 140C${left(50)} 156 ${left(40)} 179 ${left(10)} 185C${right(16)} 189 ${right(46)} 175 ${right(42)} 146
    C${right(39)} 135 ${right(29)} 133 ${right(24)} 133C${right(16)} 152 ${left(16)} 152 ${left(24)} 133
    C${left(30)} 133 ${left(34)} 135 ${left(37)} 140Z`;
  const loopFolds = path`M${left(38)} 158C${left(14)} 172 ${right(16)} 172 ${right(38)} 154
    M${left(30)} 172C${left(8)} 180 ${right(14)} 180 ${right(32)} 168`;
  return (
    fringe(
      it,
      repeat(8, (i) => `M${right(11 + (29 * (i + 0.5)) / 8)} 306l0.6 11`),
    ) +
    panel(it, `M${right(3)} 168L${right(33)} 164L${right(41)} 306L${right(10)} 308Z`, {
      inner: line(endFolds, crease(it.col), 1.3, 0.4),
    }) +
    panel(it, loop, { inner: line(loopFolds, crease(it.col), 1.7, 0.6) })
  );
}

/** A folded scarf, for a picture without a person. */
export const flatScarf = (it: Piece) =>
  panel(it, 'M168 132H216V300H168Z', { color: mix(it.col, -0.08) }) +
  panel(it, 'M146 128H194V276H146Z') +
  fringe(
    it,
    repeat(10, (i) => `M${149 + i * 4.7} 277v12M${171 + i * 4.7} 301v12`),
  );

export const tieKnot = (it: Piece) =>
  panel(it, `M${left(8)} 164H${right(8)}L${right(5.5)} 180H${left(5.5)}Z`, { color: mix(it.col, -0.06) });

export function tieBlade(it: Piece, end = 312): string {
  const half = ((it.width_mm ?? 65) / 25.4) * 5 * 0.82;
  const corner = end - half * 1.1;
  const tip =
    it.end === 'square'
      ? `L${right(half)} 280V${end}H${left(half)}V280Z`
      : `L${right(half)} ${corner}L180 ${end}L${left(half)} ${corner}Z`;
  return panel(it, `M${left(4.5)} 178H${right(4.5)}${tip}`);
}

export function watch(it: Piece, x = CENTER + 89.5, y = 404): string {
  const hands = it.hands ?? '#3a3f46';
  const links = line(`M${x - 8} ${y - 4}v8M${x + 8} ${y - 4}v8`, '#7d848c', 0.8, 0.9);
  return (
    shape(`M${x - 11.5} ${y - 4}h23v8h-23z`, it.strap ?? STEEL, { inner: it.strap ? '' : links }) +
    `<circle cx="${x}" cy="${y}" r="7.6" fill="${STEEL}" ${outlined('#565d65', 1)}/>` +
    `<circle cx="${x}" cy="${y}" r="5.7" fill="${it.dial ?? '#f3f2ee'}"/>` +
    line(`M${x} ${y}V${y - 4}M${x} ${y}L${x + 3} ${y + 1.5}`, hands, 1, 1) +
    line(`M${x - 3} ${y + 2}L${x} ${y}`, it.second ?? hands, 0.7, 1) +
    line(`M${x} ${y - 5.2}v1M${x} ${y + 4.2}v1M${x - 5.2} ${y}h1M${x + 4.2} ${y}h1`, hands, 0.9, 1)
  );
}
