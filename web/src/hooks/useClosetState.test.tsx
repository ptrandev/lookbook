import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { jeans, renderApp } from '../test-utils.tsx';

const checkNow = () => fireEvent(document, new Event('visibilitychange'));

describe('useClosetState', () => {
  it('loads the state again when the version changes', async () => {
    const { server } = renderApp('/closet');
    await screen.findByText('10 pieces');
    checkNow();
    server.update({ items: [jeans] });
    checkNow();
    expect(await screen.findByText('1 piece')).toBeVisible();
    expect(server.requests.filter(({ path }) => path === '/api/state')).toHaveLength(2);
  });
  it('keeps the closet visible when the server is offline', async () => {
    const { server } = renderApp('/closet');
    await screen.findByText('10 pieces');
    server.errors.set('/api/version', 'offline');
    checkNow();
    expect(await screen.findByRole('alert')).toHaveTextContent(/The server isn’t answering.*Closet last checked at/);
    expect(screen.getByText('10 pieces')).toBeVisible();
    server.errors.clear();
    await userEvent.click(screen.getByRole('button', { name: 'Retry now' }));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });
  it('links to the login when the session ends', async () => {
    const { server } = renderApp('/closet');
    await screen.findByText('10 pieces');
    server.errors.set('/api/version', { status: 401, error: 'Log in first.' });
    checkNow();
    expect(await screen.findByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login');
  });
  it('shows a server error', async () => {
    const { server } = renderApp('/closet');
    await screen.findByText('10 pieces');
    server.errors.set('/api/version', { status: 500, error: 'garments.json is not valid JSON.' });
    checkNow();
    expect(await screen.findByRole('alert')).toHaveTextContent('garments.json is not valid JSON.');
  });
  it('waits for the server on the first load', async () => {
    const { server } = renderApp('/closet', {}, { errors: { '/api/version': 'offline' } });
    expect(await screen.findByText(/lookbook serve/)).toBeVisible();
    server.errors.set('/api/version', { status: 500, error: 'Broken file.' });
    checkNow();
    expect(await screen.findByText('Broken file.')).toBeVisible();
    server.errors.clear();
    checkNow();
    expect(await screen.findByText('10 pieces')).toBeVisible();
  });
  it('ignores a slow answer after a save', async () => {
    const { server } = renderApp('/looks');
    const remove = await screen.findByRole('button', { name: 'Remove Office' });
    const fetch = vi.fn(server.fetch);
    let release = () => {};
    const slow = new Promise<void>((resolve) => (release = resolve));
    const old = { ...server.state, version: 'old' };
    fetch.mockImplementation(async (path, init) => {
      if (path === '/api/version') return Response.json({ version: 'old' });
      if (path !== '/api/state') return server.fetch(path, init);
      await slow;
      return Response.json(old);
    });
    vi.stubGlobal('fetch', fetch);
    checkNow();
    await userEvent.click(remove);
    await userEvent.click(screen.getByRole('button', { name: 'Confirm removal of Office' }));
    await screen.findByText('Removed Office.');
    release();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByRole('button', { name: 'Remove Office' })).not.toBeInTheDocument();
  });
});
