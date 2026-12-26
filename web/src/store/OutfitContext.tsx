import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { useStoredState } from '../hooks/useStoredState.ts';
import { isRecord } from '../lib/guards.ts';
import { EMPTY, openSaved, type Change, type Outfit } from '../lib/outfit.ts';
import { piecesOf } from '../lib/pieces.ts';
import type { Item, SavedOutfit } from '../lib/types.ts';
import { useCloset } from './ClosetContext.tsx';

interface Message {
  text: string;
  isBad: boolean;
}

interface OutfitValue {
  outfit: Outfit;
  /** The pieces of the outfit, without deleted ones. */
  pieces: Item[];
  name: string;
  setName: (name: string) => void;
  message: Message;
  showMessage: (text: string, isBad?: boolean) => void;
  change: (change: Change) => void;
  /** Opens a saved outfit, a daily pick, or the outfit from a photo. Small screens switch to the outfit view. */
  open: (saved: SavedOutfit, isOwn: boolean) => void;
}

const OutfitContext = createContext<OutfitValue | null>(null);

export function useOutfit(): OutfitValue {
  const value = useContext(OutfitContext);
  if (!value) throw new Error('useOutfit needs an <OutfitProvider> around it');
  return value;
}

const isText = (value: unknown) => typeof value === 'string';

function isOutfit(value: unknown): value is Outfit {
  return (
    isRecord(value) &&
    Array.isArray(value.picked) &&
    value.picked.every(isText) &&
    isRecord(value.tucked) &&
    Object.values(value.tucked).every(isText)
  );
}

const isSmallScreen = () => window.matchMedia('(max-width: 1080px)').matches;

export function OutfitProvider({ children }: { children: ReactNode }) {
  const { pieces: closet } = useCloset();
  const navigate = useNavigate();
  const [outfit, setOutfit] = useStoredState<Outfit>('sessionStorage', 'outfit', EMPTY, isOutfit);
  const [name, setName] = useState('');
  const [message, setMessage] = useState<Message>({ text: '', isBad: false });

  const showMessage = useCallback((text: string, isBad = false) => {
    setMessage({ text, isBad });
  }, []);

  const change = useCallback(
    ({ picked, tucked, message: text }: Change) => {
      setOutfit({ picked, tucked });
      showMessage(text);
    },
    [setOutfit, showMessage],
  );

  const open = useCallback(
    (saved: SavedOutfit, isOwn: boolean) => {
      change(openSaved(saved, closet, isOwn));
      setName(isOwn ? saved.name : '');
      if (isSmallScreen()) void navigate('/outfit');
    },
    [change, closet, navigate],
  );

  const value = useMemo(
    () => ({ outfit, pieces: piecesOf(outfit.picked, closet), name, setName, message, showMessage, change, open }),
    [outfit, closet, name, message, showMessage, change, open],
  );
  return <OutfitContext value={value}>{children}</OutfitContext>;
}
