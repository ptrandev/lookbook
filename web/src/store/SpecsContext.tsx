import { createContext, useContext, useState, type ReactNode } from 'react';
import { SpecsDialog } from '../components/SpecsDialog.tsx';
import { useCloset } from './ClosetContext.tsx';

const SpecsContext = createContext<((id: string) => void) | null>(null);

/** Returns a function that opens the details of a piece. */
export function useSpecs(): (id: string) => void {
  const show = useContext(SpecsContext);
  if (!show) throw new Error('useSpecs needs a <SpecsProvider> around it');
  return show;
}

export function SpecsProvider({ children }: { children: ReactNode }) {
  const { pieces } = useCloset();
  const [id, setId] = useState<string>();
  const piece = id === undefined ? undefined : pieces.get(id);
  return (
    <SpecsContext value={setId}>
      {children}
      {piece && (
        <SpecsDialog
          piece={piece}
          onClose={() => {
            setId(undefined);
          }}
        />
      )}
    </SpecsContext>
  );
}
