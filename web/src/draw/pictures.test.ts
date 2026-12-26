import { beforeEach, describe, expect, it } from 'vitest';
import * as engine from './index.ts';
import { BELT, CHINO, DRESS, JACKET, REFERENCE, SCARF, SHIRT, SWEATER, TEE, WATCH } from './samples.ts';

beforeEach(() => {
  engine.body(REFERENCE);
  engine.marks({});
});

describe('looks', () => {
  it('returns one figure by default', () => {
    expect(engine.looks([TEE, SWEATER]).map((view) => view.label)).toEqual(['']);
  });

  it('takes off one layer at a time', () => {
    const views = engine.looks([TEE, SWEATER, JACKET, SCARF], {}, true);
    expect(views.map((view) => view.label)).toEqual(['All layers', 'jacket off', 'sweater off']);
    expect(views.map((view) => view.svg.includes('scarf'))).toEqual([true, false, false]);
  });

  it('escapes names in the label', () => {
    const svg = engine.looks([{ ...TEE, name: '"><b>Tee' }])[0]?.svg;
    expect(svg).toContain('aria-label="Drawing of the outfit: bTee"');
  });

  it('widens the picture for a wide body', () => {
    expect(engine.looks([])[0]?.svg).toContain('viewBox="34 8 292 762"');
    engine.body({ ...REFERENCE, chest: 52, waist: 50, hips: 52 });
    const [x = 0, , width = 0] =
      /viewBox="([^"]*)"/
        .exec(engine.looks([])[0]?.svg ?? '')?.[1]
        ?.split(' ')
        .map(Number) ?? [];
    expect(width).toBeGreaterThan(292);
    expect(x + width / 2).toBe(180);
  });
});

it('returns an empty string for an unknown garment', () => {
  expect(engine.piece({ slot: 'cape' })).toBe('');
  expect(engine.alone(undefined)).toBe('');
});

it('draws a garment without its back', () => {
  const [full, band, none] = [true, false, null].map((back) => engine.alone(SHIRT, 'open', 325, back));
  expect(band).toContain('<mask');
  expect(full).not.toContain('<mask');
  expect((none ?? '').length).toBeLessThan((band ?? '').length);
});

it('fills the opening of a ralph-tucked shirt with its back', () => {
  const inside = (back: boolean) => /155 374\.[56]/.test(engine.alone(SHIRT, 'ralph', 325, back));
  expect([inside(true), inside(false)]).toEqual([true, false]);
});

it.each([CHINO, SCARF, WATCH])('draws $id alone', (it) => {
  expect(engine.alone(it)).toContain('viewBox="-20 0 400 770"');
});

it('draws closet marks', () => {
  engine.marks({ sun: '<circle cx="220" cy="220" r="5" fill="#fedcba"/>' });
  expect(engine.piece({ ...TEE, mark: ['sun', 'argyle', 'small'] })).toContain('#fedcba');
  expect(engine.looks([{ ...SWEATER, arm: 'sun' }])[0]?.svg).toContain('#fedcba');
});

it('adds the shared gradient to a file', () => {
  expect(engine.defs()).toContain('id="g-sh"');
  expect(engine.defs()).not.toContain('style=');
  expect(engine.file(engine.piece(TEE))).toMatch(/^<svg [^>]*><defs>.*id="g-sh"/);
});

describe('a closed dress', () => {
  const dress = { ...DRESS, shape: 'fitted', sleeveless: true, e: 3 };
  const trunk = (svg = '') => /M160 112[^"]*/.exec(svg)?.[0] ?? '';

  it.each([[], [BELT]])('hides the trunk below the armpits', (...extra) => {
    expect(trunk(engine.looks([dress, ...extra])[0]?.svg)).toContain('L120 240L121 248H239');
  });

  it('cuts off the tops below it', () => {
    expect(engine.looks([TEE, dress])[0]?.svg).toContain('M-200 0H560V248H-200Z');
  });

  it('leaves the trunk as it is when the dress is open', () => {
    expect(trunk(engine.looks([dress], { dress: 'open' })[0]?.svg)).toContain('L129 330H231');
  });
});
