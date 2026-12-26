import { EMPTY } from '../lib/outfit.ts';
import { randomOutfit } from '../lib/randomOutfit.ts';
import { useCloset } from '../store/ClosetContext.tsx';
import { useOutfit } from '../store/OutfitContext.tsx';
import { OutfitRows } from './OutfitRows.tsx';
import { OutfitStage } from './OutfitStage.tsx';
import { SaveForm } from './SaveForm.tsx';
import { WornPhotos } from './WornPhotos.tsx';

export const OUTFIT_TITLE_ID = 'outfit-title';

function PanelHead() {
  const { owned } = useCloset();
  const { pieces, change, setName } = useOutfit();
  const surprise = () => {
    change({ ...randomOutfit(owned), message: 'Picked a random outfit.' });
    setName('');
  };
  const clear = () => {
    change({ ...EMPTY, message: 'Outfit cleared.' });
    setName('');
  };
  return (
    <div className="outfit-head">
      <h2 id={OUTFIT_TITLE_ID} tabIndex={-1}>
        Outfit
      </h2>
      <div className="acts">
        <button type="button" className="quiet" disabled={owned.length === 0} onClick={surprise}>
          Surprise me
        </button>
        <button type="button" className="quiet" disabled={pieces.length === 0} onClick={clear}>
          Clear
        </button>
      </div>
    </div>
  );
}

/** The current outfit. Large screens show it next to each view. */
export function OutfitPanel() {
  const { owned } = useCloset();
  const { pieces, message } = useOutfit();
  const focusTitle = () => document.getElementById(OUTFIT_TITLE_ID)?.focus({ preventScroll: true });
  return (
    <section className="side outfit" aria-labelledby={OUTFIT_TITLE_ID}>
      <PanelHead />
      <OutfitStage />
      {(pieces.length > 0 || owned.length > 0) && (
        <>
          <OutfitRows onRemove={focusTitle} />
          <SaveForm />
        </>
      )}
      <p className={message.isBad ? 'message bad' : 'message'} role="status">
        {message.text}
      </p>
      <WornPhotos />
    </section>
  );
}
