import { cn } from 'cn';
import type { ReactNode } from 'react';

export const MAIN_ID = 'content';

/** The main column. The wide version also covers the filter column. */
export function Main({ isWide = false, children }: { isWide?: boolean; children: ReactNode }) {
  return (
    <main
      id={MAIN_ID}
      tabIndex={-1}
      className={cn(
        'col-start-2 min-h-[80vh] pt-5.5 pb-20 outline-none group-data-[view=avatar]/page:row-start-1 group-data-[view=avatar]/page:pb-0 max-lg:group-data-[view=outfit]/page:hidden',
        isWide && 'col-span-2 col-start-1',
      )}
    >
      {children}
    </main>
  );
}

export function TitleBar({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-4.5 flex items-baseline justify-between gap-4">
      <h2>{title}</h2>
      {children}
    </div>
  );
}
