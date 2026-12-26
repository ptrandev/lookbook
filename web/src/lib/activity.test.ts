import { describe, expect, it } from 'vitest';
import { actorOf, byDay, outfitOf, timeOfEntry } from './activity.ts';

const entry = (at: string, changes = {}) => ({ at, by: 'agent', did: 'added', text: '', ids: ['a'], ...changes });
const today = new Date('2026-12-26T12:00:00');

describe('activity', () => {
  it('groups by day', () => {
    const entries = [
      entry('2026-12-26T09:00:00'),
      entry('2026-12-26T08:00:00'),
      entry('2026-12-25T09:00:00'),
      entry('?'),
    ];
    const days = byDay(entries, today);
    expect(days.map(({ name }) => name)).toEqual(['Today', 'Yesterday', 'Earlier']);
    expect(days[0]?.entries).toHaveLength(2);
    expect(timeOfEntry(entry('?'))).toBeUndefined();
  });
  it('names the author', () => {
    expect(actorOf(entry('', { by: 'page' }))).toBe('You');
    expect(actorOf(entry('', { by: 'sync' }))).toBe('sync');
  });
  it('finds the outfit of an entry', () => {
    const outfits = [{ name: 'Office', ids: ['a'], tucked: {} }];
    expect(outfitOf(entry('', { did: 'outfit saved' }), outfits)?.name).toBe('Office');
    expect(outfitOf(entry('', { did: 'outfit saved', ids: ['b'] }), outfits)).toBeUndefined();
    expect(outfitOf(entry(''), outfits)).toBeUndefined();
  });
});
