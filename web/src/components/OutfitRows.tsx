import { Link } from 'react-router';
import { count } from '../lib/names.ts';
import { isTop, withAlwaysWorn } from '../lib/pieces.ts';
import { accessoryRows, bottomRows, topRows, type Row } from '../lib/slots.ts';
import { useCloset } from '../store/ClosetContext.tsx';
import { useOutfit } from '../store/OutfitContext.tsx';
import { Icon } from './Icon.tsx';
import { PieceRow } from './PieceRow.tsx';

function OfferRow({ category, text }: { category: string; text: string }) {
  return (
    <li className="offer">
      <Link to={`/closet?category=${category}`}>
        <Icon name="add" />
        {text}
      </Link>
    </li>
  );
}

interface GroupProps {
  title: string;
  rows: Row[];
  onRemove: () => void;
  note?: string;
}

function RowGroup({ title, rows, onRemove, note }: GroupProps) {
  if (rows.length === 0) return null;
  return (
    <>
      <div className="group-title">
        <h2>{title}</h2>
        {note && <p className="soft">{note}</p>}
      </div>
      <ul className="rows" aria-label={title}>
        {rows.map((row) =>
          row.kind === 'piece' ? (
            <PieceRow key={row.piece.id} piece={row.piece} onRemove={onRemove} />
          ) : (
            <OfferRow key={row.category} category={row.category} text={row.text} />
          ),
        )}
      </ul>
    </>
  );
}

/** `onRemove` moves focus when the remove button disappears. */
export function OutfitRows({ onRemove }: { onRemove: () => void }) {
  const { pieces: closet, categories } = useCloset();
  const { pieces } = useOutfit();
  const worn = withAlwaysWorn(pieces, closet);
  const layers = pieces.filter(isTop).length;
  const note = layers ? count(layers, 'layer') : '';
  return (
    <>
      <RowGroup title="Tops" rows={topRows(worn, categories)} onRemove={onRemove} note={note} />
      <RowGroup title="Bottoms" rows={bottomRows(worn, categories)} onRemove={onRemove} />
      <RowGroup title="Accessories" rows={accessoryRows(worn, categories)} onRemove={onRemove} />
    </>
  );
}
