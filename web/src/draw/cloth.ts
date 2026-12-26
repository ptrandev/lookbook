import { edge } from './color.ts';
import { ownMarks } from './marks.ts';
import { pattern, type Tile } from './patterns.ts';
import { blob, newId } from './svg.ts';
import type { Piece } from './types.ts';

/** Return the tile for a pattern name. With a `tile` size, the name can be one of the closet's own marks. */
function tileOf(name: string, it?: Piece): Tile | undefined {
  const own = it?.tile && ownMarks[name];
  return it?.tile && own ? [...it.tile, own] : pattern(name, it);
}

function cloth(name: string, it?: Piece): { definition: string; fill: string } | undefined {
  const tile = tileOf(name, it);
  if (!tile) return undefined;
  const [width, height, shapes, x = 0] = tile;
  const id = newId('w');
  const size = `x="${x}" width="${width}" height="${height}"`;
  return {
    definition: `<pattern id="${id}" ${size} patternUnits="userSpaceOnUse">${shapes}</pattern>`,
    fill: `url(#${id})`,
  };
}

interface Look {
  pat?: string | undefined;
  /** The piece that has the colors of the pattern. */
  of?: Piece;
  /** Details, clipped to the outline. */
  inner?: string;
}

/** Draw one part: color, pattern, side shadow, details, outline. */
export function shape(d: string, color: string, { pat, of, inner }: Look = {}): string {
  const id = newId('c');
  const print = pat ? cloth(pat, of) : undefined;
  return (
    (print?.definition ?? '') +
    blob(d, color) +
    (print ? blob(d, print.fill) : '') +
    blob(d, 'url(#g-sh)') +
    (inner ? `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${inner}</g>` : '') +
    `<path d="${d}" fill="none" stroke="${edge(color)}" stroke-width="1.3" stroke-linejoin="round"/>`
  );
}

/** Draw a part in the garment's own cloth. */
export const panel = (it: Piece, d: string, look: { color?: string; pat?: string | undefined; inner?: string } = {}) =>
  shape(d, look.color ?? it.col, { pat: it.pat, ...look, of: it });

export const rib = (d: string, color: string, inner = '') => shape(d, color, { pat: 'rib', inner });
