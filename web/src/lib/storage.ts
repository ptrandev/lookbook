// The browser can block its storage, and then even reading `window.localStorage` throws. The page works without it.

export type StorageName = 'localStorage' | 'sessionStorage';

export function readStored(storage: StorageName, key: string): unknown {
  try {
    return JSON.parse(window[storage].getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

export function store(storage: StorageName, key: string, value: unknown) {
  try {
    window[storage].setItem(key, JSON.stringify(value));
  } catch {
    // The value lasts until the page closes.
  }
}

/** Removes everything except the value of `kept`. */
export function clearStored(storage: StorageName, kept?: string) {
  try {
    for (const key of Object.keys(window[storage])) if (key !== kept) window[storage].removeItem(key);
  } catch {
    // Nothing is stored.
  }
}
