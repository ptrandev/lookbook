import { describe, expect, it } from 'vitest';
import { dayNameOf, timeOf } from './dates.ts';

const today = new Date('2026-12-26T23:00:00');

describe('dates', () => {
  it.each([
    ['2026-12-26', 'Today'],
    ['2026-12-25', 'Yesterday'],
    ['2026-12-27', 'Tomorrow'],
    ['2026-12-20', 'Sunday, December 20'],
    ['2025-06-01', 'Sunday, June 1, 2025'],
  ])('names %s', (day, name) => {
    expect(dayNameOf(day, today)).toBe(name);
  });
  it('formats a time', () => {
    expect(timeOf(new Date('2026-12-26T14:05:00'))).toMatch(/^2:05\sPM$/);
  });
});
