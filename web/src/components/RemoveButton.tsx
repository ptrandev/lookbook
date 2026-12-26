import { useState } from 'react';
import { deleteOutfit, errorMessage } from '../lib/api.ts';
import { useCloset } from '../store/ClosetContext.tsx';
import { useOutfit } from '../store/OutfitContext.tsx';
import { MAIN_ID } from './Main.tsx';

/** Asks for confirmation on the first click and deletes on the second. */
export function RemoveButton({ name }: { name: string }) {
  const { applyState } = useCloset();
  const { showMessage } = useOutfit();
  const [isAsking, setIsAsking] = useState(false);
  const remove = async () => {
    try {
      applyState(await deleteOutfit(name));
      showMessage(`Removed ${name}.`);
      document.getElementById(MAIN_ID)?.focus({ preventScroll: true });
    } catch (error) {
      showMessage(errorMessage(error), true);
    }
  };
  const click = () => {
    if (isAsking) void remove();
    else setIsAsking(true);
  };
  return (
    <button
      type="button"
      className="quiet"
      aria-label={`${isAsking ? 'Confirm removal of' : 'Remove'} ${name}`}
      onClick={click}
    >
      {isAsking ? 'Confirm removal' : 'Remove'}
    </button>
  );
}
