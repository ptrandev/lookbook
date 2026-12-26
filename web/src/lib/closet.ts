import type { Look } from './drawing.ts';
import type { Closet } from './pieces.ts';
import type { ClosetState, Item } from './types.ts';

/** The closet state with lookups that the views need. */
export interface ClosetData {
  state: ClosetState;
  /** All pieces by id, including wanted and retired ones. */
  pieces: Closet;
  owned: Item[];
  wanted: Item[];
  /** The categories with at least one owned piece. */
  categories: ReadonlySet<string>;
  look: Look;
}

export function parseCloset(state: ClosetState): ClosetData {
  const look = { frame: state.body, marks: state.marks };
  const { items } = state;
  const owned = items.filter((item) => item.owned);
  return {
    state,
    look,
    owned,
    pieces: new Map(items.map((item) => [item.id, item])),
    wanted: items.filter((item) => !item.owned && !item.retired),
    categories: new Set(owned.map((item) => item.category)),
  };
}
