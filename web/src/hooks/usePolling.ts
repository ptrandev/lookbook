import { useEffect } from 'react';

const INTERVAL = 15_000; // milliseconds

const isVisible = () => document.visibilityState === 'visible';

/** Calls `check` on mount, every 15 seconds while the page is visible, and when it becomes visible again. */
export function usePolling(check: () => Promise<void>) {
  useEffect(() => {
    const checkIfVisible = () => {
      if (isVisible()) void check();
    };
    checkIfVisible();
    const timer = setInterval(checkIfVisible, INTERVAL);
    document.addEventListener('visibilitychange', checkIfVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', checkIfVisible);
    };
  }, [check]);
}
