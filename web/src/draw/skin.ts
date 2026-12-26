import { shape } from './cloth.ts';
import { edge } from './color.ts';
import { at, beside, both, curve, fixed, left, limb, path, right, through } from './geometry.ts';
import { person } from './person.ts';
import { blob, line } from './svg.ts';
import type { Point, Pose } from './types.ts';

type ArmLine = readonly [Point, Point, Point, Point, Point];

/** Points down the middle of an arm: shoulder, upper arm, elbow, forearm, wrist. */
export function armLine(side: number, pose: Pose): ArmLine {
  const x = (v: number) => at(side, v);
  return pose === 'down'
    ? [
        [x(69), 190],
        [x(79), 240],
        [x(86), 296],
        [x(89), 350],
        [x(89.5), 398],
      ]
    : [
        [x(69), 190],
        [x(82), 240],
        [x(95), 292],
        [x(89), 338],
        [x(74), 376],
      ];
}

/** Draw a hand. In a pocket, the trousers are drawn over it later. */
export function hand(side: number, pose: Pose): string {
  if (pose === 'pocket') {
    const wrist: Point = [at(side, 82), 362];
    return shape(
      limb([
        [wrist, 9.5],
        [[at(side, 58), 394], 10],
      ]),
      person.skin,
    );
  }
  const x = (v: number) => at(side, v - 8.5);
  const fingers = `M${x(92)} 432L${x(93)} 457M${x(98)} 432L${x(99)} 459M${x(104)} 430L${x(104)} 454`;
  const thumb = `M${x(86)} 412C${x(82)} 424 ${x(84)} 434 ${x(89)} 438`;
  return shape(
    path`M${x(91)} 392C${x(87)} 408 ${x(84)} 420 ${x(85)} 436C${x(86)} 448 ${x(90)} 460 ${x(97)} 460
      C${x(104)} 459 ${x(108)} 444 ${x(109)} 430C${x(109)} 416 ${x(107)} 404 ${x(106)} 392Z`,
    person.skin,
    { inner: line(fingers, person.shadow, 1.2, 0.8) + line(thumb, person.shadow, 1.3, 0.9) },
  );
}

/** Bottom edge of the trunk, and half its width at y = 240 and at that edge. */
export interface TrunkEnd {
  y: number;
  chest: number;
  waist: number;
}

export function chest({ y, chest: side, waist }: TrunkEnd = { y: 330, chest: 61, waist: 51 }): string {
  const slope = (x: (v: number) => number) => `${x(20.5)} 146C${x(30)} 158 ${x(44)} 165 ${x(60)} 172`;
  const trunk = path`M${left(20)} 112L${slope(left)}L${left(69)} 206L${left(side)} 240L${left(waist)} ${y}H${right(waist)}
    L${right(side)} 240L${right(69)} 206L${right(60)} 172C${right(44)} 165 ${right(30)} 158 ${right(20.5)} 146
    L${right(20)} 112Z`;
  const chinShadow = `M${left(20)} 130C${left(6)} 149 ${right(10)} 149 ${right(20)} 128V108H${left(20)}Z`;
  return (
    blob(trunk, person.skin) +
    blob(chinShadow, person.shadow, 'opacity=".75"') +
    both((s) => {
      const x = (v: number) => at(s, v);
      const collarbone = `M${x(34)} 166C${x(20)} 164 ${x(8)} 168 ${x(4)} 174`;
      const armpit = `M${x(66)} 208C${x(side + 2)} 218 ${x(side + 1)} 228 ${x(side + 1)} 238`;
      return (
        line(`M${x(20)} 112L${slope(x)}`, edge(person.skin), 1.3, 1) +
        line(collarbone + armpit, person.shadow, 1.5, 0.9)
      );
    })
  );
}

/** Draw a bare arm over its hand, so no line shows at the wrist. */
export function arm(side: number, pose: Pose): string {
  const [shoulder, ...rest] = armLine(side, pose);
  const wide = (width: number, share: number) => width + person.arm * share;
  const widths = [wide(14.5, 1), wide(13, 1), wide(12.5, 0.8), wide(9.5, 0.4), wide(9.5, 0.4)];
  const points = pose === 'pocket' ? [...rest, [at(side, 60), 394] as const] : rest;
  const middle = [shoulder, ...points].map((p, i) => [p, widths[i - 1] ?? 0] as const);
  const outer: Point[] = [
    [at(side, 60), 172],
    [at(side, 75), 181.5],
    [at(side, 85), 200],
  ];
  outer.push(...beside(middle, side).slice(1));
  const inner: Point[] = [...beside(middle, -side).slice(1).reverse(), [at(side, 66), 214]];
  const outside = `M${fixed(at(side, 60))} 172${curve(outer)}`;
  const d = `${outside}${through(inner, 'L')}Z`;
  return (
    hand(side, pose) +
    blob(d, person.skin) +
    blob(d, 'url(#g-sh)', 'opacity=".7"') +
    line(outside, edge(person.skin), 1.3, 1) +
    line(through(inner), edge(person.skin), 1.3, 1)
  );
}

const OUTER_LEG = [
  [60, 400],
  [57, 452],
  [53, 520],
  [52.5, 562],
  [54.5, 596],
  [57.5, 628],
  [55, 668],
  [52.5, 708],
] as const;
const INNER_LEG = [
  [34.5, 708],
  [32, 668],
  [26.5, 628],
  [26, 596],
  [24, 562],
  [19, 520],
  [8, 452],
  [2, 412],
] as const;

export const legs = () =>
  both((s) => {
    const x = (v: number) => at(s, v);
    const mirrored = (points: readonly Point[]) => points.map(([distance, y]): Point => [x(distance), y]);
    const [hip, ankle] = [`M${x(60)} 400`, `L${x(34.5)} 708`];
    const d = `${hip}${curve(mirrored(OUTER_LEG))}${ankle}${curve(mirrored(INNER_LEG))}Z`;
    const knee = `M${x(31)} 552C${x(28)} 562 ${x(30)} 572 ${x(35)} 577M${x(47)} 556C${x(49)} 564 ${x(47)} 571 ${x(43)} 576`;
    const calf = `M${x(51)} 602C${x(52)} 624 ${x(50)} 644 ${x(47)} 660`;
    return (
      blob(d, person.skin) +
      blob(d, 'url(#g-sh)', 'opacity=".7"') +
      line(d, edge(person.skin), 1.3, 1) +
      line(knee, person.shadow, 1.5, 0.85) +
      line(calf, person.shadow, 1.3, 0.55)
    );
  });
