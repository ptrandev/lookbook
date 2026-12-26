import { useMemo } from 'react';
import { drawPiece } from '../lib/drawing.ts';
import type { Item, Part } from '../lib/types.ts';
import { useCloset } from '../store/ClosetContext.tsx';
import { Drawing } from './Drawing.tsx';

export function PieceDrawing({ part }: { part: Part }) {
  const { look } = useCloset();
  const svg = useMemo(() => drawPiece(look, part), [look, part]);
  return <Drawing svg={svg} />;
}

/** The photo of a piece, or its drawing if there's no photo. */
export function PiecePicture({ piece }: { piece: Item }) {
  if (piece.cutout) return <img src={piece.cutout} alt="" loading="lazy" />;
  return <PieceDrawing part={piece.part} />;
}
