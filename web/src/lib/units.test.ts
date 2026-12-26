import { describe, expect, it } from 'vitest';
import { fromUnit, heightOptions, heightText, isUnit, rangeInUnit, toUnit } from './units.ts';

describe('units', () => {
  it('converts each centimeter to inches and back', () => {
    for (let cm = 60; cm <= 213; cm += 1) expect(toUnit(fromUnit(cm, 'cm'), 'cm')).toBe(cm);
  });
  it('rounds inches to halves', () => {
    expect(toUnit(38.3, 'in')).toBe(38.5);
    expect(fromUnit(38.3, 'in')).toBe(38.3);
  });
  it('rounds a range inward', () => {
    expect(rangeInUnit([26, 64], 'cm')).toEqual([67, 162]);
    expect(rangeInUnit([26, 64], 'in')).toEqual([26, 64]);
  });
  it('formats a height', () => {
    expect(heightText(69.69, 'in')).toBe('5 ft 9.5 in');
    expect(heightText(69.69, 'cm')).toBe('177 cm');
  });
  it('validates a stored unit', () => {
    expect([isUnit('cm'), isUnit('in'), isUnit('m')]).toEqual([true, true, false]);
  });
});

describe('heightOptions', () => {
  it('lists one option per inch', () => {
    expect(heightOptions([54, 84], 'in', 68)).toHaveLength(31);
  });
  it('adds a height between two steps', () => {
    const texts = heightOptions([54, 84], 'in', 69.5).map(({ text }) => text);
    expect(texts).toHaveLength(32);
    expect(texts).toContain('5 ft 9.5 in');
  });
  it('replaces the step with the same text', () => {
    const options = heightOptions([54, 84], 'cm', 68);
    expect(options.filter(({ text }) => text === '173 cm')).toEqual([{ inches: 68, text: '173 cm' }]);
  });
});
