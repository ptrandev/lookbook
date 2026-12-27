import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { makeItem, renderApp, tee } from '../test-utils.tsx';

const panel = () => within(screen.getByRole('region', { name: 'Outfit' }));

async function renderOutfit(picked: string[], tucked = {}) {
  sessionStorage.setItem('outfit', JSON.stringify({ picked, tucked }));
  const app = renderApp('/closet');
  await screen.findByRole('region', { name: 'Outfit' });
  return app;
}

describe('OutfitPanel', () => {
  it('restores the outfit after a reload', async () => {
    await renderOutfit(['shirt', 'jeans']);
    expect(panel().getByRole('button', { name: 'Remove Demo shirt' })).toBeVisible();
    expect(panel().getByRole('img', { name: /^Outfit flatlay with Demo shirt, blue, Demo jeans, blue/ })).toBeVisible();
  });
  it('ignores an invalid stored outfit', async () => {
    sessionStorage.setItem('outfit', '{"picked":[1],"tucked":{}}');
    renderApp('/closet');
    expect(await screen.findByText(/^Pick pieces from Closet/)).toBeVisible();
  });
  it('changes the hem and the collar', async () => {
    await renderOutfit(['shirt', 'jeans']);
    await userEvent.selectOptions(panel().getByLabelText('How to wear Demo shirt'), 'Full tuck');
    expect(panel().getByText('Demo shirt: full tuck.')).toBeVisible();
    await userEvent.selectOptions(panel().getByLabelText('Collar style for Demo shirt'), 'Collar open');
    expect(panel().getByText('Demo shirt: open collar.')).toBeVisible();
  });
  it('rolls the sleeves and opens the buttons of a cardigan', async () => {
    await renderOutfit(['cardigan', 'jeans']);
    await userEvent.selectOptions(panel().getByLabelText('Buttons of Demo cardigan'), 'Bottom 2 open');
    expect(panel().getByText('Demo cardigan: bottom 2 open.')).toBeVisible();
    await userEvent.selectOptions(panel().getByLabelText('Sleeves of Demo cardigan'), 'Sleeves rolled');
    expect(panel().getByText('Demo cardigan: sleeves rolled.')).toBeVisible();
    await userEvent.selectOptions(panel().getByLabelText('How to wear Demo cardigan'), 'Full tuck');
    expect(panel().queryByLabelText('Buttons of Demo cardigan')).not.toBeInTheDocument();
    expect(panel().getByLabelText('Sleeves of Demo cardigan')).toHaveDisplayValue('Sleeves rolled');
  });
  it('changes the layer order', async () => {
    await renderOutfit(['tee', 'shirt']);
    expect(panel().getByRole('button', { name: 'Move Demo shirt outward' })).toBeDisabled();
    await userEvent.click(panel().getByRole('button', { name: 'Move Demo shirt inward' }));
    expect(panel().getByText('Demo shirt is now under Demo tee.')).toBeVisible();
  });
  it('moves the focus after a removal', async () => {
    await renderOutfit(['shirt']);
    await userEvent.click(panel().getByRole('button', { name: 'Remove Demo shirt' }));
    expect(screen.getByRole('heading', { name: 'Outfit' })).toHaveFocus();
  });
  it('fills and clears the outfit', async () => {
    await renderOutfit([]);
    await userEvent.click(panel().getByRole('button', { name: 'Surprise me' }));
    expect(panel().getByText('Picked a random outfit.')).toBeVisible();
    await userEvent.click(panel().getByRole('button', { name: 'Clear' }));
    expect(panel().getByText('Outfit cleared.')).toBeVisible();
    expect(panel().getByRole('button', { name: 'Clear' })).toBeDisabled();
  });
  it('links empty slots to their category', async () => {
    await renderOutfit(['shirt']);
    await userEvent.click(panel().getByRole('link', { name: 'Add jacket' }));
    expect(screen.getByTestId('url')).toHaveTextContent('/closet?category=outerwear');
  });
  it('adds another layer to a slot', async () => {
    const polo = makeItem('polo', 'polos', { rank: 1, styles: ['out'] });
    sessionStorage.setItem('outfit', '{"picked":["tee"],"tucked":{}}');
    renderApp('/closet', { items: [tee, polo] });
    await userEvent.click(await screen.findByRole('button', { name: 'Add Demo polo as another layer' }));
    expect(panel().getByRole('button', { name: 'Remove Demo tee' })).toBeVisible();
    expect(panel().getByRole('button', { name: 'Remove Demo polo' })).toBeVisible();
  });
  it('reports photos that do not load', async () => {
    await renderOutfit(['shirt']);
    fireEvent.error(panel().getByRole('img', { name: /^Outfit flatlay/ }));
    expect(panel().getByText(/^The outfit photo didn’t load/)).toBeVisible();
  });
});

describe('SaveForm', () => {
  it('saves the outfit with the settled styles', async () => {
    const { server } = await renderOutfit(['tee', 'shirt'], { shirt: 'full' });
    await userEvent.type(panel().getByLabelText('Outfit name'), 'Dinner{Enter}');
    expect(await panel().findByText('Saved Dinner. Find it under Looks.')).toBeVisible();
    expect(server.changes[0]?.body).toEqual({
      name: 'Dinner',
      ids: ['tee', 'shirt'],
      tucked: { tee: 'full', shirt: 'full' },
    });
    await userEvent.click(panel().getByRole('button', { name: 'Save outfit' }));
    expect(await panel().findByText('Updated Dinner.')).toBeVisible();
  });
  it('needs a name', async () => {
    const { server } = await renderOutfit(['tee']);
    await userEvent.click(panel().getByRole('button', { name: 'Save outfit' }));
    expect(panel().getByText('Enter a name to save this outfit.')).toBeVisible();
    expect(panel().getByLabelText('Outfit name')).toHaveFocus();
    expect(server.changes).toEqual([]);
  });
  it('shows the error when a save fails', async () => {
    const { server } = await renderOutfit(['tee']);
    server.errors.set('/api/outfits', { status: 400, error: 'This name is too long.' });
    await userEvent.type(panel().getByLabelText('Outfit name'), 'Long{Enter}');
    expect(await panel().findByText('This name is too long.')).toBeVisible();
  });
});

describe('WornPhotos', () => {
  it('opens the outfit from a photo', async () => {
    await renderOutfit(['jeans']);
    expect(panel().getByText('Not in your closet: a red cap')).toBeVisible();
    await userEvent.click(panel().getByRole('button', { name: 'Open this outfit' }));
    await waitFor(() => expect(panel().getByRole('button', { name: 'Remove Demo boots' })).toBeVisible());
    expect(panel().getByLabelText('How to wear Demo tee')).toHaveValue('full');
  });
  it('adds a single piece from a photo', async () => {
    await renderOutfit(['jeans']);
    await userEvent.click(panel().getByRole('button', { name: /^Demo boots.*possible match/ }));
    expect(panel().getByText('Added Demo boots.')).toBeVisible();
  });
});
