import { byCategory } from '../lib/names.ts';
import { outfitOfPhoto, togglePiece } from '../lib/outfit.ts';
import { fullName, label, piecesOf, sentence, ownershipNote } from '../lib/pieces.ts';
import { sourceSet } from '../lib/pictures.ts';
import type { Item, WornPhoto } from '../lib/types.ts';
import { useCloset } from '../store/ClosetContext.tsx';
import { useOutfit } from '../store/OutfitContext.tsx';
import { PiecePicture } from './PiecePicture.tsx';
import { Button } from './ui/button.tsx';

function WornPiece({ piece, isLikely }: { piece: Item; isLikely: boolean }) {
  const { pieces: closet } = useCloset();
  const { outfit, pieces, change } = useOutfit();
  const isWorn = pieces.includes(piece);
  const state = piece.always_worn ? 'always worn' : isWorn && 'in this outfit';
  return (
    <button
      type="button"
      className="group grid min-h-12 w-full grid-cols-[30px_minmax(0,1fr)] items-center gap-3 py-1 text-left"
      disabled={piece.always_worn}
      aria-pressed={piece.always_worn ? undefined : isWorn}
      onClick={() => change(togglePiece(outfit, piece, closet))}
    >
      <PiecePicture piece={piece} sizes="30px" className="h-9 w-7.5 bg-mat forced-color-adjust-none" />
      <span>
        <span className="block underline-offset-4 group-enabled:group-hover:underline group-aria-pressed:font-bold">
          {label(piece)}
        </span>
        <span className="block text-muted-foreground">
          {sentence(piece.color, isLikely && 'possible match', ownershipNote(piece), state)}
        </span>
      </span>
    </button>
  );
}

function Photo({ photo }: { photo: WornPhoto }) {
  const { pieces: closet } = useCloset();
  const { open } = useOutfit();
  const worn = piecesOf([...photo.ids, ...photo.likely], closet).toSorted(byCategory);
  return (
    <li className="grid grid-cols-[minmax(120px,38%)_minmax(0,1fr)] items-start gap-x-4.5 border-t pt-4.5 pb-5.5 wrap-anywhere">
      <img
        className="aspect-3/4 w-full object-cover"
        loading="lazy"
        decoding="async"
        sizes="auto, 200px"
        srcSet={sourceSet(photo.file, 1050)}
        src={photo.file}
        alt={`You wearing ${worn.map(fullName).join(', ')}`}
      />
      <div>
        <ul>
          {worn.map((piece) => (
            <li key={piece.id}>
              <WornPiece piece={piece} isLikely={photo.likely.includes(piece.id)} />
            </li>
          ))}
        </ul>
        {photo.other.length > 0 && (
          <p className="text-muted-foreground">Not in your closet: {photo.other.join(', ')}</p>
        )}
        <Button type="button" variant="link" size="text" onClick={() => open(outfitOfPhoto(photo), false)}>
          Open this outfit
        </Button>
      </div>
    </li>
  );
}

/** Photos of the owner that share pieces with the outfit, best match first. */
export function WornPhotos() {
  const { state } = useCloset();
  const { pieces } = useOutfit();
  const shared = (photo: WornPhoto) =>
    pieces.filter(({ id }) => photo.ids.includes(id) || photo.likely.includes(id)).length;
  const photos = state.worn.filter(shared).toSorted((a, b) => shared(b) - shared(a));
  if (photos.length === 0) return null;
  return (
    <div>
      <h2 className="mt-8.5">Your outfit photos</h2>
      <p className="mb-3 text-muted-foreground">
        Photos with the most matching pieces come first. Select a piece to add or remove it.
      </p>
      <ul>
        {photos.map((photo) => (
          <Photo key={photo.file} photo={photo} />
        ))}
      </ul>
    </div>
  );
}
