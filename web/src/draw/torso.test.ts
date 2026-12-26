import { expect, it } from 'vitest';
import { WAIST, right } from './geometry.ts';
import { tuckedHem } from './torso.ts';

it('ends the right side of a tucked hem higher below a half tuck', () => {
  expect(tuckedHem(7, 325)).toContain(`L${right(WAIST)} 333C`);
  expect(tuckedHem(7, 325, true)).toContain(`L${right(WAIST)} 325C`);
});
