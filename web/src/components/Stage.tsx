import { cn } from 'cn';
import type { ReactNode } from 'react';

/** The surface behind an outfit. */
export function Stage({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        'mt-1 mb-0.5 grid min-h-85 grid-cols-1 content-center justify-items-center bg-stage text-center text-stage-foreground forced-color-adjust-none',
        className,
      )}
    >
      {children}
    </div>
  );
}
