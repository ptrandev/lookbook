import { describe, expect, it, vi } from 'vitest';
import { copyText } from './clipboard.ts';

const field = document.createElement('textarea');
field.value = 'Hello';

describe('copyText', () => {
  it('uses the clipboard API', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    expect(await copyText(field)).toBe(true);
    expect(writeText).toHaveBeenCalledWith('Hello');
  });
  it('falls back to execCommand', async () => {
    vi.stubGlobal('navigator', {});
    Object.assign(document, { execCommand: vi.fn(() => false) });
    expect(await copyText(field)).toBe(false);
  });
});
