import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../test-utils.tsx';

const loggedOut = { status: 401, error: 'Log in first.' };

describe('LoginView', () => {
  it('returns to the requested page after the login', async () => {
    const { server } = renderApp('/looks', {}, { errors: { '/api/version': loggedOut } });
    const password = await screen.findByLabelText('Password');
    expect(screen.getByTestId('url')).toHaveTextContent('/login');
    await waitFor(() => expect(password).toHaveFocus());
    server.errors.clear();
    await userEvent.type(password, 'secret{Enter}');
    expect(await screen.findByRole('heading', { name: 'Saved outfits' })).toBeVisible();
    expect(server.changes).toEqual([{ method: 'POST', path: '/api/login', body: { password: 'secret' } }]);
  });
  it('shows a wrong password and selects it', async () => {
    const { server } = renderApp('/login');
    server.errors.set('/api/login', { status: 401, error: 'Wrong password. Check it and try again.' });
    const password = await screen.findByLabelText<HTMLInputElement>('Password');
    await userEvent.type(password, 'nope{Enter}');
    expect(await screen.findByText('Wrong password. Check it and try again.')).toBeVisible();
    expect(password.selectionEnd).toBe(4);
  });
  it('skips the form with a valid session', async () => {
    const { server } = renderApp('/looks', {}, { errors: { '/api/version': loggedOut } });
    server.session = { login_needed: true, logged_in: true };
    server.errors.clear();
    expect(await screen.findByRole('heading', { name: 'Saved outfits' })).toBeVisible();
  });
  it('shows that the server is offline', async () => {
    renderApp('/login', {}, { errors: { '/api/session': 'offline', '/api/login': 'offline' } });
    await userEvent.type(await screen.findByLabelText('Password'), 'secret{Enter}');
    expect(await screen.findByText(/^The server isn’t answering/)).toBeVisible();
  });
});
