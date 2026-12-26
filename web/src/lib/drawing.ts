// The engine keeps the body and the marks as global state, so each function here sets them first.

import * as engine from '../draw/index.ts';
import { fullName, withAlwaysWorn, type Closet } from './pieces.ts';
import { settle } from './settle.ts';
import type { Frame, Item, Part, Tucks } from './types.ts';

/** The body and the custom logos and prints of a closet. */
export interface Look {
  frame: Frame;
  marks: Record<string, string>;
}

let current: Look | undefined;

function applyLook(look: Look) {
  if (look === current) return;
  engine.body(look.frame);
  engine.marks(look.marks);
  current = look;
}

export function drawPiece(look: Look, part: Part): string {
  applyLook(look);
  return engine.piece(part);
}

/** Draws the figure in an outfit. `parts` overrides the garment drawings, for the avatar preview. */
export function drawOutfit(
  look: Look,
  pieces: Item[],
  tucked: Tucks,
  closet: Closet,
  parts?: Record<string, Part>,
): string {
  applyLook(look);
  const worn = withAlwaysWorn(pieces, closet).map((piece) => ({
    ...(parts?.[piece.id] ?? piece.part),
    name: fullName(piece),
  }));
  return engine.looks(worn, settle(pieces, tucked))[0]?.svg ?? '';
}

export function drawHead(frame: Frame): string {
  current = undefined;
  return engine.head(frame);
}

/** Gradients that all drawings on the page refer to. */
export const sharedDefinitions = () => engine.defs();
