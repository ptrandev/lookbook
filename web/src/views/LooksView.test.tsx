import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../test-utils.tsx';

const outfitPieces = () =>
  screen.getAllByRole('button', { name: /^Remove Demo/ }).map((b) => b.getAttribute('aria-label'));

describe('LooksView', () => {
  it('opens a saved outfit with its name', async () => {
    renderApp('/looks');
    await userEvent.click(await screen.findByRole('button', { name: /^Office/ }));
    expect(screen.getByText('Opened Office.')).toBeVisible();
    expect(screen.getByRole('textbox', { name: 'Outfit name' })).toHaveValue('Office');
    expect(outfitPieces()).toEqual(['Remove Demo shirt', 'Remove Demo jeans']);
  });
  it('sorts the layers of a daily pick', async () => {
    renderApp('/looks');
    await userEvent.click(await screen.findByRole('button', { name: /^Warm day/ }));
    expect(outfitPieces()).toEqual(['Remove Demo shirt', 'Remove Demo tee', 'Remove Demo jeans']);
    expect(screen.getByRole('textbox', { name: 'Outfit name' })).toHaveValue('');
  });
  it('switches to the outfit view on small screens', async () => {
    renderApp('/looks', {}, { isSmall: true });
    await userEvent.click(await screen.findByRole('button', { name: /^Office/ }));
    expect(screen.getByTestId('url')).toHaveTextContent('/outfit');
  });
  it('deletes an outfit after a confirmation', async () => {
    const { server } = renderApp('/looks');
    await userEvent.click(await screen.findByRole('button', { name: 'Remove Office' }));
    expect(server.changes).toEqual([]);
    await userEvent.click(screen.getByRole('button', { name: 'Confirm removal of Office' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Office/ })).not.toBeInTheDocument());
    expect(screen.getByText('Removed Office.')).toBeVisible();
    expect(screen.getByRole('main')).toHaveFocus();
  });
  it('shows the error when a delete fails', async () => {
    const { server } = renderApp('/looks');
    server.errors.set('/api/outfits/Office', { status: 500, error: 'The disk is full.' });
    await userEvent.click(await screen.findByRole('button', { name: 'Remove Office' }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirm removal of Office' }));
    expect(await screen.findByText('The disk is full.')).toBeVisible();
  });
  it('explains the empty sections', async () => {
    renderApp('/looks', { outfits: [], days: [] });
    expect(await screen.findByText(/Name and save an outfit/)).toBeVisible();
    expect(screen.getByText(/Ask your agent for daily outfit picks/)).toBeVisible();
  });
});
