import type { ReactNode } from 'react';

/** The page without a closet: the login, and the time before the closet loads. */
export function PlainPage({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto max-w-90 px-6 pt-[min(22vh,180px)] pb-15">
      <h1 className="mb-8.5">Lookbook</h1>
      {children}
    </main>
  );
}
