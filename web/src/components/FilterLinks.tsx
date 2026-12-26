import { Link } from 'react-router';
import { useFilters } from '../hooks/useFilters.ts';
import { FILTER_GROUPS, optionsFor, withFilter, type FilterKey } from '../lib/filters.ts';
import type { Item } from '../lib/types.ts';

function FilterGroup({ filter, title, items }: { filter: FilterKey; title: string; items: Item[] }) {
  const { address, filters } = useFilters();
  const chosen = filters[filter];
  const options = optionsFor(filter, items, filters);
  if (options.length < 2 && !chosen) return null;
  const to = (value: string) => ({ search: withFilter(address, filter, value).toString() });
  return (
    <>
      <h2>{title}</h2>
      <ul aria-label={title}>
        <li>
          <Link className="link" to={to('')} aria-current={chosen ? undefined : 'true'}>
            <span className="t">All</span>
          </Link>
        </li>
        {options.map(({ value, name, count }) => (
          <li key={value}>
            <Link
              className="link"
              to={to(chosen === value ? '' : value)}
              aria-current={chosen === value ? 'true' : undefined}
            >
              <span className="t">{name}</span>
              <span className="n">{count}</span>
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
    <aside className="filters" aria-label="Filters">
      {FILTER_GROUPS.filter(({ key }) => keys.includes(key)).map(({ key, title }) => (
        <FilterGroup key={key} filter={key} title={title} items={items} />
      ))}
    </aside>
  );
}
