import { useState } from 'react';
import { actorOf, outfitOf, timeOfEntry } from '../lib/activity.ts';
import { timeOf } from '../lib/dates.ts';
import { fullName, piecesOf } from '../lib/pieces.ts';
import type { ActivityEntry, Item } from '../lib/types.ts';
import { useCloset } from '../store/ClosetContext.tsx';
import { useOutfit } from '../store/OutfitContext.tsx';
import { useSpecs } from '../store/SpecsContext.tsx';
import { PiecePicture } from './PiecePicture.tsx';
import { Button } from './ui/button.tsx';

const FEW = 12;
const THUMBNAIL = 'grid h-19 place-items-center inset-ring-foreground hover:inset-ring';

function Thumbnails({ pieces }: { pieces: Item[] }) {
  const show = useSpecs();
  const [isLong, setIsLong] = useState(false);
  const shown = isLong || pieces.length <= FEW ? pieces : pieces.slice(0, FEW - 1);
  return (
    <ul className="mt-3 flex flex-wrap gap-2" aria-label="Pieces">
      {shown.map((piece) => (
        <li key={piece.id}>
          <button
            type="button"
            className={`${THUMBNAIL} w-16 bg-stage forced-color-adjust-none`}
            title={fullName(piece)}
            aria-label={`Specs of ${fullName(piece)}`}
            onClick={() => show(piece.id)}
          >
            <PiecePicture piece={piece} sizes="50px" className="h-15.5 w-12.5" />
          </button>
        </li>
      ))}
      {shown.length < pieces.length && (
        <li>
          <button type="button" className={`${THUMBNAIL} bg-muted px-3.5`} onClick={() => setIsLong(true)}>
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
    <li className="grid grid-cols-[84px_minmax(0,1fr)] gap-x-4 border-b pt-3.5 pb-4">
      {time ? (
        <time className="text-muted-foreground tabular-nums" dateTime={entry.at}>
          {timeOf(time)}
        </time>
      ) : (
        <span />
      )}
      <div className="wrap-anywhere">
        <p>{entry.text}</p>
        <p className="text-muted-foreground">{actorOf(entry)}</p>
        {pieces.length > 0 && <Thumbnails pieces={pieces} />}
        {outfit && (
          <Button
            type="button"
            variant="link"
            size="text"
            className="mt-1"
            aria-label={`Open outfit ${outfit.name}`}
            onClick={() => open(outfit, true)}
          >
            Open this outfit
          </Button>
        )}
      </div>
    </li>
  );
}
