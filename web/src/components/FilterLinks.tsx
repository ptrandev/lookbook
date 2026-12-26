import { Link } from 'react-router';
import { useFilters } from '../hooks/useFilters.ts';
import { FILTER_GROUPS, optionsFor, withFilter, type FilterKey } from '../lib/filters.ts';
import type { Item } from '../lib/types.ts';
import { LinkText, TEXT_LINK } from './LinkText.tsx';

const FILTER_LINK = `${TEXT_LINK} lg:min-h-8.5 lg:w-full`;

function FilterGroup({ filter, title, items }: { filter: FilterKey; title: string; items: Item[] }) {
  const { address, filters } = useFilters();
  const chosen = filters[filter];
  const options = optionsFor(filter, items, filters);
  if (options.length < 2 && !chosen) return null;
  const to = (value: string) => ({ search: withFilter(address, filter, value).toString() });
  return (
    <>
      <h2 className="mt-6.5 mb-0.5 first:mt-0 max-lg:hidden">{title}</h2>
      <ul className="max-lg:flex max-lg:gap-5 max-lg:overflow-x-auto" aria-label={title}>
        <li>
          <Link className={FILTER_LINK} to={to('')} aria-current={chosen ? undefined : 'true'}>
            <LinkText>All</LinkText>
          </Link>
        </li>
        {options.map(({ value, name, count }) => (
          <li key={value}>
            <Link
              className={FILTER_LINK}
              to={to(chosen === value ? '' : value)}
              aria-current={chosen === value ? 'true' : undefined}
            >
              <LinkText>{name}</LinkText>
              <span className="text-muted-foreground tabular-nums">{count}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

/** The filter sidebar. `keys` selects the filter groups. */
export function FilterLinks({ items, keys }: { items: Item[]; keys: FilterKey[] }) {
  return (
    <aside
      className="pt-3 max-lg:group-data-[view=outfit]/page:hidden lg:sticky lg:top-16 lg:max-h-[calc(100vh-64px)] lg:overflow-auto lg:px-1 lg:pt-5.5 lg:pb-10"
      aria-label="Filters"
    >
      {FILTER_GROUPS.filter(({ key }) => keys.includes(key)).map(({ key, title }) => (
        <FilterGroup key={key} filter={key} title={title} items={items} />
      ))}
    </aside>
  );
}
