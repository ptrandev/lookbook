import { expect, it } from 'vitest';
import { closet, jeans, shirt } from '../test-utils.tsx';
import { outfitPicture } from './pictures.ts';

it('builds the photo URL of an outfit', () => {
  expect(decodeURIComponent(outfitPicture([shirt, jeans], { shirt: 'full' }, closet))).toBe(
    '/api/outfit.png?id=shirt&id=jeans&tucked=shirt:full&v=shirtjeansglasses',
  );
});
