import { useCallback, useRef, useState } from 'react';
import { ApiError, getState, getVersion } from '../lib/api.ts';
import { parseCloset, type ClosetData } from '../lib/closet.ts';
import type { ClosetState } from '../lib/types.ts';
import { usePolling } from './usePolling.ts';

/** Why the page can't load the current closet. */
export type SyncError = { kind: 'offline'; since?: Date } | { kind: 'logged out' } | { kind: 'problem'; text: string };

function toSyncError(error: unknown, since?: Date): SyncError {
  if (!(error instanceof ApiError)) throw error;
  if (error.status === 0) return { kind: 'offline', ...(since ? { since } : {}) };
  return error.status === 401 ? { kind: 'logged out' } : { kind: 'problem', text: error.message };
}

/** Loads the closet and reloads it when its version changes. */
export function useClosetState() {
  const [data, setData] = useState<ClosetData>();
  const [syncError, setSyncError] = useState<SyncError>();
  const version = useRef<string>(undefined);
  const seen = useRef<Date>(undefined);

  const applyState = useCallback((state: ClosetState) => {
    version.current = state.version;
    seen.current = new Date();
    setData(parseCloset(state));
    setSyncError(undefined);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const shown = version.current;
      const now = await getVersion();
      if (now.version !== shown) {
        const state = await getState();
        // Skip this state if a save finished during the request, because the save returned a newer one.
        if (version.current === shown) applyState(state);
      }
      seen.current = new Date();
      setSyncError(undefined);
    } catch (error) {
      setSyncError(toSyncError(error, seen.current));
    }
  }, [applyState]);

  usePolling(refresh);
  return { data, syncError, applyState, refresh };
}
