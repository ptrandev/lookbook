import { beforeEach, describe, expect, it } from 'vitest';
import { garments } from './clean.ts';
import { arrange } from './layers.ts';
import { ease, hem, waistY } from './measure.ts';
import { body } from './person.ts';
import { BELT, CHINO, DRESS, JACKET, REFERENCE, SHIRT, SKIRT, SWEATER, TEE, TIE, type Sample } from './samples.ts';

const layers = (items: Sample[], tucks = {}) => arrange(garments(items), tucks);
const kinds = (items: Sample[], tucks = {}) => layers(items, tucks).tops.map((it) => it.k);

beforeEach(() => {
  body(REFERENCE);
});

describe('basics', () => {
  it('adds a tee and chinos', () => {
    const { tops, bottom } = layers([]);
    expect([tops.map((it) => it.k), bottom?.k]).toEqual([['tee'], 'chino']);
  });

  it('adds a shirt below a tie', () => {
    expect(layers([TIE]).tops).toMatchObject([{ k: 'shirt', tied: true, tuck: 'full' }]);
  });

  it('adds a tank below an open shirt on a curved body', () => {
    expect(kinds([SHIRT], { shirt: 'open' })).toEqual(['shirt']);
    body({ ...REFERENCE, shape: 'curved' });
    expect(kinds([SHIRT], { shirt: 'open' })).toEqual(['tank', 'shirt']);
    expect(kinds([SHIRT], { shirt: 'full' })).toEqual(['shirt']);
  });

  it('adds no trousers to a dress', () => {
    expect(layers([DRESS])).toMatchObject({ bottom: undefined, bareLegs: true });
  });

  it('adds nothing for a picture without a person', () => {
    const { tops, bottom } = arrange(garments([SHIRT]), {}, { waist: 325, back: true });
    expect([tops.length, bottom]).toEqual([1, undefined]);
  });
});

describe('tuck styles', () => {
  it('splits the style and the open buttons', () => {
    expect(layers([SHIRT], { shirt: 'full+undone' }).tops).toMatchObject([{ tuck: 'full', undone: true, open: false }]);
  });

  it('gives a front tuck a soft hem over a skirt', () => {
    expect(layers([TEE, CHINO], { tee: 'front' }).tops[0]?.front).toEqual({ style: 'front', y: 325, soft: false });
    expect(layers([TEE, SKIRT], { tee: 'half' }).tops[0]?.front).toEqual({ style: 'half', y: 325, soft: true });
  });

  it('rolls a hem up to the waistband', () => {
    const { tops, waist } = layers([SHIRT, CHINO], { shirt: 'roll' });
    expect(tops.map(hem)).toEqual([waist + 13]);
  });

  it('opens the collar of an open or ralph-tucked shirt', () => {
    const tie = ['open', 'ralph', 'full'].map((style) => layers([SHIRT, TIE], { shirt: style }).tops[0]);
    expect(tie.map((it) => [it?.apart, it?.tied])).toEqual([
      [true, false],
      [true, false],
      [false, true],
    ]);
  });
});

describe('layers', () => {
  it('keeps each layer narrower than the next one', () => {
    const { tops } = layers([{ ...TEE, e: 20 }, { ...SWEATER, e: 16 }, JACKET]);
    expect(tops.map(ease)).toEqual([7, 10, 13]);
  });

  it('narrows a skirt below the hem of a top', () => {
    const { bottom } = layers([SHIRT, SWEATER, SKIRT], { shirt: 'full', sweater: 'half' });
    expect(bottom?.covers).toHaveLength(1);
    expect(bottom?.covers?.[0]).toMatchObject({ leftOnly: true });
  });

  it('marks tucked layers below a half tuck', () => {
    const { tops } = layers([TEE, SWEATER, JACKET, CHINO], { tee: 'full', sweater: 'half' });
    expect(tops.map((it) => it.underHalf)).toEqual([true, false, false]);
  });

  it('puts a belt on a dress without trousers', () => {
    expect(layers([DRESS, BELT]).tops[0]?.belted).toBe(true);
    expect(layers([DRESS, BELT, CHINO]).tops[0]?.belted).toBe(false);
  });

  it('takes the waistband from the bottom', () => {
    const { waist, bottom } = layers([TEE, { ...CHINO, waist: 19 }]);
    expect(waist).toBe(340);
    expect(bottom && waistY(bottom)).toBe(340);
  });
});
