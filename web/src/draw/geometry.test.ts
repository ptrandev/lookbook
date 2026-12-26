import { describe, expect, it } from 'vitest';
import { along, beside, both, curve, limb, path, ramp, rows, through } from './geometry.ts';

describe('path', () => {
  it('drops line breaks and indentation', () => {
    expect(path`M${1} 2
      L${3.5} 4Z`).toBe('M1 2L3.5 4Z');
  });

  it('keeps spaces inside a line', () => {
    expect(path`<path d="M0 0" fill="${'#fff'}"/>`).toBe('<path d="M0 0" fill="#fff"/>');
  });
});

it('parses rows of numbers', () => {
  expect(rows('1,2,3 4,-5,6,7')).toEqual([
    [1, 2, 3, 0],
    [4, -5, 6, 7],
  ]);
});

it('draws left before right', () => {
  expect(both((side) => `${side};`)).toBe('-1;1;');
});

it('clamps ramp to its range', () => {
  expect([-5, 0, 5, 10, 20].map((v) => ramp(v, 0, 10))).toEqual([0, 0, 0.5, 1, 1]);
});

it('interpolates between points and holds the end values', () => {
  const at = along([10, 1], [20, 3], [30, 7]);
  expect([0, 10, 15, 20, 25, 99].map(at)).toEqual([1, 1, 2, 3, 5, 7]);
});

describe('curves', () => {
  const line = [
    [0, 0],
    [0, 10],
    [0, 20],
  ] as const;

  it('ends each segment at its point', () => {
    expect(curve(line)).toBe('C0.0 1.7 0.0 6.7 0.0 10.0C0.0 13.3 0.0 18.3 0.0 20.0');
  });

  it('starts at the first point', () => {
    expect(through(line)).toMatch(/^M0\.0 0\.0C/);
    expect(through([], 'L')).toBe('L0.0 0.0');
  });

  it('places points beside a line', () => {
    const wide = line.map((p) => [p, 3] as const);
    expect(beside(wide, 1).map(([x]) => x)).toEqual([3, 3, 3]);
    expect(beside(wide, -1).map(([x]) => x)).toEqual([-3, -3, -3]);
  });

  it('closes a limb', () => {
    expect(limb(line.map((p) => [p, 3] as const))).toMatch(/^M-3\.0 0\.0C.*L3\.0 20\.0C.*Z$/);
  });
});
