import type { ReactNode } from 'react';

export const MAIN_ID = 'content';

/** The main column. The wide version also covers the filter column. */
export function Main({ isWide = false, children }: { isWide?: boolean; children: ReactNode }) {
  return (
    <main id={MAIN_ID} tabIndex={-1} className={isWide ? 'main wide' : 'main'}>
      {children}
    </main>
  );
}

export function TitleBar({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="bar">
      <h2>{title}</h2>
      {children}
    </div>
  );
}
