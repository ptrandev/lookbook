import { describe, expect, it } from 'vitest';
import { chinos, items, jeans, shirt } from '../test-utils.tsx';
import { filterTitle, matches, optionsFor, readFilters, withFilter } from './filters.ts';

const filters = (query: string) => readFilters(new URLSearchParams(query));

describe('matches', () => {
  it('searches all words in brand, type, color, and category', () => {
    expect(matches(jeans, filters('search=demo+TROUSERS'))).toBe(true);
    expect(matches(jeans, filters('search=demo+red'))).toBe(false);
  });
  it('applies each filter except the skipped one', () => {
    expect(matches(shirt, filters('formality=2'))).toBe(true);
    expect(matches(jeans, filters('formality=2'))).toBe(false);
    expect(matches(jeans, filters('formality=2'), 'formality')).toBe(true);
    expect(matches(chinos, filters('kind=stand-in&category=trousers'))).toBe(true);
  });
});

describe('optionsFor', () => {
  it('counts the pieces that match the other filters', () => {
    expect(optionsFor('formality', items, filters('category=trousers'))).toEqual([
      { value: '1', name: 'Casual', count: 2 },
    ]);
  });
  it('keeps the active option without matches', () => {
    expect(optionsFor('formality', items, filters('category=trousers&formality=3'))).toContainEqual({
      value: '3',
      name: 'Dressy',
      count: 0,
    });
  });
});

describe('withFilter', () => {
  it('sets and removes a parameter', () => {
    expect(withFilter(new URLSearchParams('search=a'), 'warmth', '2').toString()).toBe('search=a&warmth=2');
    expect(withFilter(new URLSearchParams('search=a'), 'search', '').toString()).toBe('');
  });
});

describe('filterTitle', () => {
  it('joins the active filters', () => {
    expect(filterTitle(filters('category=shirts&formality=2'))).toBe('Smart-casual, Shirts');
    expect(filterTitle(filters('category=unknown'))).toBe('');
  });
});
