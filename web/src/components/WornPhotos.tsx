import { byCategory } from '../lib/names.ts';
import { outfitOfPhoto, togglePiece } from '../lib/outfit.ts';
import { fullName, label, piecesOf, sentence, ownershipNote } from '../lib/pieces.ts';
import type { Item, WornPhoto } from '../lib/types.ts';
import { useCloset } from '../store/ClosetContext.tsx';
import { useOutfit } from '../store/OutfitContext.tsx';
import { PiecePicture } from './PiecePicture.tsx';

function WornPiece({ piece, isLikely }: { piece: Item; isLikely: boolean }) {
  const { pieces: closet } = useCloset();
  const { outfit, pieces, change } = useOutfit();
  const isWorn = pieces.includes(piece);
  const state = piece.always_worn ? 'always worn' : isWorn && 'in this outfit';
  return (
    <button
      type="button"
      className="worn-piece"
      disabled={piece.always_worn}
      aria-pressed={piece.always_worn ? undefined : isWorn}
      onClick={() => change(togglePiece(outfit, piece, closet))}
    >
      <PiecePicture piece={piece} />
      <span>
        <span className="t">{label(piece)}</span>
        <span className="soft">{sentence(piece.color, isLikely && 'possible match', ownershipNote(piece), state)}</span>
      </span>
    </button>
  );
}

function Photo({ photo }: { photo: WornPhoto }) {
  const { pieces: closet } = useCloset();
  const { open } = useOutfit();
  const worn = piecesOf([...photo.ids, ...photo.likely], closet).toSorted(byCategory);
  return (
    <li className="worn-photo">
      <img src={photo.file} alt={`You wearing ${worn.map(fullName).join(', ')}`} loading="lazy" />
      <div>
        <ul>
          {worn.map((piece) => (
            <li key={piece.id}>
              <WornPiece piece={piece} isLikely={photo.likely.includes(piece.id)} />
            </li>
          ))}
        </ul>
        {photo.other.length > 0 && <p className="soft">Not in your closet: {photo.other.join(', ')}</p>}
        <button type="button" className="quiet" onClick={() => open(outfitOfPhoto(photo), false)}>
          Open this outfit
        </button>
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
    <div className="worn">
      <h2>Your outfit photos</h2>
      <p className="soft">Photos with the most matching pieces come first. Select a piece to add or remove it.</p>
      <ul>
        {photos.map((photo) => (
          <Photo key={photo.file} photo={photo} />
        ))}
      </ul>
    </div>
  );
}
