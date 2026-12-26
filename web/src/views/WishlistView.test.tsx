import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { jeans, renderApp } from '../test-utils.tsx';

describe('WishlistView', () => {
  it('lists the wanted pieces', async () => {
    renderApp('/wishlist');
    expect(await screen.findByRole('heading', { name: 'Wishlist' })).toBeVisible();
    expect(screen.getByText('1 piece')).toBeVisible();
    expect(screen.getByRole('button', { name: /^Demo\s*Scarf/ })).toBeEnabled();
  });
  it('explains an empty wishlist', async () => {
    renderApp('/wishlist', { items: [jeans] });
    expect(await screen.findByText(/Ask your agent to add a piece to your wishlist/)).toBeVisible();
  });
});
