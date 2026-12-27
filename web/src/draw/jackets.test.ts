import { beforeEach, describe, expect, it } from 'vitest';
import { CENTER } from './geometry.ts';
import { alone, body } from './index.ts';
import { GARMENTS, REFERENCE } from './samples.ts';

const blazer = GARMENTS.find((it) => it.id === 'blazer') ?? { id: '' };

/** The outlines of the drawing: the points of each path that ends a panel. */
const outlines = (svg: string) =>
  Array.from(
    svg.matchAll(/<path d="([^"]*)" fill="none" stroke="[^"]*" stroke-width="1.3" stroke-linejoin/g),
    ([, d]) => Array.from((d ?? '').matchAll(/(-?[\d.]+) (-?[\d.]+)/g), ([, x, y]) => [Number(x), Number(y)] as const),
  );

/** The closest that an outline comes to the center line between two heights. */
const closest = (points: readonly (readonly [number, number])[], top: number, bottom: number) =>
  Math.min(...points.filter(([, y]) => y >= top && y <= bottom).map(([x]) => Math.abs(x - CENTER)));

beforeEach(() => {
  body(REFERENCE);
});

describe('an open blazer', () => {
  const svg = () => alone(blazer, 'open', 325, null);

  it('keeps its lapels on the front', () => {
    const drawn = outlines(svg());
    const lapels = drawn.filter((points) => points[0]?.[1] === 141);
    const fronts = drawn.filter((points) => points[0]?.[1] === 149);
    expect([lapels.length, fronts.length]).toEqual([2, 2]);
    const edge = Math.min(...fronts.map((points) => closest(points, 150, 300)));
    for (const lapel of lapels) expect(closest(lapel, 150, 300)).toBeGreaterThanOrEqual(edge - 1);
  });

  it('keeps its buttons on the cloth', () => {
    const buttons = Array.from(
      svg().matchAll(/cx="([^"]*)" cy="(?:286|322)\.0" r="3"/g),
      ([, x]) => CENTER - Number(x),
    );
    expect(buttons).toHaveLength(2);
    for (const x of buttons) expect(x - 3).toBeGreaterThan(22);
  });
});
