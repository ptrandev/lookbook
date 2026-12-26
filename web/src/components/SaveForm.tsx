import { useRef, type SyntheticEvent } from 'react';
import { errorMessage, saveOutfit } from '../lib/api.ts';
import { settle } from '../lib/settle.ts';
import { useCloset } from '../store/ClosetContext.tsx';
import { useOutfit } from '../store/OutfitContext.tsx';

export function SaveForm() {
  const { state, applyState } = useCloset();
  const { outfit, pieces, name, setName, showMessage } = useOutfit();
  const field = useRef<HTMLInputElement>(null);

  const save = async () => {
    const title = name.trim();
    if (!title) {
      showMessage('Enter a name to save this outfit.', true);
      field.current?.focus();
      return;
    }
    const isUpdate = state.outfits.some((saved) => saved.name === title);
    const ids = pieces.map(({ id }) => id);
    try {
      applyState(await saveOutfit(title, ids, settle(pieces, outfit.tucked)));
      showMessage(isUpdate ? `Updated ${title}.` : `Saved ${title}. Find it under Looks.`);
    } catch (error) {
      showMessage(errorMessage(error), true);
    }
  };
  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    void save();
  };
  return (
    <form className="save" onSubmit={submit}>
      <label>
        <span className="sr">Outfit name</span>
        <input
          ref={field}
          className="field"
          maxLength={80}
          placeholder="Outfit name"
          autoComplete="off"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <button className="solid" disabled={pieces.length === 0}>
        Save outfit
      </button>
    </form>
  );
}
