import { cn } from 'cn';
import type { ComponentProps } from 'react';

/** A tile that holds a control. Set `data-chosen` when the control isn't a radio button. */
export const radioTile =
  'relative flex min-h-11 min-w-16 cursor-pointer flex-col items-center justify-center gap-2 bg-muted px-3.5 py-2 inset-ring-foreground outline-ring hover:inset-ring has-checked:inset-ring-2 has-focus-visible:outline-2 has-focus-visible:outline-offset-3 data-chosen:inset-ring-2 forced-colors:has-checked:outline-2 forced-colors:has-checked:outline-[Highlight] forced-colors:data-chosen:outline-2 forced-colors:data-chosen:outline-[Highlight]';

/** Radio buttons that look like tiles. shadcn/ui builds this on Radix. These are the radio buttons of the browser, which
    phones and screen readers know, and which need no code. */
export function RadioGroup({ className, ...props }: ComponentProps<'fieldset'>) {
  return <fieldset data-slot="radio-group" className={cn('min-w-0', className)} {...props} />;
}

export function RadioGroupItem({ className, children, ...props }: Omit<ComponentProps<'input'>, 'type'>) {
  return (
    <label data-slot="radio-group-item" className={cn(radioTile, className)}>
      <input type="radio" className="sr-only" {...props} />
      {children}
    </label>
  );
}
