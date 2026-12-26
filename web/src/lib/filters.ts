// The search and filters are stored in the URL query.

import { CATEGORY_NAMES, FORMALITY_NAMES, PHOTO_NAMES, WARMTH_NAMES } from './names.ts';
import { label } from './pieces.ts';
import type { Item } from './types.ts';

export type FilterKey = 'category' | 'formality' | 'warmth' | 'kind';
export type Filters = Record<FilterKey, string> & { search: string };

export const FILTER_GROUPS: { key: FilterKey; title: string; names: Record<string, string> }[] = [
  { key: 'category', title: 'Category', names: CATEGORY_NAMES },
  { key: 'formality', title: 'Formality', names: FORMALITY_NAMES },
  { key: 'warmth', title: 'Warmth', names: WARMTH_NAMES },
  { key: 'kind', title: 'Photo', names: PHOTO_NAMES },
];

export function readFilters(address: URLSearchParams): Filters {
  const read = (key: string) => address.get(key) ?? '';
  return {
    category: read('category'),
    formality: read('formality'),
    warmth: read('warmth'),
    kind: read('kind'),
    search: read('search'),
  };
}

/** Returns a copy with one parameter changed. An empty value removes it. */
export function withFilter(address: URLSearchParams, key: FilterKey | 'search', value: string): URLSearchParams {
  const next = new URLSearchParams(address);
  if (value) next.set(key, value);
  else next.delete(key);
  return next;
}

function matchesSearch(piece: Item, search: string): boolean {
  const text = [label(piece), piece.item, piece.color, CATEGORY_NAMES[piece.category]].join(' ').toLowerCase();
  return search
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
}

/** Checks a piece against the search and all filters except `skip`. */
export function matches(piece: Item, filters: Filters, skip?: FilterKey): boolean {
  const passes = ({ key }: { key: FilterKey }) => key === skip || !filters[key] || String(piece[key]) === filters[key];
  return matchesSearch(piece, filters.search) && FILTER_GROUPS.every(passes);
}

export interface FilterOption {
  value: string;
  name: string;
  count: number;
}

/** The options of a filter that match at least one piece, with counts. */
export function optionsFor(key: FilterKey, items: Item[], filters: Filters): FilterOption[] {
  const names = FILTER_GROUPS.find((group) => group.key === key)?.names ?? {};
  const rest = items.filter((piece) => matches(piece, filters, key));
  return Object.entries(names)
    .map(([value, name]) => ({ value, name, count: rest.filter((piece) => String(piece[key]) === value).length }))
    .filter(({ value, count }) => count > 0 || value === filters[key]);
}

/** Joins the names of the active filters. */
export function filterTitle(filters: Filters): string {
  return FILTER_GROUPS.toReversed()
    .map(({ key, names }) => names[filters[key]])
    .filter(Boolean)
    .join(', ');
}
