import { panel, shape } from './cloth.ts';
import { STEEL, crease, lum, mix } from './color.ts';
import { CENTER, WAIST, at, both, left, path, right } from './geometry.ts';
import { crotchY, waistY } from './measure.ts';
import { blob, dot, line, outlined } from './svg.ts';
import type { Legs, Piece } from './types.ts';
import { waistband } from './waistband.ts';

/** One leg. `x` takes a distance from the center, `y` a distance from the waistband. */
interface Leg extends Legs {
  it: Piece;
  x: (distance: number) => number;
  y: (distance: number) => number;
  /** Middle of the leg at the knee and at the hem. */
  knee: number;
  ankle: number;
  hemY: number;
  crease: string;
  stitch: string;
}

/** Leg widths. A leg 8.7 inches wide laid flat hangs about 5.7 inches wide, so `opening` is scaled down. */
function legSizes(it: Piece): Legs {
  const { hip = 68, th = 73, kn = 72, ki = 11, ho = 70, hi = 14 } = it.sil ?? {};
  const legs = { hip: hip * 0.94, th: th * 0.94, kn: kn * 0.94, ki, ho: ho * 0.94, hi };
  if (!it.opening) return legs;
  const middle = (legs.ho + legs.hi) / 2 + 1;
  const half = it.opening * 3.3;
  return { ...legs, ho: middle + half, hi: Math.max(5, middle - half) };
}

function outline({ it, x, y, hip, th, kn, ki, ho, hi, hemY }: Leg): string {
  const half = WAIST - 3;
  return path`M180 ${y(6.7)}C${x(12)} ${y(6.7)} ${x(30)} ${y(4)} ${x(half)} ${y(0)}C${x(half + 6)} ${y(20)} ${x(hip - 3)} ${(y(0) + 385) / 2 + 8} ${x(hip)} 385
    C${x(th - 1)} 412 ${x(th)} 430 ${x(th)} 452C${x(th)} 492 ${x(kn)} 524 ${x(kn)} 562
    C${x(kn)} 610 ${x(ho)} 650 ${x(ho)} ${hemY}
    C${x((ho * 2 + hi) / 3)} ${hemY + 5} ${x((ho + hi * 2) / 3)} ${hemY + 5} ${x(hi)} ${hemY - 1}
    C${x(hi)} 650 ${x(ki)} 606 ${x(ki)} 562C${x(ki)} 510 ${x(5)} 466 180 ${crotchY(it)}Z`;
}

/** x at the waistband, two control points, x and y at the end. */
const PLEATS = [
  [23, 27, 33, 62],
  [35, 40, 46, 48],
] as const;

const pleats = ({ it, x, y, ...leg }: Leg) =>
  PLEATS.slice(0, it.pleat ?? 0)
    .map(([top, a, b, end]) => {
      const fold = `M${x(top)} ${y(14)}C${x(a)} ${y(30)} ${x((a + b) / 2)} ${y(44)} ${x(b)} ${y(end)}`;
      const shadow = `${fold}C${x(b - 1)} ${y(44)} ${x(a + 6)} ${y(28)} ${x(top + 6)} ${y(14)}Z`;
      return line(fold, leg.crease, 2, 0.9) + blob(shadow, '#0b1030', 'opacity=".16"');
    })
    .join('');

const elasticGathers = ({ x, y, ...leg }: Leg) =>
  line(
    [10, 17, 24, 31, 38, 45]
      .map(
        (v, i) => `M${x(v)} ${y(14)}C${x(v + 1)} ${y(22)} ${x(v + 2)} ${y(30)} ${x(v + 3)} ${y(36 + ((i * 7) % 16))}`,
      )
      .join(''),
    leg.crease,
    1.4,
    0.6,
  );

const thighFolds = ({ x, ...leg }: Leg) =>
  line(
    `M${x(5)} 448C${x(18)} 440 ${x(32)} 442 ${x(44)} 433M${x(7)} 462C${x(18)} 458 ${x(26)} 458 ${x(34)} 453`,
    leg.crease,
    1.5,
    0.5,
  );

const kneeFolds = ({ x, ki, kn, knee, ...leg }: Leg) =>
  line(
    path`M${x(ki + 3)} 566C${x(knee - 10)} 575 ${x(knee)} 571 ${x(knee + 12)} 562
    M${x(kn - 3)} 546C${x(kn - 12)} 555 ${x(kn - 18)} 555 ${x(kn - 26)} 550`,
    leg.crease,
    1.6,
    0.5,
  );

const longDrapes = ({ x, th, kn, ho, hemY, ...leg }: Leg) =>
  line(
    path`M${x(th - 14)} 420C${x(th - 10)} 480 ${x(kn - 12)} 560 ${x(ho - 14)} ${hemY - 6}
    M${x(th - 40)} 470C${x(th - 36)} 530 ${x(kn - 38)} 600 ${x(ho - 36)} ${hemY - 8}`,
    leg.crease,
    1.9,
    0.4,
  );

const jeansPockets = ({ x, y, hip, th, kn, ho, hemY, ...leg }: Leg) =>
  line(`M${x(19)} ${y(14)}C${x(21)} ${y(33)} ${x(38)} ${y(38)} ${x(58)} ${y(33)}`, leg.stitch, 1.6, 1) +
  dot(x(21), y(18), 1.5, STEEL) +
  dot(x(53), y(32), 1.5, STEEL) +
  line(`M${x(hip - 3)} 385C${x(th - 3)} 440 ${x(kn - 3)} 560 ${x(ho - 3)} ${hemY}`, leg.crease, 1, 0.6);

const patchPockets = ({ it, x, y, hip, ...leg }: Leg) =>
  blob(
    `M${x(20)} ${y(13)}L${x(21)} ${y(82)}L${x(hip + 4)} ${y(84)}V${y(48)}L${x(43)} ${y(13)}Z`,
    mix(it.col, lum(it.col) < 0.5 ? 0.05 : -0.04),
  ) +
  line(`M${x(20)} ${y(13)}L${x(21)} ${y(82)}L${x(hip + 2)} ${y(84)}`, leg.crease, 1.7, 1) +
  line(`M${x(42)} ${y(13)}L${x(hip - 1)} ${y(50)}`, leg.crease, 2.2, 1);

const slantPocket = ({ x, y, hip, ...leg }: Leg) =>
  line(
    `M${x(WAIST - 6)} ${y(14)}C${x(WAIST - 3)} ${y(32)} ${x(hip - 9)} ${y(46)} ${x(hip - 5)} ${y(62)}`,
    leg.crease,
    1.9,
    0.9,
  );

function pockets(leg: Leg): string {
  if (leg.it.k === 'jeans') return jeansPockets(leg);
  return leg.it.k === 'fatigue' ? patchPockets(leg) : slantPocket(leg);
}

function hemStitch({ x, ho, hi, hemY, stitch }: Leg): string {
  const low = hemY - 2;
  const d = path`M${x(hi)} ${hemY - 7}
    C${x((ho + hi * 2) / 3)} ${low} ${x((ho * 2 + hi) / 3)} ${low} ${x(ho)} ${hemY - 6}`;
  return line(d, stitch, 1, 0.65);
}

function legDetails(leg: Leg): string {
  const { it, x, y, ki, kn, knee, ankle, hemY } = leg;
  const pressed = `M${x(27)} ${y(14)}C${x(34)} ${y(50)} ${x(38)} 430 ${x(knee)} 562L${x(ankle)} ${hemY}`;
  const kneeSeam = `M${x(ki - 4)} 584C${x(knee)} 592 ${x(knee + 10)} 592 ${x(kn + 3)} 582`;
  return (
    (it.crease ? line(pressed, leg.crease, 1.7, 0.8) : '') +
    pleats(leg) +
    (it.elastic ? elasticGathers(leg) : '') +
    thighFolds(leg) +
    (it.crease ? '' : kneeFolds(leg)) +
    (it.drape ? longDrapes(leg) : '') +
    pockets(leg) +
    (it.knee ? line(kneeSeam, leg.crease, 1.6, 0.85) : '') +
    (it.nohem ? '' : hemStitch(leg))
  );
}

function fly(it: Piece, y: (v: number) => number): string {
  const seam = crease(it.col);
  if (it.elastic) return line(`M180 ${y(14)}V${crotchY(it) - 2}`, seam, 1.4, 0.8);
  const flap = `M${right(9)} ${y(14)}C${right(9)} ${y(50)} ${right(8)} ${y(68)} 180 ${y(80)}`;
  return line(`M180 ${y(14)}V${crotchY(it) - 4}${flap}`, it.k === 'jeans' ? (it.stitch ?? seam) : seam, 1.4, 0.8);
}

const sideAdjusters = (it: Piece, y: (v: number) => number) =>
  both(
    (s) =>
      line(`M${at(s, 34)} ${y(8)}L${at(s, 49)} ${y(5)}`, mix(it.col, -0.25), 3.4, 1) +
      `<path d="M${at(s, 37)} ${y(4)}h5v6h-5z" fill="none" ${outlined(STEEL, 1.2)}/>`,
  ) +
  blob(
    `M${left(14)} ${y(4)}H180V${y(14)}H${left(14)}L${left(19)} ${y(9)}Z`,
    mix(it.col, 0.05),
    outlined(crease(it.col), 1),
  ) +
  dot(left(11), y(9), 1.6, mix(it.col, -0.4));

const webBelt = (y: (v: number) => number) =>
  shape(`M${left(26)} ${y(4)}L${right(34)} ${y(7)}L${right(34)} ${y(13)}L${left(26)} ${y(11)}Z`, '#26262a') +
  blob(`M${right(8)} ${y(3)}h12v12h-12z`, '#3a3a40', outlined('#111', 1));

function closure(it: Piece, y: (v: number) => number): string {
  if (it.adjust) return sideAdjusters(it, y);
  if (it.elastic) return webBelt(y);
  const button = it.k === 'jeans' ? STEEL : mix(it.col, lum(it.col) < 0.3 ? 0.45 : -0.45);
  return dot(CENTER, y(8.5), 2.7, button);
}

export function trousers(it: Piece): string {
  const top = waistY(it);
  const y = (v: number) => top + v;
  const sizes = legSizes(it);
  const leg = (side: number) => {
    const all: Leg = {
      ...sizes,
      it,
      x: (v) => at(side, v),
      y,
      knee: (sizes.kn + sizes.ki) / 2,
      ankle: (sizes.ho + sizes.hi) / 2,
      hemY: crotchY(it) + (it.inseam ?? 29.5) * 10,
      crease: crease(it.col),
      stitch: it.stitch ?? crease(it.col),
    };
    return panel(it, outline(all), { inner: legDetails(all) });
  };
  return leg(1) + leg(-1) + fly(it, y) + waistband(it, top, !it.adjust && !it.elastic) + closure(it, y);
}
