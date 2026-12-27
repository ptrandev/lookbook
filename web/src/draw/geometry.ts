// 10 units are 1 inch. The figure is always 68 inches tall: crown at y = 50, heels at y = 742.
// The toes are closer to the viewer, so they sit lower, at y = 755.

import type { Point } from './types.ts';

/** x of the body's center line. */
export const CENTER = 180;
/** y of the point where the shoulder meets the neck. */
export const NECK = 150;
/** Half the width of a waistband. */
export const WAIST = 51;

export const left = (distance: number) => CENTER - distance;
export const right = (distance: number) => CENTER + distance;
/** x at a distance from the center line. `side` is -1 for left, 1 for right. */
export const at = (side: number, distance: number) => CENTER + side * distance;
export const fixed = (n: number) => n.toFixed(1);

/** Draw the left side, then the right side. */
export const both = (draw: (side: number) => string) => draw(-1) + draw(1);
export const repeat = (count: number, draw: (i: number) => string) =>
  Array.from({ length: count }, (_, i) => draw(i)).join('');

/** Parse a table of numbers: `'1,2,3 4,5,6'` gives [[1, 2, 3, 0], [4, 5, 6, 0]]. */
export const rows = (table: string) =>
  table.split(' ').map((row): readonly [number, number, number, number] => {
    const [x = 0, y = 0, a = 0, b = 0] = row.split(',').map(Number);
    return [x, y, a, b];
  });

/** Template tag for long SVG strings. Drops line breaks and indentation. */
export function path(strings: TemplateStringsArray, ...values: (string | number)[]): string {
  return strings.reduce((all, text, i) => all + String(values[i - 1] ?? '') + text.replace(/\n\s*/g, ''), '');
}

/** Smoothstep from 0 at `from` to 1 at `to`. */
export function ramp(v: number, from: number, to: number): number {
  const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/** Interpolate smoothly between [y, value] points. */
export function along(first: Point, ...rest: Point[]): (y: number) => number {
  return (y) => {
    let from = first;
    if (y < from[0]) return from[1];
    for (const to of rest) {
      if (to[0] > y) return from[1] + (to[1] - from[1]) * ramp(y, from[0], to[0]);
      from = to;
    }
    return from[1];
  };
}

type Cubic = readonly [number, number, number, number];

const cubic = (t: number, [a, b, c, d]: Cubic) => {
  const u = 1 - t;
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
};

/** Distance from the center at height y of a cubic curve that runs downward. */
export function curveAt(y: number, heights: Cubic, distances: Cubic): number {
  let low = 0;
  let high = 1;
  for (let i = 0; i < 20; i++) {
    const middle = (low + high) / 2;
    if (cubic(middle, heights) < y) low = middle;
    else high = middle;
  }
  return cubic(low, distances);
}

export const lerp = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** Smooth curve through the points. The path has to be at the first point already. */
export function curve(points: readonly Point[]): string {
  return points
    .slice(1)
    .map((to, i) => {
      const from = points[i] ?? to;
      const before = points[i - 1] ?? from;
      const after = points[i + 2] ?? to;
      const start = [from[0] + (to[0] - before[0]) / 6, from[1] + (to[1] - before[1]) / 6] as const;
      const end = [to[0] - (after[0] - from[0]) / 6, to[1] - (after[1] - from[1]) / 6] as const;
      return `C${fixed(start[0])} ${fixed(start[1])} ${fixed(end[0])} ${fixed(end[1])} ${fixed(to[0])} ${fixed(to[1])}`;
    })
    .join('');
}

/** Move to the first point, then curve through the rest. */
export function through(points: readonly Point[], command = 'M'): string {
  const [x, y] = points[0] ?? [0, 0];
  return `${command}${fixed(x)} ${fixed(y)}${curve(points)}`;
}

/** Points beside a line of `[point, half width]` pairs. `side` is -1 or 1. */
export function beside(line: readonly (readonly [Point, number])[], side: number): Point[] {
  return line.map(([p, half], i) => {
    const before = line[i - 1]?.[0] ?? p;
    const after = line[i + 1]?.[0] ?? p;
    const dx = after[0] - before[0];
    const dy = after[1] - before[1];
    const length = Math.hypot(dx, dy);
    return [p[0] + ((side * dy) / length) * half, p[1] - ((side * dx) / length) * half];
  });
}

/** Closed outline around a line of `[point, half width]` pairs. */
export function limb(line: readonly (readonly [Point, number])[]): string {
  return `${through(beside(line, -1))}${through(beside(line, 1).reverse(), 'L')}Z`;
}
