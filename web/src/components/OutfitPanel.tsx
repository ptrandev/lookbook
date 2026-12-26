import { cn } from 'cn';
import { EMPTY } from '../lib/outfit.ts';
import { randomOutfit } from '../lib/randomOutfit.ts';
import { useCloset } from '../store/ClosetContext.tsx';
import { useOutfit } from '../store/OutfitContext.tsx';
import { OutfitRows } from './OutfitRows.tsx';
import { OutfitStage } from './OutfitStage.tsx';
import { SaveForm } from './SaveForm.tsx';
import { SidePanel } from './SidePanel.tsx';
import { Button } from './ui/button.tsx';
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
    <div className="-mt-3 flex items-center justify-between">
      <h2 id={OUTFIT_TITLE_ID} tabIndex={-1}>
        Outfit
      </h2>
      <div className="flex flex-wrap gap-x-5.5">
        <Button type="button" variant="link" size="text" disabled={owned.length === 0} onClick={surprise}>
          Surprise me
        </Button>
        <Button type="button" variant="link" size="text" disabled={pieces.length === 0} onClick={clear}>
          Clear
        </Button>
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
    <SidePanel className="max-lg:group-not-data-[view=outfit]/page:hidden" aria-labelledby={OUTFIT_TITLE_ID}>
      <PanelHead />
      <OutfitStage />
      {(pieces.length > 0 || owned.length > 0) && (
        <>
          <OutfitRows onRemove={focusTitle} />
          <SaveForm />
        </>
      )}
      <p className={cn('mt-2 min-h-6 wrap-anywhere', message.isBad && 'text-destructive')} role="status">
        {message.text}
      </p>
      <WornPhotos />
    </SidePanel>
  );
}
