import { cn } from 'cn';
import type { ComponentProps } from 'react';

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn('block field-sizing-content w-full bg-muted px-4 py-3.5', className)}
      {...props}
    />
  );
}
