import { useMemo } from 'react';
import { drawOutfit } from '../lib/drawing.ts';
import type { Frame, Part } from '../lib/types.ts';
import { useCloset } from '../store/ClosetContext.tsx';
import { useOutfit } from '../store/OutfitContext.tsx';
import { Drawing } from './Drawing.tsx';
import { SidePanel } from './SidePanel.tsx';
import { Stage } from './Stage.tsx';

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
    // It's first in the document, because small screens show it above the form. There it stays in view under the header,
    // which is 81px high without the search field.
    <SidePanel
      className="max-lg:sticky max-lg:top-[81px] max-lg:z-2 max-lg:bg-background max-lg:py-2.5 lg:col-start-3 lg:row-start-1"
      aria-labelledby="preview-title"
    >
      <h2 id="preview-title" className="max-lg:hidden">
        Preview
      </h2>
      <Stage className="mt-0 mb-1.5 min-h-0 lg:my-3.5 lg:min-h-85">
        <Drawing svg={svg} className="h-[30dvh] py-2 lg:h-[min(74vh,760px)] lg:py-5" />
      </Stage>
      <p className={error ? 'text-destructive' : 'text-muted-foreground'} role="status">
        {error || (pieces.length > 0 ? 'Wearing your current outfit.' : 'Pick pieces in Closet to try them on here.')}
      </p>
    </SidePanel>
  );
}
