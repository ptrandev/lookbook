import { cn } from 'cn';
import type { ComponentProps } from 'react';

/** The select of the browser, with its own arrow and menu. */
export function NativeSelect({ className, ...props }: ComponentProps<'select'>) {
  return <select data-slot="native-select" className={cn('h-11 border-b border-input px-0.5', className)} {...props} />;
}
