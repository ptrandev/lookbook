import { expect, it } from 'vitest';
import { closet, jeans, shirt } from '../test-utils.tsx';
import { cardPicture, outfitPicture, sourceSet } from './pictures.ts';

it('builds the photo URL of an outfit', () => {
  expect(decodeURIComponent(outfitPicture([shirt, jeans], { shirt: 'full' }, closet))).toBe(
    '/api/outfit/image?id=shirt&id=jeans&tucked=shirt:full&v=shirtjeansglasses',
  );
});

it('builds the URL of the small outfit photo', () => {
  expect(cardPicture('/api/outfit/image?id=shirt&v=1')).toBe('/api/outfit/image?id=shirt&v=1&w=320');
});

it('lists the sizes of a closet image', () => {
  expect(sourceSet('/cutouts/a.webp?v=1', 900)).toBe(
    '/cutouts/a.webp?v=1&w=160 160w, /cutouts/a.webp?v=1&w=320 320w, /cutouts/a.webp?v=1&w=480 480w, ' +
      '/cutouts/a.webp?v=1&w=640 640w, /cutouts/a.webp?v=1 900w',
  );
});
