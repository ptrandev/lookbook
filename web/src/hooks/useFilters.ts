import { useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { readFilters } from '../lib/filters.ts';

/** Reads the search and filters from the URL. */
export function useFilters() {
  const [address] = useSearchParams();
  const filters = useMemo(() => readFilters(address), [address]);
  return { address, filters };
}
