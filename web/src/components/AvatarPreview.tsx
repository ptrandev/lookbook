import { useMemo } from 'react';
import { drawOutfit } from '../lib/drawing.ts';
import type { Frame, Part } from '../lib/types.ts';
import { useCloset } from '../store/ClosetContext.tsx';
import { useOutfit } from '../store/OutfitContext.tsx';
import { Drawing } from './Drawing.tsx';

interface Props {
  frame: Frame;
  /** Garment drawings for this body. Defaults to the saved ones. */
  parts: Record<string, Part> | undefined;
  error: string;
}

/** The figure in the current outfit, or in plain clothes. */
export function AvatarPreview({ frame, parts, error }: Props) {
  const { pieces: closet, look } = useCloset();
  const { outfit, pieces } = useOutfit();
  const svg = useMemo(
    () => drawOutfit({ frame, marks: look.marks }, pieces, outfit.tucked, closet, parts),
    [frame, look.marks, pieces, outfit.tucked, closet, parts],
  );
  return (
    <section className="side avatar-preview" aria-labelledby="preview-title">
      <h2 id="preview-title">Preview</h2>
      <div className="stage">
        <Drawing svg={svg} />
      </div>
      <p className={error ? 'bad' : 'soft'} role="status">
        {error || (pieces.length > 0 ? 'Wearing your current outfit.' : 'Pick pieces in Closet to try them on here.')}
      </p>
    </section>
  );
}
