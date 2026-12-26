import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../test-utils.tsx';

const link = (name: RegExp) => screen.getByRole('link', { name });

describe('Header', () => {
  it('counts the pieces and outfits', async () => {
    renderApp('/looks');
    expect(await screen.findByRole('link', { name: /^Closet\s*10/ })).toBeVisible();
    expect(link(/^Wishlist\s*1/)).toBeVisible();
    expect(link(/^Looks\s*2/)).toHaveAttribute('aria-current', 'page');
  });
  it('moves the focus to the new view', async () => {
    renderApp('/closet');
    await userEvent.click(await screen.findByRole('link', { name: /^Activity/ }));
    expect(screen.getByRole('main')).toHaveFocus();
    await userEvent.click(link(/^Outfit/));
    expect(screen.getByRole('heading', { name: 'Outfit' })).toHaveFocus();
  });
  it('searches the closet from another view', async () => {
    renderApp('/looks');
    const search = await screen.findByRole('searchbox');
    await userEvent.type(search, 'jeans');
    expect(screen.getByTestId('url')).toHaveTextContent('/closet?search=jeans');
    expect(screen.getByRole('searchbox')).toHaveFocus();
  });
  it('keeps the search between the closet and the wishlist', async () => {
    renderApp('/closet?search=scarf&warmth=2');
    await userEvent.click(await screen.findByRole('link', { name: /^Wishlist/ }));
    expect(screen.getByTestId('url')).toHaveTextContent('/wishlist?search=scarf');
  });
  it('redirects unknown URLs to the closet', async () => {
    renderApp('/nothing');
    expect(await screen.findByRole('heading', { name: 'All clothes' })).toBeVisible();
  });
});

describe('log out', () => {
  it('is hidden without a password', async () => {
    renderApp('/closet');
    await screen.findByText('10 pieces');
    expect(screen.queryByRole('button', { name: 'Log out' })).not.toBeInTheDocument();
  });
  it('clears the browser storage', async () => {
    localStorage.setItem('avatar-draft', '{"height_in":70}');
    renderApp('/closet', { login: true });
    await userEvent.click(await screen.findByRole('button', { name: 'Log out' }));
    expect(await screen.findByLabelText('Password')).toBeVisible();
    expect(localStorage.getItem('avatar-draft')).toBeNull();
  });
  it('reports a failure', async () => {
    renderApp('/closet', { login: true }, { errors: { '/api/logout': 'offline' } });
    await userEvent.click(await screen.findByRole('button', { name: 'Log out' }));
    expect(await screen.findByText(/^Couldn’t log out/)).toBeVisible();
  });
});
