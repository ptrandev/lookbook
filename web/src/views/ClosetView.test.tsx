import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderApp } from '../test-utils.tsx';

const tiles = () => within(screen.getByRole('main')).getAllByRole('button', { pressed: undefined, name: /Demo/ });

describe('ClosetView', () => {
  it('lists the owned pieces', async () => {
    renderApp('/closet');
    expect(await screen.findByRole('heading', { name: 'All clothes' })).toBeVisible();
    expect(screen.getByText('10 pieces')).toBeVisible();
    expect(tiles().length).toBeGreaterThan(0);
  });
  it('filters by category', async () => {
    renderApp('/closet');
    await userEvent.click(await screen.findByRole('link', { name: /^Trousers/ }));
    expect(screen.getByRole('heading', { name: 'Trousers' })).toBeVisible();
    expect(screen.getByText('2 pieces')).toBeVisible();
    expect(screen.getByTestId('url')).toHaveTextContent('/closet?category=trousers');
  });
  it('removes a filter with a second click', async () => {
    renderApp('/closet?category=trousers');
    await userEvent.click(await screen.findByRole('link', { name: /^Trousers/ }));
    expect(screen.getByText('10 pieces')).toBeVisible();
  });
  it('searches and resets', async () => {
    renderApp('/closet');
    await userEvent.type(await screen.findByRole('searchbox'), 'zzz');
    expect(screen.getByText('No pieces match. Change your search or clear a filter.')).toBeVisible();
    await userEvent.click(screen.getByRole('link', { name: 'Clear search and filters' }));
    expect(screen.getByText('10 pieces')).toBeVisible();
  });
  it('adds and removes a piece', async () => {
    renderApp('/closet');
    const tile = await screen.findByRole('button', { name: /^Demo\s*Tee/ });
    await userEvent.click(tile);
    expect(tile).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Added Demo tee as a layer.')).toBeVisible();
    await userEvent.click(tile);
    expect(tile).toHaveAttribute('aria-pressed', 'false');
  });
  it('disables pieces that are always worn', async () => {
    renderApp('/closet');
    expect(await screen.findByRole('button', { name: /^Always worn/ })).toBeDisabled();
  });
  it('shows the first message for the agent in an empty closet', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    renderApp('/closet', { items: [] });
    await screen.findByRole('heading', { name: 'Your closet is empty' });
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockImplementation(writeText);
    await user.click(screen.getByRole('button', { name: 'Copy message' }));
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('lookbook'));
    expect(await screen.findByText(/^Copied/)).toBeVisible();
  });
  it('names the entries that are invalid', async () => {
    renderApp('/closet', { wrong: ['bad-hat'] });
    expect(await screen.findByText(/bad-hat/)).toBeVisible();
  });
});
