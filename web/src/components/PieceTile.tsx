import { CATEGORY_NAMES, PHOTO_NAMES } from '../lib/names.ts';
import { addLayer, togglePiece } from '../lib/outfit.ts';
import { brandLine, heading, isTop, label } from '../lib/pieces.ts';
import { isSameSlot } from '../lib/slots.ts';
import type { Item } from '../lib/types.ts';
import { useCloset } from '../store/ClosetContext.tsx';
import { useOutfit } from '../store/OutfitContext.tsx';
import { PiecePicture } from './PiecePicture.tsx';
import { SpecsButton } from './SpecsButton.tsx';

/** A piece in the closet grid. Click to add it to the outfit or remove it. */
export function PieceTile({ piece }: { piece: Item }) {
  const { pieces: closet } = useCloset();
  const { outfit, pieces, change } = useOutfit();
  const isWorn = piece.always_worn || pieces.includes(piece);
  const canLayer = isTop(piece) && !isWorn && pieces.some((other) => isSameSlot(other, piece));
  const similar = PHOTO_NAMES[piece.kind ?? ''];
  return (
    <li>
      <button
        type="button"
        className="item"
        disabled={piece.always_worn}
        aria-pressed={isWorn}
        onClick={() => change(togglePiece(outfit, piece, closet))}
      >
        <span className="shot">
          <PiecePicture piece={piece} />
          {isWorn && <span className="tag">{piece.always_worn ? 'Always worn' : 'In outfit'}</span>}
        </span>
        <span className="brand">{brandLine(piece, CATEGORY_NAMES[piece.category] ?? '')}</span>
        <span>{heading(piece)}</span>
        <span className="soft">{piece.color}</span>
        {similar && <span className="soft">{similar} shown</span>}
      </button>
      <div className="under">
        <SpecsButton piece={piece} />
        {canLayer && (
          <button
            type="button"
            className="quiet"
            aria-label={`Add ${label(piece)} as another layer`}
            onClick={() => change(addLayer(outfit, piece, closet))}
          >
            Add as another layer
          </button>
        )}
      </div>
    </li>
  );
}
