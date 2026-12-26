import { fullName } from '../lib/pieces.ts';
import type { Item } from '../lib/types.ts';
import { useSpecs } from '../store/SpecsContext.tsx';

export function SpecsButton({ piece }: { piece: Item }) {
  const show = useSpecs();
  return (
    <button type="button" className="quiet" aria-label={`Specs of ${fullName(piece)}`} onClick={() => show(piece.id)}>
      Specs
    </button>
  );
}
