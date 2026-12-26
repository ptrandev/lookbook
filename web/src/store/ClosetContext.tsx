import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { PlainPage } from '../components/PlainPage.tsx';
import { useClosetState, type SyncError } from '../hooks/useClosetState.ts';
import type { ClosetData } from '../lib/closet.ts';
import type { ClosetState } from '../lib/types.ts';

interface ClosetValue extends ClosetData {
  syncError: SyncError | undefined;
  /** Applies the state that the server returned for a change. */
  applyState: (state: ClosetState) => void;
  /** Checks for changes now. */
  refresh: () => Promise<void>;
}

const ClosetContext = createContext<ClosetValue | null>(null);

export function useCloset(): ClosetValue {
  const value = useContext(ClosetContext);
  if (!value) throw new Error('useCloset needs a <ClosetProvider> around it');
  return value;
}

/** Shown until the closet loads. The provider keeps polling after an error. */
function LoadingScreen({ syncError }: { syncError: SyncError | undefined }) {
  const { pathname, search } = useLocation();
  if (syncError?.kind === 'logged out') return <Navigate to="/login" replace state={{ from: pathname + search }} />;
  const text = !syncError
    ? 'Loading your closet…'
    : syncError.kind === 'problem'
      ? syncError.text
      : 'The server isn’t answering. Check that `lookbook serve` is running. This page will reload by itself.';
  return (
    <PlainPage>
      <p role="status">{text}</p>
    </PlainPage>
  );
}

export function ClosetProvider({ children }: { children: ReactNode }) {
  const { data, syncError, applyState, refresh } = useClosetState();
  const value = useMemo(
    () => data && { ...data, syncError, applyState, refresh },
    [data, syncError, applyState, refresh],
  );
  if (!value) return <LoadingScreen syncError={syncError} />;
  return <ClosetContext value={value}>{children}</ClosetContext>;
}
