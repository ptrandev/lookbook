import { useMemo } from 'react';
import { useOutfitPictures } from '../hooks/useOutfitPictures.ts';
import { dayNameOf } from '../lib/dates.ts';
import { count } from '../lib/names.ts';
import { piecesOfSaved } from '../lib/outfit.ts';
import { sentence } from '../lib/pieces.ts';
import type { SavedOutfit } from '../lib/types.ts';
import { useCloset } from '../store/ClosetContext.tsx';
import { useOutfit } from '../store/OutfitContext.tsx';
import { Drawing } from './Drawing.tsx';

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
    <button type="button" className="item" disabled={pieces.length === 0} onClick={() => open(outfit, isOwn)}>
      <span className="shot">
        {pieces.length > 0 && (
          <span className="look">
            <img src={photos} alt="" loading="lazy" />
            <Drawing svg={drawing} />
          </span>
        )}
      </span>
      <span className="brand">{outfit.name}</span>
      <span className="soft">
        {sentence(
          day && dayNameOf(day),
          count(outfit.ids.length, 'piece'),
          isGone && 'some pieces are missing from your closet',
        )}
      </span>
    </button>
  );
}
