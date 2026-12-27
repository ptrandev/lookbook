import { panel, rib } from './cloth.ts';
import { crease, mix } from './color.ts';
import { CENTER, at, beside, curve, fixed, lerp, limb, path } from './geometry.ts';
import { ease, hasCollar, isJacket, isKnit } from './measure.ts';
import { person } from './person.ts';
import { armLine } from './skin.ts';
import { blob, dot, line } from './svg.ts';
import type { Kind, Piece, Point, Pose, Word } from './types.ts';

/** Half widths at the shoulder, upper arm, elbow, forearm and wrist. */
type Widths = readonly [number, number, number, number, number];

const PLAIN: Widths = [26, 25, 23, 18, 13];
const WIDTHS: Partial<Record<Kind, Widths>> = {
  tee: PLAIN,
  shirt: [23, 22, 19, 16, 13],
  polo: [24, 24, 22, 18, 12],
  sweater: [25, 24, 20, 17, 13],
  cardigan: [25, 24, 21, 18, 13],
  dress: [24, 23, 20, 17, 13],
  blazer: [26, 25, 22, 19, 17],
  coach: [28, 28, 26, 23, 16],
  bomber: [29, 30, 28, 24, 15],
  jacket: [28, 28, 25, 22, 18],
  puffer: [31, 31, 28, 24, 15],
  parka: [31, 31, 28, 25, 21],
};
const CUT_WIDTH: Partial<Record<Word<'cut'>, number>> = { oversized: 3, boxy: 3, relaxed: 2, slim: -1 };

const CUFFS: Partial<Record<Kind, Word<'cuff'>>> = {
  shirt: 'band',
  sweater: 'rib',
  cardigan: 'rib',
  bomber: 'rib',
  puffer: 'rib',
  coach: 'gather',
};

function widths(it: Piece): Widths {
  const extra = (it.cut && CUT_WIDTH[it.cut]) ?? 0;
  const [shoulder, upper, elbow, forearm, wrist] = WIDTHS[it.k] ?? PLAIN;
  return [
    (shoulder + extra) * 0.88 + person.arm,
    (upper + extra) * 0.88 + person.arm,
    (elbow + extra) * 0.88 + person.arm,
    (forearm + extra) * 0.88 + person.arm * 0.5,
    wrist * 0.88 + person.arm * 0.5,
  ];
}

function outline(it: Piece, side: number, middle: readonly Point[]): string {
  const e = ease(it) + (isJacket(it) ? 1 : 0);
  const half = widths(it);
  const line = middle.map((p, i) => [p, half[i] ?? 0] as const);
  const outer = beside(line, side).slice(1);
  // Above y = 252 the inner edge is inside the body. Below, keep it clear of the trunk down to the elbow.
  const inner = beside(line, -side).flatMap(([x, y], i): Point[] => {
    if (!i || y <= 252) return [];
    const nearest = 54.5 + e;
    return [i < 3 && (x - CENTER) * side < nearest ? [CENTER + side * nearest, y] : [x, y]];
  });
  const top: Point = [at(side, 76 + e * 0.6), 179];
  const armpit: Point = [at(side, 57.5 + e), 250];
  const [firstX] = outer[0] ?? top;
  const cap = (t: number, y: number): Point => [top[0] + (firstX - top[0]) * t, y];
  const [endX, endY] = inner.at(-1) ?? armpit;
  return (
    `M${top[0]} ${top[1]}${curve([top, cap(0.42, 186), cap(0.74, 205), ...outer])}` +
    `L${fixed(endX)} ${fixed(endY)}${curve([...inner.reverse(), armpit])}` +
    `C${at(side, 56.5 + e)} 226 ${at(side, 61.5 + e)} 200 ${top[0]} ${top[1]}Z`
  );
}

function shortSleeve(it: Piece, side: number, pose: Pose, look: { color: string; pat: string }): string {
  const [shoulder, upper, elbow] = armLine(side, pose);
  const end = lerp(upper, elbow, 0.55);
  const x = (v: number) => at(side, v);
  const isPolo = it.k === 'polo';
  const y = end[1] - (isPolo ? 4 : 5);
  const hemStitch = `M${end[0] - 34} ${y + side * 7}L${end[0] + 34} ${y - side * 7}`;
  return panel(it, outline(it, side, [shoulder, upper, end]), {
    ...look,
    inner:
      line(`M${x(64)} 214C${x(70)} 224 ${x(72)} 236 ${x(70)} 250`, crease(look.color), 1.4, 0.6) +
      line(hemStitch, crease(look.color), isPolo ? 1.4 : 1, isPolo ? 0.8 : 0.6),
  });
}

function quilting(it: Piece, side: number, color: string): string {
  const step = (it.quilt ?? 18) * 1.05;
  const [inner, outer] = [at(side, 50), at(side, 140)];
  let seams = '';
  for (let y = 188; y < 396; y += step) {
    const shine = `M${inner} ${y + 1}L${outer} ${y - 9}v${step * 0.32}L${inner} ${y + 1 + step * 0.32}Z`;
    seams += blob(shine, '#fff', 'opacity=".07"') + line(`M${inner} ${y}L${outer} ${y - 10}`, color, 1.5, 0.8);
  }
  return seams;
}

function sleeveFolds(side: number, [ex, ey]: Point, color: string, forearm?: Point): string {
  const x = (v: number) => at(side, v);
  const elbow = path`M${ex - 16} ${ey - 12}C${ex - 4} ${ey - 4} ${ex + 6} ${ey - 6} ${ex + 14} ${ey - 14}
    M${ex - 14} ${ey + 10}C${ex - 4} ${ey + 2} ${ex + 4} ${ey + 4} ${ex + 12} ${ey + 8}`;
  const low = ([fx, fy]: Point) => `M${fx - 10} ${fy + 8}C${fx} ${fy + 14} ${fx + 6} ${fy + 10} ${fx + 11} ${fy + 4}`;
  return (
    line(elbow, color, 1.5, 0.55) +
    line(`M${x(58)} 226C${x(66)} 236 ${x(72)} 250 ${x(74)} 270`, color, 1.5, 0.6) +
    (forearm ? line(low(forearm), color, 1.3, 0.45) : '')
  );
}

function cuffStripes([ax, ay]: Point, [bx, by]: Point, color?: string): string {
  if (!color) return '';
  const length = Math.hypot(bx - ax, by - ay);
  const dx = ((by - ay) / length) * 20;
  const dy = ((bx - ax) / length) * 20;
  return [0.36, 0.68]
    .map((t) => {
      const [x, y] = lerp([ax, ay], [bx, by], t);
      return line(`M${x - dx} ${y + dy}L${x + dx} ${y - dy}`, color, 2.4, 1);
    })
    .join('');
}

function cuffColor(it: Piece): string {
  if (it.k === 'bomber') return it.trim ?? it.sleeveCol ?? it.col;
  return it.sleeveCol ?? it.col;
}

function cuff(it: Piece, side: number, forearm: Point, wrist: Point, pat: string): string {
  const kind = it.cuff ?? CUFFS[it.k] ?? (hasCollar(it) ? 'band' : undefined);
  if (!kind) return '';
  const half = widths(it)[4];
  const stripes = (start: Point) => cuffStripes(start, wrist, it.stripes);
  if (kind === 'band') {
    const start = lerp(forearm, wrist, 0.74);
    const [x, y] = lerp(start, wrist, 0.5);
    const outer = limb([
      [start, half + 1.5],
      [wrist, half + 0.5],
    ]);
    return (
      panel(it, outer, { color: cuffColor(it), pat, inner: stripes(start) }) +
      dot(x - side * 7, y, 1.6, it.btn ?? '#fbfaf4')
    );
  }
  const start = lerp(forearm, wrist, 0.72);
  const outer = limb([
    [start, half],
    [wrist, half - 1],
  ]);
  return rib(outer, cuffColor(it), stripes(start));
}

/** The point between the elbow and the forearm where a rolled sleeve ends. */
const rolledEnd = ([, , elbow, forearm]: ReturnType<typeof armLine>, extra = 0) => lerp(elbow, forearm, 0.35 + extra);

/** A sleeve rolled to just below the elbow. The cloth is folded back over itself, so its wrong side shows. */
function rolledSleeve(it: Piece, side: number, pose: Pose, { color, pat }: { color: string; pat: string }): string {
  const arm = armLine(side, pose);
  const [shoulder, upper, elbow] = arm;
  const end = rolledEnd(arm);
  const [, , elbowWidth, forearmWidth] = widths(it);
  const half = elbowWidth + (forearmWidth - elbowWidth) * 0.35 + 1.5;
  const fold = limb([
    [elbow, half],
    [end, half + 0.8],
  ]);
  const middle = [elbow, lerp(elbow, end, 0.5), end].map((p) => [p, half + 1] as const);
  const [from = elbow, to = elbow] = [beside(middle, -1)[1], beside(middle, 1)[1]];
  const foldLine = `M${from[0]} ${from[1]}L${to[0]} ${to[1]}`;
  const above: Point = [elbow[0], elbow[1] - 24];
  const inner = it.k === 'puffer' ? quilting(it, side, crease(color)) : sleeveFolds(side, above, crease(color));
  const band =
    isKnit(it) || CUFFS[it.k] === 'rib'
      ? rib(fold, cuffColor(it))
      : panel(it, fold, { color: it.lining ?? mix(color, 0.08), pat, inner: line(foldLine, crease(color), 1.1, 0.6) });
  return panel(it, outline(it, side, [shoulder, upper, elbow, end]), { color, pat, inner }) + band;
}

export function sleeve(it: Piece, side: number, pose: Pose): string {
  const color = it.sleeveCol ?? it.col;
  const pat = it.sleevePat ?? it.pat ?? (isKnit(it) ? 'knit' : '');
  if (!it.long) return shortSleeve(it, side, pose, { color, pat });
  if (it.rolled) return rolledSleeve(it, side, pose, { color, pat });
  const arm = armLine(side, pose);
  const [, , elbow, forearm, wrist] = arm;
  const inner =
    it.k === 'puffer' ? quilting(it, side, crease(color)) : sleeveFolds(side, elbow, crease(color), forearm);
  return panel(it, outline(it, side, arm), { color, pat, inner }) + cuff(it, side, forearm, wrist, pat);
}

/** The end of a shirt cuff that shows below the sleeve of the layer on top. */
export function shownCuff(it: Piece, side: number, pose: Pose): string {
  const arm = armLine(side, pose);
  const [, , , forearm, wrist] = arm;
  if (it.rolled) {
    const half = (widths(it)[2] + widths(it)[3]) / 2;
    const [from, to] = [rolledEnd(arm, -0.1), rolledEnd(arm, 0.14)];
    return panel(
      it,
      limb([
        [from, half],
        [to, half],
      ]),
      { color: mix(it.sleeveCol ?? it.col, 0.08) },
    );
  }
  return panel(
    it,
    limb([
      [lerp(forearm, wrist, 0.8), 13],
      [lerp(forearm, wrist, 1.13), 12.5],
    ]),
  );
}
