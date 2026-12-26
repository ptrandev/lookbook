import { fullName } from '../lib/pieces.ts';
import type { Item } from '../lib/types.ts';
import { useSpecs } from '../store/SpecsContext.tsx';
import { Button } from './ui/button.tsx';

export function SpecsButton({ piece, className }: { piece: Item; className?: string }) {
  const show = useSpecs();
  return (
    <Button
      type="button"
      variant="link"
      size="text"
      className={className}
      aria-label={`Specs of ${fullName(piece)}`}
      onClick={() => show(piece.id)}
    >
      Specs
    </Button>
  );
}
