import { withAlwaysWorn, type Closet } from './pieces.ts';
import { settle } from './settle.ts';
import type { Item, Tucks } from './types.ts';

/** The URL of the outfit photo. `v` changes with the source images, for the browser cache. */
export function outfitPicture(pieces: Item[], tucked: Tucks, closet: Closet): string {
  const query = new URLSearchParams(pieces.map(({ id }) => ['id', id]));
  for (const [id, style] of Object.entries(settle(pieces, tucked))) query.append('tucked', `${id}:${style}`);
  query.append(
    'v',
    withAlwaysWorn(pieces, closet)
      .map(({ stamp }) => stamp)
      .join(''),
  );
  return `/api/outfit.png?${query.toString()}`;
}
