import { useMemo, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useFilters } from '../hooks/useFilters.ts';
import { filterTitle, matches, type FilterKey } from '../lib/filters.ts';
import { byCategory, count } from '../lib/names.ts';
import type { Item } from '../lib/types.ts';
import { FilterLinks } from './FilterLinks.tsx';
import { Main, TitleBar } from './Main.tsx';
import { PieceTile } from './PieceTile.tsx';

interface Props {
  items: Item[];
  title: string;
  filterKeys: FilterKey[];
  /** A line above the pieces. */
  children?: ReactNode;
}

/** The pieces that match the search and filters. */
export function PieceList({ items, title, filterKeys, children }: Props) {
  const { filters } = useFilters();
  const shown = useMemo(() => items.filter((piece) => matches(piece, filters)).toSorted(byCategory), [items, filters]);
  return (
    <>
      <FilterLinks items={items} keys={filterKeys} />
      <Main>
        <TitleBar title={filterTitle(filters) || title}>
          <p role="status">{count(shown.length, 'piece')}</p>
        </TitleBar>
        {children}
        {shown.length > 0 ? (
          <ul className="grid">
            {shown.map((piece) => (
              <PieceTile key={piece.id} piece={piece} />
            ))}
          </ul>
        ) : (
          <div className="none">
            <p>No pieces match. Change your search or clear a filter.</p>
            <Link className="quiet" to={{ search: '' }}>
              Clear search and filters
            </Link>
          </div>
        )}
      </Main>
    </>
  );
}
