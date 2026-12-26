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
import { Button } from './ui/button.tsx';

/** Buttons that change the layer order. */
function MoveButtons({ piece }: { piece: Item }) {
  const { pieces: closet } = useCloset();
  const { outfit, pieces, change } = useOutfit();
  const tops = pieces.filter(isTop);
  if (tops.length < 2) return null;
  const button = (icon: 'out' | 'in', word: string, step: 1 | -1, end: Item | undefined) => (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      title={`Move ${word}`}
      aria-label={`Move ${label(piece)} ${word}`}
      disabled={piece === end}
      onClick={() => change(movePiece(outfit, piece, step, closet))}
    >
      <Icon name={icon} />
    </Button>
  );
  return (
    <>
      {button('out', 'outward', 1, tops.at(-1))}
      {button('in', 'inward', -1, tops[0])}
    </>
  );
}

/** A piece of the outfit with its controls. A narrow list shows the controls below the name, and does so earlier if there
    are menus. */
export function PieceRow({ piece, onRemove }: { piece: Item; onRemove: () => void }) {
  const { outfit, change } = useOutfit();
  const remove = () => {
    change(removePiece(outfit, piece));
    onRemove();
  };
  return (
    <li className="grid min-h-17.5 grid-cols-[48px_minmax(0,1fr)_auto] items-center gap-3.5 border-b py-1.5 @max-[621px]:has-[select]:grid-cols-[48px_minmax(0,1fr)] @max-[521px]:grid-cols-[48px_minmax(0,1fr)]">
      <PiecePicture piece={piece} className="h-14 w-12 bg-mat forced-color-adjust-none" />
      <span className="flex flex-col wrap-anywhere">
        <span className="text-muted-foreground">{slotName(piece)}</span>
        <span>{label(piece)}</span>
        <span className="text-muted-foreground">
          {sentence(piece.color, ownershipNote(piece), piece.always_worn && 'always worn')}
        </span>
      </span>
      <span className="flex items-center gap-0.5 @max-[621px]:has-[select]:col-start-2 @max-[621px]:has-[select]:flex-wrap @max-[521px]:col-start-2">
        {isTop(piece) && <StyleMenus piece={piece} />}
        <span className="flex flex-wrap items-center gap-0.5">
          {isTop(piece) && <MoveButtons piece={piece} />}
          <SpecsButton piece={piece} className="ml-2.5 @max-[521px]:first:ml-0" />
          {!piece.always_worn && (
            <Button
              type="button"
              variant="link"
              size="text"
              className="ml-2.5"
              aria-label={`Remove ${label(piece)}`}
              onClick={remove}
            >
              Remove
            </Button>
          )}
        </span>
      </span>
    </li>
  );
}
