/** A link in the header or the filters. Its text is a `LinkText`. */
export const TEXT_LINK = 'group inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap';

/** The text of a link, with a line under it while the link shows the current page or filter. */
export function LinkText({ children }: { children: string }) {
  return (
    <span className="decoration-1 underline-offset-6 group-hover:underline group-aria-[current]:font-bold group-aria-[current]:underline group-aria-[current]:decoration-2">
      {children}
    </span>
  );
}
