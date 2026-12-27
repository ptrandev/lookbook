import { panel, rib } from './cloth.ts';
import { crease, mix } from './color.ts';
import { MOCK_NECK, armhole, buttons, crewRib, folds, gathers, raglan, ribBand, splitRib, vRib } from './details.ts';
import { CENTER, at, both, curveAt, left, path, right } from './geometry.ts';
import { emblem } from './marks.ts';
import { ease, hem, neckline } from './measure.ts';
import { ralphTuck } from './ralph.ts';
import { blob, dot, line } from './svg.ts';
import { hemEdge, roundNeck, torso, vNeck, type Parting } from './torso.ts';
import type { Piece } from './types.ts';

function neckRib(it: Piece, n: number): string {
  if (it.neck === 'v') return vRib(n, it.col);
  return it.neck === 'mock' ? rib(MOCK_NECK, it.col) : crewRib(n, it.col, it.ribW ?? 7);
}

/** The ribbed hem of a half-tucked sweater follows the outline, so it is only a darker strip. */
function ribStrip(it: Piece, color = it.col): string {
  if (it.front?.style !== 'half') return '';
  const y = hem(it);
  return (
    blob(`M${left(110)} ${y - 13}H${right(110)}V${y + 9}H${left(110)}Z`, mix(color, -0.22), 'opacity=".55"') +
    line(`M${left(110)} ${y - 13}H${right(110)}`, crease(color), 1.2, 0.8)
  );
}

export function sweater(it: Piece, tuck: number): string {
  const e = ease(it);
  const y = hem(it);
  const n = neckline(it);
  const neck = it.neck === 'v' ? vNeck(n, 27) : roundNeck(n, 27);
  const inner =
    folds(it, tuck) +
    (it.shoulder === 'raglan' ? raglan(e, it.col) : armhole(e, it.col)) +
    (tuck ? gathers(tuck, it.col) : '') +
    ribStrip(it);
  const hasBand = !tuck && !it.front && it.tuck !== 'roll';
  return (
    panel(it, torso(e, neck, hemEdge(it, e, y, tuck), { width: 27, drop: 3 }), { pat: it.pat || 'knit', inner }) +
    (hasBand ? ribBand(e, y, it.ribH ?? 14, it.col) : '') +
    neckRib(it, n) +
    emblem(it)
  );
}

export function vest(it: Piece, tuck: number): string {
  const e = ease(it);
  const y = hem(it);
  const n = neckline(it);
  const trim = it.rib ?? it.col;
  const band = it.ribBand ?? it.col;
  const d = path`M${left(27)} 151C${left(44)} 159 ${left(58)} 163 ${left(70)} 170
    C${left(60)} 196 ${left(57)} 226 ${left(58.5 + e)} 246${hemEdge(it, e, y, tuck)}
    C${right(57)} 226 ${right(60)} 196 ${right(70)} 170C${right(58)} 163 ${right(44)} 159 ${right(27)} 151${vNeck(n, 27)}`;
  const armRib = (s: number) => {
    const x = (v: number) => at(s, v);
    return rib(
      path`M${x(71)} 169C${x(61)} 196 ${x(58)} 226 ${x(59.5 + e)} 248L${x(53.5 + e)} 250
      C${x(51)} 226 ${x(54)} 194 ${x(64)} 166Z`,
      trim,
    );
  };
  return (
    panel(it, d, { inner: folds(it, tuck) + ribStrip(it, band) }) +
    emblem(it) +
    both(armRib) +
    (tuck || it.front || it.tuck === 'roll' ? '' : ribBand(e, y, 16, band)) +
    vRib(n, trim, 7)
  );
}

/** Pocket on one side of a cardigan, from `inner` to `outer`. */
export const patchPocket = (it: Piece, side: number, y: number, inner: number, outer: number) => {
  const x = (v: number) => at(side, v);
  return line(
    path`M${x(inner)} ${y - 62}H${x(outer)}V${y - 14}M${x(inner)} ${y - 62}V${y - 14}M${x(inner)} ${y - 55}H${x(outer)}`,
    crease(it.col),
    1.4,
    0.75,
  );
};

/** The button band of a closed cardigan, down to `end`. */
const closedBand = (color: string, v: number, end: number) =>
  rib(`M${left(6)} ${v - 3}H${right(6)}V${end}H${left(6)}Z`, color);

const buttonColor = (it: Piece) => it.btn ?? '#4a3524';

function buttonHeights(it: Piece, v: number): number[] {
  const count = it.nb ?? 5;
  return Array.from({ length: count }, (_, i) => v + 10 + ((hem(it) - 16 - v) * i) / (count - 1));
}

const ralphCardigan = (it: Piece, tuck: number, v: number, trim: string) =>
  ralphTuck(it, tuck, {
    drop: 3,
    pat: it.pat || 'knit',
    band: (d) => rib(d, trim),
    buttons: buttonHeights(it, v),
    color: buttonColor(it),
    radius: 3,
  });

/** The band and buttons of a tucked cardigan, down to the waistband at `waist`. */
function tuckedBand(it: Piece, v: number, trim: string, waist: number): string {
  const shown = buttonHeights(it, v).filter((height) => height < waist - 6);
  return (
    closedBand(trim, v, waist + 3) +
    shown.map((height) => dot(CENTER, height, 3, buttonColor(it))).join('') +
    ribStrip(it)
  );
}

/** The first and last closed button of a cardigan with this many buttons. At least one stays closed. */
function closedButtons({ buttoning }: Piece, count: number): [number, number] {
  const last = count - 1;
  if (buttoning === 'bottom1') return [0, Math.max(0, last - 1)];
  if (buttoning === 'bottom2') return [0, Math.max(0, last - 2)];
  return buttoning === 'middle' ? [Math.min(1, last - 1), Math.max(Math.min(1, last - 1), last - 2)] : [0, last];
}

/** The V and the lower opening of a cardigan that is only partly buttoned. */
interface Buttoned {
  /** Heights of all buttons, and of the first and last closed one. */
  heights: number[];
  first: number;
  last: number;
  /** y where the neckline ends. */
  v: number;
  parting: Parting | undefined;
}

function buttoned(it: Piece): Buttoned {
  const own = it.v ?? 238;
  const y = hem(it);
  const heights = buttonHeights(it, own);
  const [from, to] = closedButtons(it, heights.length);
  const [first = own, last = y] = [heights[from], heights[to]];
  const parting = it.buttoning && { from: last + 5, gap: Math.min(20, 3 + (y - last) * 0.17) };
  return { heights, first, last, v: from ? first - 10 : own, parting };
}

/** The rib, the button band and the buttons of a cardigan whose lower buttons are open. */
function partedFront(it: Piece, { heights, first, last, v }: Buttoned, { from, gap }: Parting, trim: string): string {
  const y = hem(it);
  const reach = y - from;
  const strip = (s: number) => {
    const x = (distance: number) => at(s, distance);
    return rib(
      path`M${x(0)} ${from}C${x(2)} ${from + reach * 0.3} ${x(gap)} ${y - reach * 0.35} ${x(gap)} ${y + 4}H${x(gap + 10)}
        C${x(gap + 10)} ${y - reach * 0.35} ${x(11)} ${from + reach * 0.3} ${x(6)} ${from - 4}H${x(0)}Z`,
      trim,
    );
  };
  const edge = (height: number) => {
    if (height > last) {
      return 5 + curveAt(height, [from, from + reach * 0.3, y - reach * 0.35, y + 4], [0, 2, gap, gap]);
    }
    return height < first ? 3.5 + curveAt(height, [150, 188, v - 29, v + 1], [20, 15, 9, -2]) : 0;
  };
  return (
    both((s) => splitRib(s, ease(it) - 2.5, y, gap, it.col) + strip(s)) +
    closedBand(trim, v, last + 7) +
    heights.map((height) => dot(left(edge(height)), height, 3, buttonColor(it))).join('')
  );
}

export function cardigan(it: Piece, tuck: number): string {
  const e = ease(it);
  const y = hem(it);
  const closing = buttoned(it);
  const { v, parting } = closing;
  const trim = it.trim ?? mix(it.col, 0.05);
  if (it.tuck === 'ralph') return ralphCardigan(it, tuck, v, trim);
  const rolled = it.tuck === 'roll';
  const waist = it.front?.y ?? tuck;
  const d = path`M${left(25)} 150C${left(44)} 159 ${left(58.5 + e)} 166 ${left(77 + e * 0.6)} 183
    C${left(72 + e * 0.6)} 206 ${left(61.5 + e)} 226 ${left(58.5 + e)} 246${hemEdge(it, e, y, tuck, false, parting)}
    C${right(61.5 + e)} 226 ${right(72 + e * 0.6)} 206 ${right(77 + e * 0.6)} 183
    C${right(58.5 + e)} 166 ${right(44)} 159 ${right(25)} 150C${right(20)} 188 ${right(10)} ${v - 26} 180 ${v}
    C${left(10)} ${v - 26} ${left(20)} 188 ${left(25)} 150Z`;
  const inner =
    folds(it, tuck) +
    armhole(e, it.col) +
    (it.pocket && !it.front ? both((s) => patchPocket(it, s, y, 18, 52)) : '') +
    (waist ? tuckedBand(it, v, trim, waist) : '') +
    (tuck ? gathers(tuck, it.col) : '');
  const neckBand = (s: number) => {
    const x = (distance: number) => at(s, distance);
    return rib(
      path`M${x(27)} 149C${x(22)} 190 ${x(12)} ${v - 26} ${x(2)} ${v + 4}L${x(-5)} ${v - 2}
      C${x(6)} ${v - 32} ${x(15)} 186 ${x(20)} 150Z`,
      trim,
    );
  };
  const front = () =>
    closedBand(trim, v, y + (rolled ? 2 : 7)) + buttons(v + 10, y - 6, it.nb ?? 5, buttonColor(it), 3);
  return (
    panel(it, d, { pat: it.pat || 'knit', inner }) +
    (rolled || waist || parting ? '' : ribBand(e, y, 15, it.col)) +
    both(neckBand) +
    (parting ? partedFront(it, closing, parting, trim) : '') +
    (waist || parting ? '' : front())
  );
}
