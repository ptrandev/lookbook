import { beforeEach, describe, expect, it } from 'vitest';
import { garments } from './clean.ts';
import * as engine from './index.ts';
import { GARMENTS } from './samples.ts';

const MARKUP = '"><script>';
const clean = (item: object) => garments([{ id: 'x', slot: 'top', k: 'tee', col: '#336699', ...item }])[0];

beforeEach(() => {
  engine.marks({ sun: '<circle cx="8" cy="8" r="3" fill="#fedcba"/>' });
});

describe('garments', () => {
  it('drops items without a known slot', () => {
    expect(garments([null, 'tee', {}, { slot: 'cape' }, { slot: 'constructor' }])).toEqual([]);
  });

  it('replaces an unknown kind and color', () => {
    expect(clean({ k: 'constructor', col: 'red' })).toMatchObject({ k: 'tee', col: '#c4c4c4' });
  });

  it('leaves the color of watches and glasses open', () => {
    expect(clean({ slot: 'eyewear', k: 'glasses', col: undefined })?.col).toBe('');
  });

  it('clamps numbers and drops other values', () => {
    const it = clean({ len: 500, nb: 1, e: '7', quilt: NaN, sil: { hip: 1000, th: 'wide' } });
    expect(it).toMatchObject({ len: 62, nb: 2, sil: { hip: 110 } });
    expect(it).not.toHaveProperty('e');
    expect(it).not.toHaveProperty('quilt');
  });

  it('keeps known words only', () => {
    expect(clean({ neck: 'v', cut: 'constructor' })).toMatchObject({ neck: 'v', cut: undefined });
  });

  it('uses the id when there is no name', () => {
    expect(clean({ name: undefined })?.name).toBe('x');
    expect(clean({ name: {} })?.name).toBe('');
  });

  it('gives gats a toe and laces', () => {
    const gat = { slot: 'shoes', k: 'gat', col: '#ffffff' };
    expect(clean(gat)).toMatchObject({ toe: '#d3d4d7', lace: '#ffffff' });
    expect(clean({ ...gat, toe: '#112233' })?.toe).toBe('#112233');
  });

  it('accepts a color or true as fringe', () => {
    expect(clean({ fringe: '#112233' })?.fringe).toBe('#112233');
    expect(clean({ fringe: 'red' })?.fringe).toBe(true);
  });
});

describe('patterns', () => {
  it('fills in missing colors', () => {
    expect(clean({ c: ['#ffffff', 'blue'] })?.c).toEqual(['#ffffff', '#213e62', '#c2d1e0', '#274c74', '#adc2d6']);
  });

  it('uses a mark as a print when it has a tile size', () => {
    expect(clean({ pat: 'sun' })).not.toHaveProperty('pat');
    expect(clean({ pat: 'sun', tile: [16, 1000] })).toMatchObject({ pat: 'sun', tile: [16, 400] });
    expect(clean({ pat: 'sun', tile: [16] })).not.toHaveProperty('tile');
  });

  it('keeps known marks only', () => {
    expect(clean({ mark: ['sun', 'gone', 'small'], arm: 'sun' })).toMatchObject({
      mark: ['sun', 'small'],
      arm: ['sun'],
    });
  });

  it.each(['stripe', 'tartan', 'argyle', 'fairisle', 'blockprint', 'hibiscus', 'camo', 'linen', 'cable'])(
    'draws %s without colors',
    (pat) => {
      expect(engine.piece({ id: 'x', slot: 'top', k: 'tee', col: '#336699', pat })).toContain('<pattern');
    },
  );
});

describe('invalid values', () => {
  const texts = 'collar lining zip trim btn rib ribBand placket stitch stripes lace sole tab toe brim metal dial hands';
  const words = 'second strap sock name id layer mark arm pat sleevePat shape neck len e nb bq sw sg v n tile welt';
  const bad = Object.fromEntries(`${texts} ${words}`.split(' ').map((key) => [key, MARKUP]));

  it.each(GARMENTS.map((it) => [it.id, it]))('do not reach the drawing: %s', (_, it) => {
    for (const item of [
      { ...it, ...bad },
      { slot: it.slot, k: it.k, ...bad },
    ]) {
      const svg = engine.piece(item) + (engine.looks([item])[0]?.svg ?? '');
      expect(svg).toContain('<path');
      expect(svg).not.toMatch(/<script|NaN|undefined/);
    }
  });

  it('in the body fall back to the defaults', () => {
    const plain = (svg?: string) => svg?.replace(/\b[cw]\d+\b/g, 'id');
    engine.body({ chest: NaN, skin: MARKUP, hair: 'constructor', hairColor: 'red' });
    const invalid = engine.looks([])[0]?.svg;
    engine.body();
    expect(plain(invalid)).toBe(plain(engine.looks([])[0]?.svg));
  });
});
