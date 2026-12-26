import { cn } from 'cn';
import type { ComponentProps } from 'react';

export function Label({ className, ...props }: ComponentProps<'label'>) {
  // The control is in the children or has the ID in `htmlFor`.
  // eslint-disable-next-line jsx-a11y/label-has-associated-control
  return <label data-slot="label" className={cn('block font-bold', className)} {...props} />;
}
