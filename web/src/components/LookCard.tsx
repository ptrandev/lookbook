import { useMemo } from 'react';
import { useOutfitPictures } from '../hooks/useOutfitPictures.ts';
import { dayNameOf } from '../lib/dates.ts';
import { count } from '../lib/names.ts';
import { piecesOfSaved } from '../lib/outfit.ts';
import { cardPicture } from '../lib/pictures.ts';
import { sentence } from '../lib/pieces.ts';
import type { SavedOutfit } from '../lib/types.ts';
import { useCloset } from '../store/ClosetContext.tsx';
import { useOutfit } from '../store/OutfitContext.tsx';
import { Drawing } from './Drawing.tsx';
import { Tile, TILE_PICTURE } from './Tile.tsx';

interface Props {
  outfit: SavedOutfit;
  /** The date of a daily pick. Saved outfits have none. */
  day?: string;
}

/** A saved outfit or daily pick. Click to open it in the outfit panel. */
export function LookCard({ outfit, day }: Props) {
  const { pieces: closet } = useCloset();
  const { open } = useOutfit();
  const isOwn = day === undefined;
  const pieces = useMemo(() => piecesOfSaved(outfit, closet, isOwn), [outfit, closet, isOwn]);
  const { photos, drawing } = useOutfitPictures(pieces, outfit.tucked);
  const isGone = pieces.length < outfit.ids.length || pieces.some((piece) => piece.retired);
  return (
    <Tile
      name={outfit.name}
      picture={
        pieces.length > 0 && (
          // Photos and drawing side by side.
          <span className={`absolute inset-0 flex justify-center px-[4%] py-[5%] ${TILE_PICTURE}`}>
            <img
              className="h-full min-w-0 flex-1 object-contain"
              loading="lazy"
              decoding="async"
              src={cardPicture(photos)}
              alt=""
            />
            <Drawing svg={drawing} className="h-full min-w-0 flex-1" />
          </span>
        )
      }
      disabled={pieces.length === 0}
      onClick={() => open(outfit, isOwn)}
    >
      <span className="text-muted-foreground">
        {sentence(
          day && dayNameOf(day),
          count(outfit.ids.length, 'piece'),
          isGone && 'some pieces are missing from your closet',
        )}
      </span>
    </Tile>
  );
}
