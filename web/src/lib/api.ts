import type { AvatarPreview, AvatarSettings, ClosetState, Session, Tucks, Version } from './types.ts';

const TIMEOUT = 20_000; // milliseconds

/** A failed request. The message can be shown to the user. */
export class ApiError extends Error {
  /** `status` is the HTTP status, or 0 if there was no response. */
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

interface Responses {
  '/api/version': Version;
  '/api/state': ClosetState;
  '/api/session': Session;
  '/api/login': undefined;
  '/api/logout': undefined;
  '/api/outfits': ClosetState;
  '/api/avatar': ClosetState;
  '/api/avatar/preview': AvatarPreview;
}

async function send(method: string, path: string, body?: unknown): Promise<Response> {
  try {
    return await fetch(path, {
      method,
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT),
      ...(body === undefined ? {} : { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } }),
    });
  } catch {
    throw new ApiError('The server isn’t answering. Try again in a moment.', 0);
  }
}

async function toApiError(response: Response): Promise<ApiError> {
  const answer: unknown = await response.json().catch(() => null);
  const text = answer !== null && typeof answer === 'object' && 'error' in answer ? answer.error : undefined;
  const message = typeof text === 'string' ? text : 'The request failed. Try again in a moment.';
  return new ApiError(message, response.status);
}

/** `route` selects the response type. Set `path` too if the URL has a parameter. */
async function call<Route extends keyof Responses>(
  method: string,
  route: Route,
  body?: unknown,
  path: string = route,
): Promise<Responses[Route]> {
  const response = await send(method, path, body);
  if (!response.ok) throw await toApiError(response);
  const answer: unknown = response.status === 204 ? undefined : await response.json();
  // The response types are generated from the server models, so there's no check at runtime.
  // eslint-disable-next-line @typescript-eslint/consistent-type-assertions
  return answer as Responses[Route];
}

export const getVersion = () => call('GET', '/api/version');
export const getState = () => call('GET', '/api/state');
export const getSession = () => call('GET', '/api/session');
export const login = (password: string) => call('POST', '/api/login', { password });
export const logout = () => call('POST', '/api/logout');

export const saveOutfit = (name: string, ids: string[], tucked: Tucks) =>
  call('POST', '/api/outfits', { name, ids, tucked });

export const deleteOutfit = (name: string) =>
  call('DELETE', '/api/outfits', undefined, `/api/outfits/${encodeURIComponent(name)}`);

export const previewAvatar = (settings: AvatarSettings) => call('POST', '/api/avatar/preview', { settings });
export const saveAvatar = (settings: AvatarSettings) => call('PUT', '/api/avatar', { settings });

/** The message of an ApiError. Rethrows any other error, because that's a bug in the page. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  throw error;
}
