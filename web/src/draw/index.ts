// The drawing engine. Call `body` and `marks` first: they apply to all following drawings.

import { body } from './person.ts';
import { portraitHead } from './pictures.ts';
import type { Frame } from './types.ts';

export { marks } from './marks.ts';
export { alone, defs, file, looks, piece } from './pictures.ts';
export { body };

/** Draw a head and shoulders, for the hair picker. Changes the current body. */
export function head(frame: Frame): string {
  body(frame);
  return portraitHead();
}
