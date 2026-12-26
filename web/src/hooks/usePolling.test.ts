import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { usePolling } from './usePolling.ts';

describe('usePolling', () => {
  it('checks every 15 seconds until unmount', () => {
    vi.useFakeTimers();
    const check = vi.fn(() => Promise.resolve());
    const { unmount } = renderHook(() => usePolling(check));
    expect(check).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(15_000);
    expect(check).toHaveBeenCalledTimes(2);
    unmount();
    vi.advanceTimersByTime(60_000);
    expect(check).toHaveBeenCalledTimes(2);
  });
  it('waits while the page is hidden', () => {
    vi.useFakeTimers();
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    const check = vi.fn(() => Promise.resolve());
    renderHook(() => usePolling(check));
    vi.advanceTimersByTime(60_000);
    expect(check).not.toHaveBeenCalled();
    visibility.mockReturnValue('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(check).toHaveBeenCalledTimes(1);
  });
});
