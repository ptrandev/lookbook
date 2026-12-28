import { CATEGORY_NAMES, PHOTO_NAMES } from '../lib/names.ts';
import { addLayer, togglePiece } from '../lib/outfit.ts';
import { brandLine, heading, isTop, label } from '../lib/pieces.ts';
import { isSameSlot } from '../lib/slots.ts';
import type { Item } from '../lib/types.ts';
import { useCloset } from '../store/ClosetContext.tsx';
import { useOutfit } from '../store/OutfitContext.tsx';
import { PiecePicture } from './PiecePicture.tsx';
import { SpecsButton } from './SpecsButton.tsx';
import { Tile, TILE_PICTURE } from './Tile.tsx';
import { Button } from './ui/button.tsx';

/** A piece in the closet grid. Click to add it to the outfit or remove it. */
export function PieceTile({ piece }: { piece: Item }) {
  const { pieces: closet } = useCloset();
  const { outfit, pieces, change } = useOutfit();
  const isWorn = piece.always_worn || pieces.includes(piece);
  const canLayer = isTop(piece) && !isWorn && pieces.some((other) => isSameSlot(other, piece));
  const similar = PHOTO_NAMES[piece.kind ?? ''];
  return (
    <li>
      <Tile
        name={brandLine(piece, CATEGORY_NAMES[piece.category] ?? '')}
        picture={
          <>
            <PiecePicture piece={piece} sizes="200px" className={`absolute inset-0 size-full p-[9%] ${TILE_PICTURE}`} />
            {isWorn && (
              <span className="absolute bottom-0 left-0 z-1 bg-primary px-2.25 py-1 text-sm text-primary-foreground">
                {piece.always_worn ? 'Always worn' : 'In outfit'}
              </span>
            )}
          </>
        }
        disabled={piece.always_worn}
        aria-pressed={isWorn}
        onClick={() => change(togglePiece(outfit, piece, closet))}
      >
        <span>{heading(piece)}</span>
        <span className="text-muted-foreground">{piece.color}</span>
        {similar && <span className="text-muted-foreground">{similar} shown</span>}
      </Tile>
      <div className="flex flex-wrap gap-x-4.5">
        <SpecsButton piece={piece} />
        {canLayer && (
          <Button
            type="button"
            variant="link"
            size="text"
            aria-label={`Add ${label(piece)} as another layer`}
            onClick={() => change(addLayer(outfit, piece, closet))}
          >
            Add as another layer
          </Button>
        )}
      </div>
    </li>
  );
}
