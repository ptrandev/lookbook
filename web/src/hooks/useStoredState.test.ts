import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { isUnit, type Unit } from '../lib/units.ts';
import { useStoredState } from './useStoredState.ts';

const render = () => renderHook(() => useStoredState<Unit>('localStorage', 'unit', 'in', isUnit));

describe('useStoredState', () => {
  it('stores each change', () => {
    const { result } = render();
    act(() => result.current[1]('cm'));
    expect(localStorage.getItem('unit')).toBe('"cm"');
    expect(render().result.current[0]).toBe('cm');
  });
  it.each(['"miles"', 'not json'])('ignores %s', (stored) => {
    localStorage.setItem('unit', stored);
    expect(render().result.current[0]).toBe('in');
  });
});
