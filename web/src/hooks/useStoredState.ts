import { useEffect, useState } from 'react';
import { readStored, store, type StorageName } from '../lib/storage.ts';

/** useState with a copy in the browser storage. An older version of the page can leave data that `isValid` rejects. */
export function useStoredState<T>(
  storage: StorageName,
  key: string,
  initial: T,
  isValid: (value: unknown) => value is T,
) {
  const [value, setValue] = useState<T>(() => {
    const stored = readStored(storage, key);
    return isValid(stored) ? stored : initial;
  });
  useEffect(() => {
    store(storage, key, value);
  }, [storage, key, value]);
  return [value, setValue] as const;
}
