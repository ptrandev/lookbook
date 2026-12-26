import { movePiece, removePiece } from '../lib/outfit.ts';
import { isTop, label, sentence, ownershipNote } from '../lib/pieces.ts';
import { slotName } from '../lib/slots.ts';
import type { Item } from '../lib/types.ts';
import { useCloset } from '../store/ClosetContext.tsx';
import { useOutfit } from '../store/OutfitContext.tsx';
import { Icon } from './Icon.tsx';
import { PiecePicture } from './PiecePicture.tsx';
import { SpecsButton } from './SpecsButton.tsx';
import { StyleMenus } from './StyleMenus.tsx';

/** Buttons that change the layer order. */
function MoveButtons({ piece }: { piece: Item }) {
  const { pieces: closet } = useCloset();
  const { outfit, pieces, change } = useOutfit();
  const tops = pieces.filter(isTop);
  if (tops.length < 2) return null;
  const button = (icon: 'out' | 'in', word: string, step: 1 | -1, end: Item | undefined) => (
    <button
      type="button"
      className="move"
      title={`Move ${word}`}
      aria-label={`Move ${label(piece)} ${word}`}
      disabled={piece === end}
      onClick={() => change(movePiece(outfit, piece, step, closet))}
    >
      <Icon name={icon} />
    </button>
  );
  return (
    <>
      {button('out', 'outward', 1, tops.at(-1))}
      {button('in', 'inward', -1, tops[0])}
    </>
  );
}

/** A piece of the outfit with its controls. */
export function PieceRow({ piece, onRemove }: { piece: Item; onRemove: () => void }) {
  const { outfit, change } = useOutfit();
  const remove = () => {
    change(removePiece(outfit, piece));
    onRemove();
  };
  return (
    <li className="row">
      <PiecePicture piece={piece} />
      <span className="what">
        <span className="soft">{slotName(piece)}</span>
        <span>{label(piece)}</span>
        <span className="soft">{sentence(piece.color, ownershipNote(piece), piece.always_worn && 'always worn')}</span>
      </span>
      <span className="tools">
        {isTop(piece) && <StyleMenus piece={piece} />}
        <span className="acts">
          {isTop(piece) && <MoveButtons piece={piece} />}
          <SpecsButton piece={piece} />
          {!piece.always_worn && (
            <button type="button" className="quiet" aria-label={`Remove ${label(piece)}`} onClick={remove}>
              Remove
            </button>
          )}
        </span>
      </span>
    </li>
  );
}
