import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import * as engine from './index.ts';
import * as sample from './samples.ts';

const { BODIES, CHINO, GARMENTS, JACKET, REFERENCE, RUNNER, SHIRT, SKIRT, SWEATER, TEE } = sample;

/** Hash a drawing without its generated ids. */
const hash = (svg: string) =>
  createHash('sha256')
    .update(svg.replace(/\b[cw]\d+\b/g, 'id'))
    .digest('hex')
    .slice(0, 16);
const draw = (items: sample.Sample[], tucks = {}) => engine.looks(items, tucks)[0]?.svg ?? '';

function check(svg: string) {
  expect(svg).toContain('<path');
  expect(svg).not.toMatch(/NaN|undefined|Infinity/);
  return hash(svg);
}

// The hashes catch accidental changes. After an intended change, look at the drawings, then run `npx vitest -u`.
beforeEach(() => {
  engine.body(REFERENCE);
  engine.marks({});
});

describe('drawings match the stored hashes', () => {
  it('garments', () => {
    expect(Object.fromEntries(GARMENTS.map((it) => [it.id, check(engine.piece(it))]))).toMatchSnapshot();
  });

  it.each(Object.keys(BODIES))('garments on the %s body', (name) => {
    engine.body(BODIES[name]);
    expect(Object.fromEntries(GARMENTS.map((it) => [it.id, check(draw([it]))]))).toMatchSnapshot();
  });

  it.each(['chino', 'skirt'])('tuck styles over the %s', (name) => {
    const bottom = name === 'skirt' ? SKIRT : CHINO;
    const styles = ['out', 'full', 'front', 'half', 'roll', 'ralph', 'open', 'full+undone'];
    const drawn = styles.map((style) => [
      style,
      ...[TEE, SHIRT, SWEATER, sample.CARDIGAN].map((it) => check(draw([it, bottom], { [it.id]: style }))),
    ]);
    expect(drawn).toMatchSnapshot();
  });

  it.each(['chino', 'skirt'])('tucked knits over a tee and a shirt with the %s', (name) => {
    const bottom = name === 'skirt' ? SKIRT : CHINO;
    const vest = GARMENTS.find((it) => it.id === 'vest') ?? SWEATER;
    const worn = [
      ...['front', 'half', 'ralph'].map((style) => [sample.CARDIGAN, style] as const),
      ...['front', 'half'].map((style) => [vest, style] as const),
    ];
    const drawn = worn.map(([it, style]) => [
      `${it.id} ${style}`,
      ...[TEE, SHIRT].map((under) => check(draw([under, it, bottom], { [under.id]: 'full', [it.id]: style }))),
      check(engine.alone(it, style, 325, true)),
    ]);
    expect(drawn).toMatchSnapshot();
  });

  it('jackets that are open or half zipped', () => {
    const jackets = GARMENTS.filter((it) => ['jacket', 'bomber', 'coach', 'puffer', 'parka', 'blazer'].includes(it.id));
    const drawn = jackets.map((it) => [it.id, ...['open', 'mid'].map((s) => check(draw([TEE, it], { [it.id]: s })))]);
    expect(drawn).toMatchSnapshot();
  });

  it('layered outfits', () => {
    const { BEANIE, BELT, CAP, CARDIGAN, DRESS, GLASSES, SCARF, TIE, WATCH } = sample;
    const outfits = {
      tie: draw([SHIRT, SWEATER, CHINO, TIE, BELT, RUNNER, WATCH], { shirt: 'full' }),
      open: draw([TEE, SHIRT, CARDIGAN, CHINO, CAP, SCARF], { shirt: 'open', cardigan: 'open' }),
      coat: draw([SHIRT, SWEATER, JACKET, CHINO, BEANIE, GLASSES], { shirt: 'full', jacket: 'open' }),
      dress: draw([TEE, DRESS, JACKET, BELT, RUNNER]),
      skirt: draw([SHIRT, SWEATER, { ...SKIRT, sock: '#ffffff' }, RUNNER, WATCH], { shirt: 'full', sweater: 'half' }),
      onlyTie: draw([TIE]),
    };
    expect(Object.entries(outfits).map(([name, svg]) => [name, check(svg)])).toMatchSnapshot();
  });

  it('hair without a hat and below each hat', () => {
    const styles = ['tousled', 'short', 'buzz', 'curly', 'bob', 'long', 'bun', 'none'];
    const drawn = styles.map((hair) => {
      const head = engine.head({ ...REFERENCE, hair });
      return [hair, check(head), check(draw([TEE, sample.CAP])), check(draw([TEE, sample.BEANIE]))];
    });
    expect(drawn).toMatchSnapshot();
  });
});

describe('ralph-tucked cardigan', () => {
  const svg = () => draw([TEE, sample.CARDIGAN, CHINO], { tee: 'full', cardigan: 'ralph' });
  const buttons = (drawing: string) => drawing.split('fill="#4a3524"').length - 1;

  it('shows the open buttons above the waistband', () => {
    expect(buttons(svg())).toBe(3);
  });

  it('differs from the other styles', () => {
    const styles = ['out', 'open', 'full', 'front', 'half', 'ralph', 'roll'];
    const drawn = styles.map((style) => hash(draw([TEE, sample.CARDIGAN, CHINO], { tee: 'full', cardigan: style })));
    expect(new Set(drawn).size).toBe(styles.length);
  });
});
