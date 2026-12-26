// Warp shapes drawn for the reference body to fit the current person.

import { CENTER, along, fixed, ramp } from './geometry.ts';
import { person } from './person.ts';
import type { Fit, Piece, Point, Pose } from './types.ts';

const placed = (x: number, y: number, fit: Fit) => fixed(CENTER + Math.sign(x - CENTER) * fit(Math.abs(x - CENTER), y));

/** Return the total offset of a relative path command. */
function step(command: string, n: readonly number[]): [number, number] {
  const size = { l: 2, m: 2, q: 4, c: 6 }[command] ?? 1;
  let x = 0;
  let y = 0;
  n.forEach((v, i) => {
    if (command === 'h' || (command !== 'v' && i % size === size - 2)) x += v;
    if (command === 'v' || (size > 1 && i % size === size - 1)) y += v;
  });
  return [x, y];
}

/** Warp absolute points. Relative commands keep their size, so pockets and buckles don't stretch. */
function movePath(d: string, fit: Fit): string {
  let x = 0;
  let y = 0;
  const to = (nextX: number, nextY: number) => {
    x = nextX;
    y = nextY;
    return `${placed(x, y, fit)} ${fixed(y)}`;
  };
  const segment = (command: string, n: readonly number[]): string => {
    if (command === 'H') return n.map((v) => `L${to(v, y)}`).join('');
    if (command === 'V') return n.map((v) => `L${to(x, v)}`).join('');
    if (command === command.toLowerCase() && command !== 'z') {
      const [dx, dy] = step(command, n);
      x += dx;
      y += dy;
      return command + n.join(' ');
    }
    return command + n.flatMap((v, i) => (i % 2 ? [] : [to(v, n[i + 1] ?? 0)])).join(' ');
  };
  return Array.from(d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g), ([, command = '', rest = '']) =>
    segment(command, (rest.match(/-?\d*\.?\d+/g) ?? []).map(Number)),
  ).join('');
}

const SHAPES = /<!--m-->[^]*?<!--\/m-->|<pattern[^]*?<\/pattern>| d="([^"]*)"| cx="([^"]*)" cy="([^"]*)"/g;

/** Warp all paths and circles of a drawing. Pattern tiles and marks stay as they are. */
export function bend(svg: string, fit: Fit): string {
  if (!(person.chest || person.waist || person.hips || person.shoulder)) return svg;
  return svg.replace(SHAPES, (all, d?: string, x?: string, y?: string) => {
    if (d) return ` d="${movePath(d, fit)}"`;
    return x && y ? ` cx="${placed(Number(x), Number(y), fit)}" cy="${y}"` : all;
  });
}

const widen =
  (extra: (y: number) => number): Fit =>
  (distance, y) =>
    distance + extra(y) * ramp(distance, 16, 52);

export const overBody: Fit = (distance, y) => widen(person.widerAt)(distance, y);

/** How closely a garment follows a narrow waist, from 0 to 1. */
function cling({ k, cut, shape }: Piece): number {
  if (shape === 'fitted' || shape === 'full' || shape === 'wrap') return 1;
  if (k === 'tank') return 0.9;
  return k === 'blazer' || cut === 'slim' ? 0.7 : 0.4;
}

/**
 * Fit for tops. They hang from chest and hips, and follow the waist at `tuck`, the y of the waistband.
 * A tucked layer below another top has the fit of the closest top that hangs out, so it can't show beside it.
 */
export function overTrunk(it: Piece, tuck = 0): Fit {
  const { chest, waist, hips, shoulder, widerAt } = person;
  const middle = (chest + hips) / 2;
  const loose = Math.max(waist, middle + (waist - middle) * (it.covered ? 1 : cling(it)));
  const hem = Math.max(hips + Math.min(5, Math.max(0, hips) * 0.3), chest * 0.6 + hips * 0.4);
  const lower: Point[] =
    tuck && !it.covered
      ? [
          [tuck - 34, loose],
          [tuck + 6, widerAt(tuck + 6)],
        ]
      : [
          [308, loose],
          [388, hem],
        ];
  return widen(along([150, 0], [180, shoulder], [246, chest], ...lower));
}

/** Extra distance of an arm at height y. */
export function widerAtArm(pose: Pose): (y: number) => number {
  const { chest, waist, hips, shoulder, arm } = person;
  const elbow = Math.max(chest, waist * 0.95, hips * 0.8) + arm;
  const wrist = pose === 'pocket' ? hips : Math.max(hips, chest * 0.75, waist * 0.9) + arm;
  return along([150, 0], [180, shoulder], [246, chest + arm], [320, elbow], [376, wrist]);
}
export const alongArm = (pose: Pose) => widen(widerAtArm(pose));

/** Fit for legs: wider on the outside, shifted as a whole at the feet. */
export function alongLegs(crotch: number): Fit {
  const { waist, hips, foot } = person;
  const outer = along(
    [150, 0],
    [308, waist],
    [388, hips],
    [460, hips * 0.9],
    [565, hips * 0.55],
    [650, foot + hips * 0.05],
  );
  const inner = along([crotch, 0], [650, foot]);
  return (distance, y) => distance + inner(y) + (outer(y) - inner(y)) * ramp(distance, y < crotch ? 16 : 4, 50);
}
export const atFeet: Fit = (distance) => distance + person.foot;
