import { openCollar, styleName, stylesFor, wearStyle } from '../lib/outfit.ts';
import { label } from '../lib/pieces.ts';
import { canOpenCollar, hasOpenCollar, hemOf, settle } from '../lib/settle.ts';
import type { Item } from '../lib/types.ts';
import { useCloset } from '../store/ClosetContext.tsx';
import { useOutfit } from '../store/OutfitContext.tsx';
import { NativeSelect } from './ui/native-select.tsx';

const MENU = 'mr-1.5 max-w-31 border-border hover:border-foreground';

/** Selects for the hem and collar style of a top. */
export function StyleMenus({ piece }: { piece: Item }) {
  const { pieces: closet, state } = useCloset();
  const { outfit, pieces, change } = useOutfit();
  const style = settle(pieces, outfit.tucked)[piece.id] ?? 'out';
  const styles = stylesFor(piece, pieces);
  const nameOf = (value: string) => styleName(piece, value, state.styles);
  return (
    <>
      {styles.length > 1 && (
        <NativeSelect
          className={MENU}
          aria-label={`How to wear ${label(piece)}`}
          value={hemOf(style)}
          onChange={({ target }) => change(wearStyle(outfit, piece, target.value, nameOf(target.value), closet))}
        >
          {styles.map((value) => (
            <option key={value} value={value}>
              {nameOf(value)}
            </option>
          ))}
        </NativeSelect>
      )}
      {canOpenCollar(piece, style) && (
        <NativeSelect
          className={MENU}
          aria-label={`Collar style for ${label(piece)}`}
          value={hasOpenCollar(style) ? 'open' : 'buttoned'}
          onChange={({ target }) => change(openCollar(outfit, piece, target.value === 'open', closet))}
        >
          <option value="buttoned">Collar buttoned</option>
          <option value="open">Collar open</option>
        </NativeSelect>
      )}
    </>
  );
}
