import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useStoredState } from '../hooks/useStoredState.ts';
import { saveAvatar } from '../lib/api.ts';
import {
  isAvatarDraft,
  savedLook,
  toSettings,
  withoutSaved,
  type AvatarDraft,
  type AvatarLook,
} from '../lib/avatar.ts';
import { useCloset } from './ClosetContext.tsx';

interface AvatarValue {
  /** The saved look. */
  saved: AvatarLook;
  /** The saved look with the unsaved changes. */
  look: AvatarLook;
  isUnsaved: boolean;
  change: (change: AvatarDraft) => void;
  undo: () => void;
  save: () => Promise<void>;
}

const AvatarContext = createContext<AvatarValue | null>(null);

export function useAvatar(): AvatarValue {
  const value = useContext(AvatarContext);
  if (!value) throw new Error('useAvatar needs an <AvatarProvider> around it');
  return value;
}

export function AvatarProvider({ children }: { children: ReactNode }) {
  const { state, applyState } = useCloset();
  const [draft, setDraft] = useStoredState<AvatarDraft>('localStorage', 'avatar-draft', {}, isAvatarDraft);
  const value = useMemo(() => {
    const saved = savedLook(state.avatar);
    const changes = withoutSaved(draft, saved);
    const look = { ...saved, ...changes };
    return {
      saved,
      look,
      isUnsaved: Object.keys(changes).length > 0,
      change: (change: AvatarDraft) => setDraft((old) => withoutSaved({ ...old, ...change }, saved)),
      undo: () => setDraft({}),
      save: async () => {
        applyState(await saveAvatar(toSettings(look)));
        // Keep changes made during the request.
        setDraft((old) => withoutSaved(old, look));
      },
    };
  }, [state.avatar, draft, setDraft, applyState]);
  return <AvatarContext value={value}>{children}</AvatarContext>;
}
