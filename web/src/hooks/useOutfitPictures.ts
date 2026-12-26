import { useMemo } from 'react';
import { drawOutfit } from '../lib/drawing.ts';
import { outfitPicture } from '../lib/pictures.ts';
import type { Item, Tucks } from '../lib/types.ts';
import { useCloset } from '../store/ClosetContext.tsx';

/** The photo URL and the drawing of an outfit. */
export function useOutfitPictures(pieces: Item[], tucked: Tucks) {
  const { pieces: closet, look } = useCloset();
  const photos = useMemo(() => outfitPicture(pieces, tucked, closet), [pieces, tucked, closet]);
  const drawing = useMemo(() => drawOutfit(look, pieces, tucked, closet), [look, pieces, tucked, closet]);
  return { photos, drawing };
}
