import { useEffect, useRef, type MouseEvent } from 'react';
import { capitalize, PHOTO_NAMES } from '../lib/names.ts';
import { togglePiece } from '../lib/outfit.ts';
import { brandLine, fullName, heading, sentence, ownershipNote } from '../lib/pieces.ts';
import type { Item } from '../lib/types.ts';
import { useCloset } from '../store/ClosetContext.tsx';
import { useOutfit } from '../store/OutfitContext.tsx';
import { PieceDrawing } from './PiecePicture.tsx';

function Pictures({ piece }: { piece: Item }) {
  const similar = PHOTO_NAMES[piece.kind ?? ''];
  return (
    <div className={piece.cutout ? 'spec-pictures' : 'spec-pictures one'}>
      {piece.cutout && (
        <figure>
          <img src={piece.cutout} alt={fullName(piece)} />
          <figcaption>{similar ? `${similar} shown` : 'Photo'}</figcaption>
        </figure>
      )}
      <figure>
        <PieceDrawing part={piece.part} />
        <figcaption>{piece.cutout ? 'Drawing' : 'Drawing only'}</figcaption>
      </figure>
    </div>
  );
}

function Actions({ piece, close }: { piece: Item; close: () => void }) {
  const { pieces: closet } = useCloset();
  const { outfit, change } = useOutfit();
  const isWorn = outfit.picked.includes(piece.id);
  const toggle = () => {
    change(togglePiece(outfit, piece, closet));
    close();
  };
  return (
    <div className="acts">
      {piece.always_worn && <p className="soft">Always worn</p>}
      {!piece.always_worn && (isWorn || !piece.retired) && (
        <button type="button" className="solid" onClick={toggle}>
          {isWorn ? 'Remove from outfit' : 'Add to outfit'}
        </button>
      )}
      {piece.shop && (
        <a href={piece.shop} target="_blank" rel="noreferrer noopener">
          Open shop page
        </a>
      )}
    </div>
  );
}

function Facts({ piece }: { piece: Item }) {
  return piece.specs.map(([title, rows]) => (
    <section key={title}>
      <h3>{title}</h3>
      <dl>
        {rows.map(([name, text]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{name === 'Source' ? text : capitalize(text)}</dd>
          </div>
        ))}
      </dl>
    </section>
  ));
}

export function SpecsDialog({ piece, onClose }: { piece: Item; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  // close() returns the focus to the button that opened the dialog and fires onClose.
  const close = () => dialog.current?.close();

  // A click on the backdrop has the dialog as its target. Escape closes it from the keyboard.
  const closeOutside = (event: MouseEvent) => {
    if (event.target === dialog.current) close();
  };
  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/click-events-have-key-events
    <dialog ref={dialog} className="specs" aria-labelledby="specs-title" onClose={onClose} onClick={closeOutside}>
      <div className="spec">
        <Pictures piece={piece} />
        <div className="spec-text">
          <div className="spec-top">
            <div>
              <p className="brand">{brandLine(piece, 'Wishlist')}</p>
              <h2 id="specs-title">{heading(piece)}</h2>
              <p className="soft">{sentence(piece.name && piece.item, piece.color, ownershipNote(piece))}</p>
            </div>
            <button type="button" className="quiet" onClick={close}>
              Close
            </button>
          </div>
          <Actions piece={piece} close={close} />
          <Facts piece={piece} />
        </div>
      </div>
    </dialog>
  );
}
