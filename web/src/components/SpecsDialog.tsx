import { cn } from 'cn';
import { useRef, type ReactNode } from 'react';
import { capitalize, PHOTO_NAMES } from '../lib/names.ts';
import { togglePiece } from '../lib/outfit.ts';
import { brandLine, fullName, heading, sentence, ownershipNote } from '../lib/pieces.ts';
import type { Item } from '../lib/types.ts';
import { useCloset } from '../store/ClosetContext.tsx';
import { useOutfit } from '../store/OutfitContext.tsx';
import { PieceDrawing, PiecePhoto } from './PiecePicture.tsx';
import { Button, buttonVariants } from './ui/button.tsx';
import { Dialog } from './ui/dialog.tsx';

const PICTURE = 'min-h-0 w-full flex-1 object-contain';

function Figure({ caption, children }: { caption: string; children: ReactNode }) {
  return (
    <figure className="flex min-h-0 min-w-0 flex-col gap-2.5 border-stage-border p-6 not-first:border-t max-sm:px-3.5 max-sm:pt-12 max-sm:pb-3 max-sm:not-first:border-t-0 max-sm:not-first:border-l">
      {children}
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

/** The photo above the drawing. Phones show them side by side. */
function Pictures({ piece }: { piece: Item }) {
  const similar = PHOTO_NAMES[piece.kind ?? ''];
  return (
    <div
      className={cn(
        'top-0 grid bg-stage px-7 pt-5 pb-9 text-stage-foreground forced-color-adjust-none max-sm:relative max-sm:h-[42dvh] max-sm:px-4.5 max-sm:pt-4 max-sm:pb-10 sm:sticky sm:h-[calc(100dvh-32px)]',
        piece.cutout && 'max-sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] sm:grid-rows-[minmax(0,3fr)_minmax(0,2fr)]',
      )}
    >
      {piece.cutout && (
        <Figure caption={similar ? `${similar} shown` : 'Photo'}>
          <PiecePhoto
            className={PICTURE}
            src={piece.cutout}
            alt={fullName(piece)}
            sizes="(min-width: 940px) 370px, (min-width: 640px) 40vw, 48vw"
            isLazy={false}
          />
        </Figure>
      )}
      <Figure caption={piece.cutout ? 'Drawing' : 'Drawing only'}>
        <PieceDrawing part={piece.part} className={PICTURE} />
      </Figure>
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
    <div className="mt-3.5 flex flex-wrap items-center gap-x-5.5">
      {piece.always_worn && <p className="text-muted-foreground">Always worn</p>}
      {!piece.always_worn && (isWorn || !piece.retired) && (
        <Button type="button" onClick={toggle}>
          {isWorn ? 'Remove from outfit' : 'Add to outfit'}
        </Button>
      )}
      {piece.shop && (
        <a
          className={buttonVariants({ variant: 'link', size: 'text' })}
          href={piece.shop}
          target="_blank"
          rel="noreferrer noopener"
        >
          Open shop page
        </a>
      )}
    </div>
  );
}

function Facts({ piece }: { piece: Item }) {
  return piece.specs.map(([title, rows]) => (
    <section key={title}>
      <h3 className="mt-6.5 mb-1.5">{title}</h3>
      <dl className="border-t">
        {rows.map(([name, text]) => (
          <div
            key={name}
            className="grid grid-cols-[112px_minmax(0,1fr)] gap-4 border-b py-1.75 sm:grid-cols-[132px_minmax(0,1fr)]"
          >
            <dt className="text-muted-foreground">{name}</dt>
            <dd className="wrap-anywhere">{name === 'Source' ? text : capitalize(text)}</dd>
          </div>
        ))}
      </dl>
    </section>
  ));
}

export function SpecsDialog({ piece, onClose }: { piece: Item; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();
  return (
    <Dialog ref={dialog} aria-labelledby="specs-title" onClose={onClose}>
      <div className="items-start sm:grid sm:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <Pictures piece={piece} />
        <div className="px-4.5 pt-4 pb-10 sm:px-7 sm:pt-5 sm:pb-9">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="font-bold">{brandLine(piece, 'Wishlist')}</p>
              <h2 id="specs-title" className="text-xl leading-tight tracking-tight text-balance">
                {heading(piece)}
              </h2>
              <p className="text-muted-foreground">
                {sentence(piece.name && piece.item, piece.color, ownershipNote(piece))}
              </p>
            </div>
            <Button
              type="button"
              variant="link"
              size="text"
              className="max-sm:fixed max-sm:top-0 max-sm:right-0 max-sm:z-2 max-sm:bg-popover max-sm:px-4.5 sm:-mt-2.5"
              onClick={close}
            >
              Close
            </Button>
          </div>
          <Actions piece={piece} close={close} />
          <Facts piece={piece} />
        </div>
      </div>
    </Dialog>
  );
}
