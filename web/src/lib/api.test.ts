import { describe, expect, it, vi } from 'vitest';
import { ApiError, deleteOutfit, errorMessage, getState, login, logout } from './api.ts';

const respond = (body: BodyInit | null, status = 200) => {
  const fetch = vi.fn<typeof window.fetch>(() => Promise.resolve(new Response(body, { status })));
  vi.stubGlobal('fetch', fetch);
  return fetch;
};

describe('api', () => {
  it('sends JSON', async () => {
    const fetch = respond(null, 204);
    await login('secret');
    expect(fetch).toHaveBeenCalledWith(
      '/api/login',
      expect.objectContaining({
        method: 'POST',
        body: '{"password":"secret"}',
        headers: { 'Content-Type': 'application/json' },
      }),
    );
  });
  it('sends no body without data', async () => {
    const fetch = respond(null, 204);
    await logout();
    expect(fetch.mock.calls[0]?.[1]).not.toHaveProperty('body');
  });
  it('escapes names in URLs', async () => {
    const fetch = respond('{}');
    await deleteOutfit('A/B & C');
    expect(fetch).toHaveBeenCalledWith('/api/outfits/A%2FB%20%26%20C', expect.anything());
  });
  it('throws the message of the server', async () => {
    respond('{"error":"Log in first."}', 401);
    await expect(getState()).rejects.toMatchObject({ message: 'Log in first.', status: 401 });
  });
  it('has a message for an invalid response', async () => {
    respond('<html>', 502);
    await expect(getState()).rejects.toMatchObject({ message: 'The request failed. Try again in a moment.' });
  });
  it('reports status 0 when offline', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')));
    await expect(getState()).rejects.toMatchObject({ status: 0 });
  });
  it('rethrows errors that are not from the API', () => {
    expect(errorMessage(new ApiError('No.', 400))).toBe('No.');
    expect(() => errorMessage(new Error('bug'))).toThrow('bug');
  });
});
