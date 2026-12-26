import { describe, expect, it } from 'vitest';
import { cardigan, dress, jacket, shirt, tee, tie } from '../test-utils.tsx';
import { hasOpenCollar, hemOf, settle, withCollar } from './settle.ts';

describe('settle', () => {
  it('leaves a single top untucked', () => {
    expect(settle([tee], {})).toEqual({ tee: 'out' });
  });
  it('opens a jacket and an outer shirt over another layer', () => {
    expect(settle([tee, jacket], {})).toEqual({ tee: 'out', jacket: 'open' });
    expect(settle([tee, shirt], {})).toEqual({ tee: 'out', shirt: 'open' });
  });
  it('buttons a shirt with a tie', () => {
    expect(settle([tee, shirt, tie], { shirt: 'full+collar' })).toEqual({ tee: 'full', shirt: 'full' });
  });
  it('tucks in the layers under a tucked top', () => {
    expect(settle([tee, shirt], { shirt: 'front' })).toEqual({ tee: 'full', shirt: 'front' });
  });
  it('keeps tops over a dress untucked', () => {
    expect(settle([dress, cardigan], { cardigan: 'full' })).toEqual({ dress: 'out', cardigan: 'out' });
  });
  it('uses the default when the requested style is unavailable', () => {
    expect(settle([tee], { tee: 'open' })).toEqual({ tee: 'out' });
  });
  it('uses the default tuck of a piece', () => {
    expect(settle([{ ...shirt, tuck: 'full' }], {})).toEqual({ shirt: 'full' });
  });
  it('opens the collar of a buttoned shirt only', () => {
    expect(settle([shirt], { shirt: 'full+collar' })).toEqual({ shirt: 'full+collar' });
    expect(settle([tee, shirt], { shirt: 'open+collar' })).toEqual({ tee: 'out', shirt: 'open' });
  });
});

describe('style names', () => {
  it('splits and joins the collar suffix', () => {
    expect(hemOf('full+collar')).toBe('full');
    expect(hasOpenCollar('full+collar')).toBe(true);
    expect(withCollar('full+collar', false)).toBe('full');
  });
});
