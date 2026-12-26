import { describe, expect, it } from 'vitest';
import { CENTER } from './geometry.ts';
import { tuckEdge } from './torso.ts';

const WAISTBAND = 325;
const heights = (hem: number) => tuckEdge({ style: 'front', y: WAISTBAND }, 9, hem).map(([, y]) => y - WAISTBAND);

describe('front tuck', () => {
  it('shows the waistband at the center and covers it at the sides', () => {
    const below = heights(420);
    expect(Math.min(...below)).toBeCloseTo(1);
    expect(below[0]).toBeGreaterThan(20);
    expect(below[0]).toBeLessThan(35);
    expect(below).toEqual(below.toReversed());
  });

  it('ends at the hem of a short top', () => {
    expect(heights(WAISTBAND + 12)[0]).toBeCloseTo(12);
  });
});

it('hangs down to the hem on the left side of a half tuck', () => {
  const edge = tuckEdge({ style: 'half', y: WAISTBAND }, 9, 420);
  const [first, last] = [edge[0], edge.at(-1)];
  expect(first?.[0]).toBeLessThan(CENTER);
  expect(first?.[1]).toBeCloseTo(412);
  expect(last?.[1]).toBeLessThan(360);
});
