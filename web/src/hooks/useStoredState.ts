import { useEffect, useState } from 'react';

function read(storage: Storage, key: string): unknown {
  try {
    return JSON.parse(storage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

/** useState with a copy in the browser storage. An older version of the page can leave data that `isValid` rejects. */
export function useStoredState<T>(storage: Storage, key: string, initial: T, isValid: (value: unknown) => value is T) {
  const [value, setValue] = useState<T>(() => {
    const stored = read(storage, key);
    return isValid(stored) ? stored : initial;
  });
  useEffect(() => {
    storage.setItem(key, JSON.stringify(value));
  }, [storage, key, value]);
  return [value, setValue] as const;
}
