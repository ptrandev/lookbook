import { describe, expect, it } from 'vitest';
import {
  boots,
  cardigan,
  chinos,
  closet,
  dress,
  glasses,
  items,
  jacket,
  jeans,
  makeItem,
  shirt,
  tee,
} from '../test-utils.tsx';
import { piecesOf } from './pieces.ts';
import { randomOutfit, randomTucks } from './randomOutfit.ts';
import { hemOf, settle } from './settle.ts';

/** A seeded generator, so that a failure can be repeated. */
function seeded(seed: number) {
  let state = seed * 7919;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}
const RUNS = Array.from({ length: 300 }, (_, n) => randomOutfit(items, seeded(n + 1)));
const categoriesOf = (ids: string[]) => piecesOf(ids, closet).map((piece) => piece.category);

describe('randomOutfit', () => {
  it('uses owned pieces that are not always worn', () => {
    const used = new Set(RUNS.flatMap(({ picked }) => picked));
    expect([...used].sort()).toEqual(['boots', 'cardigan', 'chinos', 'dress', 'jacket', 'jeans', 'shirt', 'tee']);
  });
  it('makes complete outfits', () => {
    for (const { picked } of RUNS) {
      const categories = categoriesOf(picked);
      expect(categories).toContain('footwear');
      expect(categories.includes('dresses')).not.toBe(categories.includes('trousers'));
      expect(new Set(picked).size).toBe(picked.length);
    }
  });
  it('picks styles that the pieces have', () => {
    for (const { picked, tucked } of RUNS) {
      for (const [id, style] of Object.entries(tucked)) {
        expect(picked).toContain(id);
        expect(closet.get(id)?.styles).toContain(hemOf(style));
      }
      expect(Object.keys(settle(piecesOf(picked, closet), tucked))).not.toHaveLength(0);
    }
  });
  it('wears a dress if there is no other bottom', () => {
    expect(randomOutfit([tee, dress, boots], seeded(5)).picked).toContain('dress');
  });
  it('wears a sweater if there is no other top', () => {
    expect(randomOutfit([cardigan, jeans], seeded(5)).picked).toEqual(['cardigan', 'jeans']);
  });
  it('picks an accessory from a closet without clothes', () => {
    expect(randomOutfit([makeItem('cap', 'hats')], seeded(5)).picked).toEqual(['cap']);
    expect(randomOutfit([glasses], seeded(5)).picked).toEqual([]);
  });
});

describe('randomTucks', () => {
  it('keeps a top untucked over an untucked-only layer', () => {
    const camp = { ...shirt, tuck_rule: 'untucked-only' };
    for (let seed = 1; seed < 80; seed += 1) {
      expect(['out', 'open', 'roll']).toContain(randomTucks([camp, cardigan, chinos], seeded(seed)).cardigan);
    }
  });
  it('gives a jacket a front style', () => {
    expect(['open', 'mid', 'out']).toContain(randomTucks([tee, jacket], seeded(3)).jacket);
  });
  it('skips tops with a fixed tuck rule', () => {
    expect(randomTucks([{ ...tee, tuck_rule: 'tuck-only' }], seeded(3))).toEqual({});
  });
});
