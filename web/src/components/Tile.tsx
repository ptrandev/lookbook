import type { ComponentProps, ReactNode } from 'react';

/** The picture of a tile grows a little under the pointer. */
export const TILE_PICTURE =
  'ease-out group-enabled:group-hover:scale-[1.035] motion-safe:transition-transform motion-safe:duration-220';

interface Props extends Omit<ComponentProps<'button'>, 'name' | 'className'> {
  picture: ReactNode;
  name: string;
}

/** A piece or a saved outfit in a grid: a picture, a name, and lines of text below it. */
export function Tile({ picture, name, children, ...props }: Props) {
  return (
    <button type="button" className="group flex w-full flex-col text-left wrap-anywhere" {...props}>
      <span className="relative mb-2.5 aspect-4/5 bg-stage inset-ring-foreground forced-color-adjust-none group-aria-pressed:inset-ring-2">
        {picture}
      </span>
      <span className="font-bold underline-offset-4 group-enabled:group-hover:underline">{name}</span>
      {children}
    </button>
  );
}
