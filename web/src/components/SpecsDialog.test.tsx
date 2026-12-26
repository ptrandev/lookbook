import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../test-utils.tsx';

async function openSpecs(url: string, name: string) {
  renderApp(url);
  await screen.findByRole('banner');
  const main = within(screen.getByRole('main'));
  await userEvent.click(main.getByRole('button', { name: `Specs of ${name}` }));
  return within(screen.getByRole('dialog'));
}

describe('SpecsDialog', () => {
  it('shows the specs and the photo', async () => {
    const dialog = await openSpecs('/closet', 'Demo chinos, blue');
    expect(dialog.getByRole('heading', { name: 'Chinos' })).toBeVisible();
    expect(dialog.getByText('Similar item shown')).toBeVisible();
    expect(dialog.getByText('Size', { selector: 'dt' }).nextSibling).toHaveTextContent('M');
  });
  it('adds the piece and closes', async () => {
    const dialog = await openSpecs('/closet', 'Demo jeans, blue');
    await userEvent.click(dialog.getByRole('button', { name: 'Add to outfit' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('Added Demo jeans.')).toBeVisible();
  });
  it('links to the shop', async () => {
    const dialog = await openSpecs('/wishlist', 'Demo scarf, blue');
    expect(dialog.getByRole('link', { name: 'Open shop page' })).toHaveAttribute('href', 'https://shop.example/scarf');
  });
  it('has no button for a piece that is always worn', async () => {
    const dialog = await openSpecs('/closet', 'Demo glasses, blue');
    expect(dialog.getByText('Always worn')).toBeVisible();
    expect(dialog.queryByRole('button', { name: 'Add to outfit' })).not.toBeInTheDocument();
  });
  it('closes on a click on the backdrop', async () => {
    await openSpecs('/closet', 'Demo jeans, blue');
    await userEvent.click(screen.getByRole('dialog'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
