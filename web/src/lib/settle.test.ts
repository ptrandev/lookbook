import { describe, expect, it } from 'vitest';
import { cardigan, dress, jacket, shirt, tee, tie } from '../test-utils.tsx';
import {
  buttoningOf,
  hasOpenCollar,
  hasRolledSleeves,
  hemOf,
  settle,
  withButtoning,
  withCollar,
  withHem,
  withSleeves,
} from './settle.ts';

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

describe('sleeves and buttons', () => {
  it('rolls the long sleeves under rolled ones', () => {
    expect(settle([tee, shirt, cardigan], { cardigan: 'out+sleeves' })).toEqual({
      tee: 'out',
      shirt: 'out+sleeves',
      cardigan: 'out+sleeves',
    });
    expect(settle([shirt, jacket], { shirt: 'out+sleeves' })).toEqual({ shirt: 'out+sleeves', jacket: 'open' });
    expect(settle([tee], { tee: 'out+sleeves' })).toEqual({ tee: 'out' });
  });
  it('opens the buttons of a cardigan that hangs out', () => {
    expect(settle([cardigan], { cardigan: 'out+bottom2' })).toEqual({ cardigan: 'out+bottom2' });
    expect(settle([cardigan], { cardigan: 'full+bottom2' })).toEqual({ cardigan: 'full' });
    expect(settle([shirt], { shirt: 'out+bottom2' })).toEqual({ shirt: 'out' });
  });
});

describe('style names', () => {
  it('changes one part and keeps the others', () => {
    const style = 'out+sleeves+bottom1';
    expect([hasRolledSleeves(style), buttoningOf(style), hasOpenCollar(style)]).toEqual([true, 'bottom1', false]);
    expect(withHem(style, 'full')).toBe('full+sleeves+bottom1');
    expect(withCollar(style, true)).toBe('out+collar+sleeves+bottom1');
    expect(withSleeves(style, false)).toBe('out+bottom1');
    expect(withButtoning(style, 'middle')).toBe('out+sleeves+middle');
    expect(withButtoning(style)).toBe('out+sleeves');
  });
  it('splits and joins the collar suffix', () => {
    expect(hemOf('full+collar')).toBe('full');
    expect(hasOpenCollar('full+collar')).toBe(true);
    expect(withCollar('full+collar', false)).toBe('full');
  });
});
