// How garments look when they are worn in a certain way: tucked in, partly buttoned, or with rolled sleeves.

import { beforeEach, describe, expect, it } from 'vitest';
import * as engine from './index.ts';
import * as sample from './samples.ts';

const { CARDIGAN, CHINO, SHIRT, SKIRT, SWEATER, TEE, WATCH } = sample;
const draw = (items: sample.Sample[], tucks = {}) => engine.looks(items, tucks)[0]?.svg ?? '';

beforeEach(() => {
  engine.body(sample.REFERENCE);
});

describe('waistband', () => {
  // The front of the band sags to about 2 units below its corners at y = 325. The cloth behind it has to sag more, or it
  // shows above the band and looks like its back.
  it('hides the top of the trousers', () => {
    const legs = Array.from(engine.piece(CHINO).matchAll(/d="M180 ([\d.]+)C[^"]*Z"/g), ([, y]) => Number(y));
    expect(legs.length).toBeGreaterThan(1);
    expect(Math.min(...legs)).toBeGreaterThan(325 + 4);
  });

  it('hides the top of a skirt', () => {
    expect(engine.piece(SKIRT)).toMatch(/C200(?:\.0)? 334(?:\.0)? 160(?:\.0)? 334(?:\.0)? 132(?:\.0)? 325(?:\.0)?Z/);
  });
});

describe('full tuck', () => {
  const SHIRT_COLOR = '#bcd0e8';
  const isOver = (svg: string) => svg.lastIndexOf(`fill="${SHIRT_COLOR}"`) > svg.indexOf('fill="#b7a37e"');

  it('hangs over the waistband unless another top covers it', () => {
    const shirt = { ...SHIRT, long: false, neck: 'crew', pocket: false }; // no sleeves or collar on top
    expect(isOver(draw([shirt, CHINO], { shirt: 'full' }).split('M256')[0] ?? '')).toBe(true);
    expect(isOver(draw([shirt, SWEATER, CHINO], { shirt: 'full' }))).toBe(false);
  });

  it('tucks in a cardigan with its band', () => {
    const svg = draw([TEE, CARDIGAN, CHINO], { tee: 'full', cardigan: 'full' });
    expect(svg).not.toContain('411.9'); // its hem
    expect(svg.split('fill="#4a3524"').length - 1).toBe(2);
  });
});

describe('cardigan buttons', () => {
  const buttons = (style: string) => {
    const svg = draw([TEE, CARDIGAN, CHINO], { cardigan: style });
    const found = svg.matchAll(/cx="([^"]*)" cy="[^"]*" r="3" fill="#4a3524"/g);
    return Array.from(found, ([, x]) => (Number(x) === 180 ? 'closed' : 'open'));
  };
  const open = (...states: string[]) => states.map((state) => (state === 'o' ? 'open' : 'closed'));

  it.each([
    ['out', open('c', 'c', 'c', 'c', 'c')],
    ['out+bottom1', open('c', 'c', 'c', 'c', 'o')],
    ['out+bottom2', open('c', 'c', 'c', 'o', 'o')],
    ['out+middle', open('o', 'c', 'c', 'o', 'o')],
  ])('%s', (style, states) => {
    expect(buttons(style)).toEqual(states);
  });

  it.each([2, 3, 8])('keeps at least one of %i closed', (nb) => {
    for (const style of ['bottom1', 'bottom2', 'middle']) {
      const svg = draw([{ ...CARDIGAN, nb }, CHINO], { cardigan: `out+${style}` });
      expect(svg).toMatch(/cx="180.0" cy="[^"]*" r="3" fill="#4a3524"/);
      expect(svg).not.toMatch(/NaN|undefined/);
    }
  });
});

describe('rolled sleeves', () => {
  /** The skin of a bare arm starts at the shoulder. */
  const hasBareArms = (svg: string) => svg.includes('M120.0 172');

  it('shows the lower arms', () => {
    expect(hasBareArms(draw([SHIRT, CHINO]))).toBe(false);
    expect(hasBareArms(draw([SHIRT, CHINO], { shirt: 'out+sleeves' }))).toBe(true);
  });

  it('shows the shirt cuff below a rolled sweater sleeve only', () => {
    const cuffs = (tucks: object) => draw([SHIRT, SWEATER, CHINO, WATCH], tucks).split('#c1d4ea').length;
    expect(cuffs({ shirt: 'out+sleeves', sweater: 'out+sleeves' })).toBeGreaterThan(cuffs({ shirt: 'out+sleeves' }));
  });

  it('leaves short sleeves alone', () => {
    expect(draw([TEE, CHINO], { tee: 'out+sleeves' }).length).toBe(draw([TEE, CHINO]).length);
  });

  it('is drawn for each top with long sleeves', () => {
    const tops = sample.GARMENTS.filter((it) => it.slot === 'top' && it.long === true);
    for (const top of tops) {
      const svg = draw([top], { [top.id]: 'out+sleeves' });
      expect(svg, top.id).not.toMatch(/NaN|undefined|Infinity/);
      expect(hasBareArms(svg), top.id).toBe(true);
    }
  });
});
