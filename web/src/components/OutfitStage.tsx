import { cn } from 'cn';
import { useState } from 'react';
import { useOutfitPictures } from '../hooks/useOutfitPictures.ts';
import { fullName } from '../lib/pieces.ts';
import { stageNotes } from '../lib/stageNotes.ts';
import { useCloset } from '../store/ClosetContext.tsx';
import { useOutfit } from '../store/OutfitContext.tsx';
import { Drawing } from './Drawing.tsx';
import { Stage } from './Stage.tsx';

/** Photos on the left and the drawing on the right. Both shrink by the same factor from 17 pixels per inch, so they keep
    one scale, also when wide sleeves widen the photo. */
function OutfitPair() {
  const { refresh } = useCloset();
  const { outfit, pieces, showMessage } = useOutfit();
  const { photos, drawing } = useOutfitPictures(pieces, outfit.tucked);
  const [loaded, setLoaded] = useState('');
  const [failed, setFailed] = useState('');
  const fail = () => {
    setFailed(photos);
    showMessage('The outfit photo didn’t load. Pick a piece to try again.', true);
    void refresh();
  };
  const isEmpty = !loaded || photos === failed;
  return (
    <figure
      className="group mx-auto flex w-[min(100%,min(62vh,700px)*0.82)] items-start px-1.5 py-3.5"
      aria-busy={photos !== loaded && photos !== failed}
    >
      {/* No key here, so the old image stays visible until the new one loads. */}
      <img
        className={cn(
          'max-w-none min-w-0 shrink group-aria-busy:opacity-45 motion-safe:transition-opacity motion-safe:duration-180',
          isEmpty && 'aspect-[330/762] basis-[561px]',
        )}
        src={photos === failed ? undefined : photos}
        alt={`Outfit flatlay with ${pieces.map(fullName).join(', ')}`}
        onLoad={() => setLoaded(photos)}
        onError={fail}
      />
      <Drawing svg={drawing} isDecoration={false} className="min-w-0 shrink basis-[496px]" />
    </figure>
  );
}

export function OutfitStage() {
  const { owned } = useCloset();
  const { outfit, pieces } = useOutfit();
  if (pieces.length === 0) {
    const text = owned.length
      ? 'Pick pieces from Closet to see how they fit together.'
      : 'Ask your agent to add clothes before you build an outfit.';
    return (
      <Stage>
        <p className="max-w-[30ch] p-7.5">{text}</p>
      </Stage>
    );
  }
  return (
    <Stage>
      <OutfitPair />
      {stageNotes(pieces, outfit.tucked).map((note) => (
        <p key={note} className="px-5 pb-3.5">
          {note}
        </p>
      ))}
    </Stage>
  );
}
