import { mix } from './color.ts';
import { CENTER, left, right } from './geometry.ts';
import { blob, line } from './svg.ts';
import type { Piece } from './types.ts';

/** The closet's own logos and prints, as SVG in drawing coordinates. */
export let ownMarks: Partial<Record<string, string>> = {};

export function marks(own?: Record<string, string>): void {
  ownMarks = Object.fromEntries(Object.entries(own ?? {}).filter(([, svg]) => typeof svg === 'string'));
}

const diamond = (x: number, y: number, half: number, height: number, color: string) =>
  blob(
    `M${CENTER + x} ${y - height}L${CENTER + x + half} ${y}L${CENTER + x} ${y + height}L${CENTER + x - half} ${y}Z`,
    color,
  );

const BUILT_IN: Partial<Record<string, (it: Piece) => string>> = {
  small: (it) => line(`M${right(36)} 222h14M${right(36)} 225h9`, mix(it.col, 0.5), 1.1, 0.75),
  argyle: ({ c: [red, blue, green, light, coral] }) =>
    diamond(-34, 208, 25, 38, blue) +
    diamond(34, 208, 25, 38, blue) +
    diamond(-32, 270, 26, 40, green) +
    diamond(32, 270, 26, 40, green) +
    diamond(0, 262, 33, 52, red) +
    diamond(0, 338, 27, 38, green) +
    line(`M${left(40)} 186L${right(46)} 366`, coral, 1.8, 0.95) +
    line(`M${right(40)} 186L${left(46)} 366`, light, 1.8, 0.95),
};

export const isMark = (name: unknown): name is string =>
  typeof name === 'string' && (Object.hasOwn(ownMarks, name) || Object.hasOwn(BUILT_IN, name));

/** Draw marks by name. fit.ts looks for the comments and leaves marks unwarped. */
export function printed(it: Piece, names: readonly string[] = []): string {
  const shapes = names.map((name) => ownMarks[name] ?? BUILT_IN[name]?.(it) ?? '').join('');
  return shapes && `<!--m-->${shapes}<!--/m-->`;
}

export const emblem = (it: Piece) => printed(it, it.mark);
