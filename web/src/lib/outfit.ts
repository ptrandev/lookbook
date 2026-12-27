// Pure functions that change the current outfit. Each returns the new outfit with a status message.

import type { Buttoning } from '../draw/buttonings.ts';
import { fullName, isBottom, isDress, isTop, label, sortLayers, piecesOf, type Closet } from './pieces.ts';
import { hasRolledSleeves, hemOf, isLoose, settle, withButtoning, withCollar, withHem, withSleeves } from './settle.ts';
import { isSameSlot } from './slots.ts';
import type { Item, SavedOutfit, Tucks, WornPhoto } from './types.ts';

/** `picked` lists the tops from inner to outer layer. `tucked` holds the styles that the user picked. */
export interface Outfit {
  picked: string[];
  tucked: Tucks;
}

export interface Change extends Outfit {
  message: string;
}

export const EMPTY: Outfit = { picked: [], tucked: {} };

const without = (tucked: Tucks, id: string): Tucks =>
  Object.fromEntries(Object.entries(tucked).filter(([key]) => key !== id));

/** Converts a photo of the owner to an outfit. */
export function outfitOfPhoto(photo: WornPhoto): SavedOutfit {
  return {
    name: 'Outfit from photo',
    ids: [...photo.ids, ...photo.likely],
    tucked: Object.fromEntries(photo.tucked.map((id) => [id, 'full'])),
  };
}

export function removePiece({ picked, tucked }: Outfit, piece: Item): Change {
  return {
    picked: picked.filter((id) => id !== piece.id),
    tucked: without(tucked, piece.id),
    message: `Removed ${label(piece)}.`,
  };
}

function swapPiece({ picked, tucked }: Outfit, old: Item, piece: Item): Change {
  const style = tucked[old.id];
  const kept = without(tucked, old.id);
  return {
    picked: picked.map((id) => (id === old.id ? piece.id : id)),
    tucked: style !== undefined && piece.styles.includes(hemOf(style)) ? { ...kept, [piece.id]: style } : kept,
    message: `Swapped ${fullName(old)} for ${fullName(piece)}.`,
  };
}

/** Inserts a top by its layer rank. Other pieces go to the end. */
function insert(pieces: Item[], piece: Item): Item[] {
  const { rank } = piece;
  const over = rank === null ? -1 : pieces.findIndex((other) => other.rank !== null && other.rank > rank);
  return over < 0 ? [...pieces, piece] : pieces.toSpliced(over, 0, piece);
}

export function addLayer({ picked, tucked }: Outfit, piece: Item, closet: Closet): Change {
  const pieces = piecesOf(picked, closet);
  // A dress replaces trousers or a skirt.
  const bottom = isDress(piece) ? pieces.find(isBottom) : undefined;
  const kept = pieces.filter((other) => other !== bottom);
  return {
    picked: insert(kept, piece).map(({ id }) => id),
    tucked,
    message: bottom
      ? `Swapped ${label(bottom)} for ${label(piece)}.`
      : `Added ${label(piece)}${isTop(piece) ? ' as a layer' : ''}.`,
  };
}

/** Removes the piece if it's in the outfit. Otherwise adds it, replacing a piece in the same slot. */
export function togglePiece(outfit: Outfit, piece: Item, closet: Closet): Change {
  if (outfit.picked.includes(piece.id)) return removePiece(outfit, piece);
  const old = piecesOf(outfit.picked, closet).find((other) => isSameSlot(other, piece));
  return old ? swapPiece(outfit, old, piece) : addLayer(outfit, piece, closet);
}

/** Moves a top one layer out (1) or in (-1). */
export function movePiece({ picked, tucked }: Outfit, piece: Item, step: 1 | -1, closet: Closet): Change {
  const pieces = piecesOf(picked, closet);
  const tops = pieces.filter(isTop);
  const from = tops.indexOf(piece);
  const other = tops[from + step];
  if (from < 0 || !other) return { picked, tucked, message: '' };
  const moved = tops.with(from, other).with(from + step, piece);
  return {
    picked: [...moved, ...pieces.filter((p) => !isTop(p))].map(({ id }) => id),
    tucked,
    message: `${label(piece)} is now ${step > 0 ? 'over' : 'under'} ${label(other)}.`,
  };
}

/** Sets the hem style of a top. If it's untucked, the layers over it are untucked too. */
export function wearStyle(outfit: Outfit, piece: Item, style: string, styleName: string, closet: Closet): Change {
  const { picked, tucked } = outfit;
  const tops = piecesOf(picked, closet).filter(isTop);
  const now = settle(piecesOf(picked, closet), tucked);
  const at = tops.indexOf(piece);
  const next = { ...tucked, [piece.id]: withHem(now[piece.id] ?? '', style) };
  if (isLoose(style) && piece.category !== 'outerwear') {
    for (const { id } of tops.slice(at + 1)) if (!isLoose(now[id] ?? '')) next[id] = withHem(now[id] ?? '', 'out');
  }
  const along = !isLoose(style) && at > 0 ? ', with the layers under it tucked in' : '';
  return { picked, tucked: next, message: `${label(piece)}: ${styleName.toLowerCase()}${along}.` };
}

export function openCollar({ picked, tucked }: Outfit, piece: Item, open: boolean, closet: Closet): Change {
  const now = settle(piecesOf(picked, closet), tucked)[piece.id] ?? '';
  return {
    picked,
    tucked: { ...tucked, [piece.id]: withCollar(now, open) },
    message: `${label(piece)}: ${open ? 'open' : 'buttoned'} collar.`,
  };
}

/** Rolls the sleeves of a top up or down. If they go down, the sleeves of the layers over it go down too. */
export function rollSleeves({ picked, tucked }: Outfit, piece: Item, rolled: boolean, closet: Closet): Change {
  const pieces = piecesOf(picked, closet);
  const now = settle(pieces, tucked);
  const tops = pieces.filter(isTop);
  const next = { ...tucked, [piece.id]: withSleeves(now[piece.id] ?? '', rolled) };
  for (const { id } of rolled ? [] : tops.slice(tops.indexOf(piece) + 1)) {
    if (hasRolledSleeves(now[id])) next[id] = withSleeves(now[id] ?? '', false);
  }
  return { picked, tucked: next, message: `${label(piece)}: sleeves ${rolled ? 'rolled' : 'down'}.` };
}

/** Names for the ways to button a cardigan. '' closes all buttons. */
export const BUTTONING_NAMES: Record<Buttoning | '', string> = {
  '': 'All buttoned',
  bottom1: 'Bottom 1 open',
  bottom2: 'Bottom 2 open',
  middle: 'Middle only',
};

export function buttonUp({ picked, tucked }: Outfit, piece: Item, buttoning: Buttoning | '', closet: Closet): Change {
  const now = settle(piecesOf(picked, closet), tucked)[piece.id] ?? '';
  return {
    picked,
    tucked: { ...tucked, [piece.id]: withButtoning(now, buttoning || undefined) },
    message: `${label(piece)}: ${BUTTONING_NAMES[buttoning].toLowerCase()}.`,
  };
}

/** The pieces of a saved outfit. Outfits from the agent have no layer order, so they are sorted. */
export function piecesOfSaved(saved: SavedOutfit, closet: Closet, isOwn: boolean): Item[] {
  const pieces = piecesOf(saved.ids, closet);
  return isOwn ? pieces : sortLayers(pieces);
}

export function openSaved(saved: SavedOutfit, closet: Closet, isOwn: boolean): Change {
  return {
    picked: piecesOfSaved(saved, closet, isOwn)
      .filter((piece) => !piece.always_worn)
      .map(({ id }) => id),
    tucked: saved.tucked,
    message: `Opened ${saved.name}.`,
  };
}

const COAT_STYLES: Record<string, string> = { open: 'Open', mid: 'Half zipped', out: 'Closed' };

/** The label for a style. Jackets and dresses are open or closed instead of tucked. */
export function styleName(piece: Item, style: string, names: Record<string, string>): string {
  if (piece.part.k === 'coach' && style === 'mid') return 'Half snapped';
  if (piece.part.k === 'blazer' && style === 'out') return 'Buttoned';
  const own = piece.category === 'outerwear' || isDress(piece) ? COAT_STYLES[style] : undefined;
  return own ?? names[style] ?? style;
}

/** The styles available for a top. Tucks aren't available over a dress. */
export function stylesFor(piece: Item, pieces: Item[]): string[] {
  const under = pieces.slice(0, pieces.indexOf(piece));
  return under.some(isDress) ? piece.styles.filter(isLoose) : piece.styles;
}
