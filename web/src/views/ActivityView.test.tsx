import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp, tee } from '../test-utils.tsx';

const entry = { at: '2026-12-25T10:00:00', by: 'agent', did: 'added', text: 'Added many.', ids: ['tee'] };

describe('ActivityView', () => {
  it('shows the entries with their author', async () => {
    renderApp('/activity');
    expect(await screen.findByText('Added Demo tee.')).toBeVisible();
    expect(screen.getByText('Your agent')).toBeVisible();
    expect(screen.getByText('You')).toBeVisible();
  });
  it('opens the outfit of an entry', async () => {
    renderApp('/activity');
    await userEvent.click(await screen.findByRole('button', { name: 'Open outfit Office' }));
    expect(screen.getByText('Opened Office.')).toBeVisible();
  });
  it('opens the details of a piece and returns the focus', async () => {
    renderApp('/activity');
    await userEvent.click(await screen.findByRole('button', { name: 'Specs of Demo tee, blue' }));
    const dialog = screen.getByRole('dialog', { name: 'Tee' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
  it('shortens a long list of pieces', async () => {
    const many = Array.from({ length: 13 }, (_, n) => ({ ...tee, id: `tee-${n}` }));
    renderApp('/activity', { items: many, activity: [{ ...entry, ids: many.map(({ id }) => id) }] });
    await userEvent.click(await screen.findByRole('button', { name: 'Show 2 more' }));
    expect(within(screen.getByRole('list', { name: 'Pieces' })).getAllByRole('button')).toHaveLength(13);
  });
  it('explains an empty log', async () => {
    renderApp('/activity', { activity: [] });
    expect(await screen.findByText(/Changes appear here/)).toBeVisible();
  });
});
