import { cn } from 'cn';
import { useMemo } from 'react';
import { drawPiece } from '../lib/drawing.ts';
import { sourceSet } from '../lib/pictures.ts';
import type { Item, Part } from '../lib/types.ts';
import { useCloset } from '../store/ClosetContext.tsx';
import { Drawing } from './Drawing.tsx';

export function PieceDrawing({ part, className }: { part: Part; className?: string }) {
  const { look } = useCloset();
  const svg = useMemo(() => drawPiece(look, part), [look, part]);
  return <Drawing svg={svg} className={className} />;
}

interface PhotoProps {
  /** The URL of the cutout. */
  src: string;
  alt?: string;
  /** The width on the page. Browsers that support `auto` measure it themselves if the image is lazy. */
  sizes: string;
  isLazy?: boolean;
  className: string;
}

/** The photo of a piece, in the size that the screen needs. */
export function PiecePhoto({ src, alt = '', sizes, isLazy = true, className }: PhotoProps) {
  return (
    <img
      className={cn('object-contain', className)}
      // `src` comes last, because some browsers start the download as soon as it is set.
      loading={isLazy ? 'lazy' : 'eager'}
      decoding="async"
      sizes={isLazy ? `auto, ${sizes}` : sizes}
      srcSet={sourceSet(src, 900)}
      src={src}
      alt={alt}
    />
  );
}

interface Props {
  piece: Item;
  sizes: string;
  className: string;
}

/** The photo of a piece, or its drawing if there's no photo. */
export function PiecePicture({ piece, sizes, className }: Props) {
  if (piece.cutout) return <PiecePhoto src={piece.cutout} sizes={sizes} className={className} />;
  return <PieceDrawing part={piece.part} className={className} />;
}
