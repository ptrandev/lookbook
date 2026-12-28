import { withAlwaysWorn, type Closet } from './pieces.ts';
import { settle } from './settle.ts';
import type { Item, Tucks } from './types.ts';

const WIDTHS = [160, 320, 480, 640]; // the sizes that the server makes, see src/lookbook/server/thumbnails.py

/** The `srcset` of a closet image. `width` is the usual width of the original in pixels. */
export function sourceSet(url: string, width: number): string {
  return [...WIDTHS.map((small) => `${url}&w=${small} ${small}w`), `${url} ${width}w`].join(', ');
}

/** The small version of an outfit photo, for a card. */
export const cardPicture = (url: string) => `${url}&w=320`;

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
  return `/api/outfit/image?${query.toString()}`;
}
