import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from 'cn';
import type { ComponentProps } from 'react';

/** The look of a button. A link can use it too. */
export const buttonVariants = cva('inline-flex items-center text-left', {
  variants: {
    variant: {
      default:
        'shrink-0 justify-center border border-primary bg-primary text-primary-foreground hover:bg-background hover:text-foreground disabled:border-disabled disabled:bg-disabled disabled:text-primary-foreground',
      link: 'underline decoration-1 underline-offset-5 hover:decoration-2 disabled:text-disabled disabled:no-underline',
      ghost: 'justify-center enabled:hover:bg-muted disabled:opacity-30',
    },
    size: {
      default: 'min-h-11 px-5',
      text: 'min-h-11',
      icon: 'h-11 w-10',
    },
  },
});

type Props = ComponentProps<'button'> & VariantProps<typeof buttonVariants>;

export function Button({ className, variant = 'default', size = 'default', ...props }: Props) {
  return <button data-slot="button" className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
