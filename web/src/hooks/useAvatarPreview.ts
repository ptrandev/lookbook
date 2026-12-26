import { useEffect, useMemo, useState } from 'react';
import { errorMessage, previewAvatar } from '../lib/api.ts';
import { withColors, withoutSaved } from '../lib/avatar.ts';
import type { AvatarPreview } from '../lib/types.ts';
import { useAvatar } from '../store/AvatarContext.tsx';
import { useCloset } from '../store/ClosetContext.tsx';

const DELAY = 120; // milliseconds; avoids a request per step while an arrow key is held

/** The body and garment drawings for the unsaved settings. */
export function useAvatarPreview() {
  const { state } = useCloset();
  const { look, saved } = useAvatar();
  const [preview, setPreview] = useState<AvatarPreview>();
  const [error, setError] = useState('');
  const { height_in, build, shape, chest_in, waist_in, hips_in } = look;
  const sizes = useMemo(
    () => ({ height_in, build, shape, chest_in, waist_in, hips_in }),
    [height_in, build, shape, chest_in, waist_in, hips_in],
  );
  const isSavedSize = Object.keys(withoutSaved(sizes, saved)).length === 0;

  useEffect(() => {
    if (isSavedSize) return undefined;
    let isStale = false;
    const load = async () => {
      try {
        const next = await previewAvatar(sizes);
        if (isStale) return;
        setPreview(next);
        setError('');
      } catch (reason) {
        if (!isStale) setError(errorMessage(reason));
      }
    };
    const timer = setTimeout(() => void load(), DELAY);
    return () => {
      isStale = true;
      clearTimeout(timer);
    };
    // The version is a dependency because the garments in the preview come from the closet.
  }, [sizes, isSavedSize, state.version]);

  const shown = isSavedSize ? undefined : preview;
  const base = shown?.frame ?? state.body;
  const frame = useMemo(() => withColors(base, look), [base, look]);
  return { frame, parts: shown?.parts, error: isSavedSize ? '' : error };
}
