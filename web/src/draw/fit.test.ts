import { beforeEach, describe, expect, it } from 'vitest';
import { bend } from './fit.ts';
import { body } from './person.ts';
import { REFERENCE } from './samples.ts';

const wider = (distance: number) => distance + 10;

describe('bend', () => {
  beforeEach(() => {
    body({ ...REFERENCE, chest: 40 });
  });

  it('returns the drawing unchanged for the reference body', () => {
    body(REFERENCE);
    const svg = '<path d="M100 200L260 200Z"/>';
    expect(bend(svg, wider)).toBe(svg);
  });

  it('moves both sides away from the center', () => {
    expect(bend('<path d="M100 200L260 200Z"/>', wider)).toBe('<path d="M90.0 200.0L270.0 200.0Z"/>');
    expect(bend('<circle cx="100" cy="50" r="2"/>', wider)).toBe('<circle cx="90.0" cy="50" r="2"/>');
  });

  it('turns H and V into lines', () => {
    expect(bend('<path d="M100 200H260V300"/>', wider)).toBe('<path d="M90.0 200.0L270.0 200.0L270.0 300.0"/>');
  });

  it('keeps the size of relative steps', () => {
    const d = 'M200 100h20v5l2 3q1 1 4 4V50';
    expect(bend(`<path d="${d}"/>`, wider)).toBe('<path d="M210.0 100.0h20v5l2 3q1 1 4 4L236.0 50.0"/>');
  });

  it('leaves pattern tiles and marks alone', () => {
    const svg = '<pattern id="w1"><path d="M0 0L4 4"/></pattern><!--m--><path d="M200 100L210 90"/><!--/m-->';
    expect(bend(svg, wider)).toBe(svg);
  });
});
