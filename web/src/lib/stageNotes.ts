import { isBottom, isDress, isTop } from './pieces.ts';
import { hemOf, settle } from './settle.ts';
import type { Item, Tucks } from './types.ts';

function tieNote(pieces: Item[], tucked: Tucks): string {
  const tops = pieces.filter(isTop);
  if (tops.length === 0 || !pieces.some((piece) => piece.category === 'ties')) return '';
  const settled = settle(pieces, tucked);
  const shirts = tops.filter((piece) => piece.part.k === 'shirt');
  if (shirts.length === 0) return 'Add a shirt to show the tie.';
  const isButtoned = shirts.some((shirt) => !['open', 'ralph'].includes(hemOf(settled[shirt.id])));
  return isButtoned ? '' : 'Button the shirt to show the tie.';
}

function plainNote(pieces: Item[]): string {
  const hasTop = pieces.some(isTop);
  const hasBottom = pieces.some((piece) => isBottom(piece) || isDress(piece));
  if (hasTop && hasBottom) return '';
  const missing = [!hasTop && 'top', !hasBottom && 'trousers'].filter(Boolean).join(' and ');
  return `The plain gray ${missing} ${missing === 'top' ? 'stands' : 'stand'} in for pieces you haven’t picked.`;
}

/** Notes about parts of the drawing that differ from the chosen pieces. */
export function stageNotes(pieces: Item[], tucked: Tucks): string[] {
  return [tieNote(pieces, tucked), plainNote(pieces)].filter(Boolean);
}
