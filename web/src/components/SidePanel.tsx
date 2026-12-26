import { cn } from 'cn';
import type { ComponentProps } from 'react';

/** The column on the right of large screens. */
export function SidePanel({ className, ...props }: ComponentProps<'section'>) {
  return (
    <section
      className={cn(
        'overflow-auto pt-5.5 pb-15 lg:sticky lg:top-16 lg:max-h-[calc(100vh-64px)] lg:border-l lg:pr-1 lg:pb-10 lg:pl-7',
        className,
      )}
      {...props}
    />
  );
}
