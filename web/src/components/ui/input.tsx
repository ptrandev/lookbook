import { cn } from 'cn';
import type { ComponentProps } from 'react';

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      data-slot="input"
      className={cn(
        'h-11 w-full border-b border-input px-0.5 placeholder:text-muted-foreground focus:border-b-2 focus:outline-none',
        className,
      )}
      {...props}
    />
  );
}
