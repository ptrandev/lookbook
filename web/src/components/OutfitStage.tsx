import { useState } from 'react';
import { useOutfitPictures } from '../hooks/useOutfitPictures.ts';
import { fullName } from '../lib/pieces.ts';
import { stageNotes } from '../lib/stageNotes.ts';
import { useCloset } from '../store/ClosetContext.tsx';
import { useOutfit } from '../store/OutfitContext.tsx';
import { Drawing } from './Drawing.tsx';

/** Photos on the left and the drawing on the right, at the same scale. */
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
    <figure className={isEmpty ? 'pair empty' : 'pair'} aria-busy={photos !== loaded && photos !== failed}>
      {/* No key here, so the old image stays visible until the new one loads. */}
      <img
        src={photos === failed ? undefined : photos}
        alt={`Outfit flatlay with ${pieces.map(fullName).join(', ')}`}
        onLoad={() => setLoaded(photos)}
        onError={fail}
      />
      <Drawing svg={drawing} isDecoration={false} />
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
      <div className="stage">
        <p className="soft">{text}</p>
      </div>
    );
  }
  return (
    <div className="stage">
      <OutfitPair />
      {stageNotes(pieces, outfit.tucked).map((note) => (
        <p key={note} className="soft">
          {note}
        </p>
      ))}
    </div>
  );
}
