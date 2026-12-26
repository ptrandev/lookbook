import { useState } from 'react';
import { actorOf, outfitOf, timeOfEntry } from '../lib/activity.ts';
import { timeOf } from '../lib/dates.ts';
import { fullName, piecesOf } from '../lib/pieces.ts';
import type { ActivityEntry, Item } from '../lib/types.ts';
import { useCloset } from '../store/ClosetContext.tsx';
import { useOutfit } from '../store/OutfitContext.tsx';
import { useSpecs } from '../store/SpecsContext.tsx';
import { PiecePicture } from './PiecePicture.tsx';

const FEW = 12;

function Thumbnails({ pieces }: { pieces: Item[] }) {
  const show = useSpecs();
  const [isLong, setIsLong] = useState(false);
  const shown = isLong || pieces.length <= FEW ? pieces : pieces.slice(0, FEW - 1);
  return (
    <ul className="thumbs" aria-label="Pieces">
      {shown.map((piece) => (
        <li key={piece.id}>
          <button
            type="button"
            className="thumb"
            title={fullName(piece)}
            aria-label={`Specs of ${fullName(piece)}`}
            onClick={() => show(piece.id)}
          >
            <PiecePicture piece={piece} />
          </button>
        </li>
      ))}
      {shown.length < pieces.length && (
        <li>
          <button type="button" className="thumb more" onClick={() => setIsLong(true)}>
            Show {pieces.length - shown.length} more
          </button>
        </li>
      )}
    </ul>
  );
}

/** An activity entry with thumbnails of its pieces. */
export function ActivityRow({ entry }: { entry: ActivityEntry }) {
  const { pieces: closet, state } = useCloset();
  const { open } = useOutfit();
  const time = timeOfEntry(entry);
  const pieces = piecesOf(entry.ids, closet);
  const outfit = outfitOf(entry, state.outfits);
  return (
    <li>
      {time ? <time dateTime={entry.at}>{timeOf(time)}</time> : <span />}
      <div>
        <p>{entry.text}</p>
        <p className="soft">{actorOf(entry)}</p>
        {pieces.length > 0 && <Thumbnails pieces={pieces} />}
        {outfit && (
          <button
            type="button"
            className="quiet"
            aria-label={`Open outfit ${outfit.name}`}
            onClick={() => open(outfit, true)}
          >
            Open this outfit
          </button>
        )}
      </div>
    </li>
  );
}
