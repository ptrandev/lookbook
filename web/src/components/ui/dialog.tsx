import { cn } from 'cn';
import { useEffect, type ComponentProps, type MouseEvent, type RefObject } from 'react';

interface Props extends ComponentProps<'dialog'> {
  /** For `close()`, which returns the focus to the button that opened the dialog and fires `onClose`. */
  ref: RefObject<HTMLDialogElement | null>;
}

/** A modal dialog that is open while it's on the page. shadcn/ui builds this on Radix, which adds a <style> element that
    the security policy blocks. This is the dialog of the browser, which keeps the focus inside and closes with Escape. */
export function Dialog({ ref, className, ...props }: Props) {
  useEffect(() => {
    ref.current?.showModal();
  }, [ref]);
  // A click on the backdrop has the dialog as its target. Escape closes it from the keyboard.
  const closeOutside = (event: MouseEvent) => {
    if (event.target === ref.current) ref.current.close();
  };
  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/click-events-have-key-events
    <dialog
      ref={ref}
      data-slot="dialog"
      className={cn(
        'm-auto max-h-[calc(100dvh-32px)] w-[min(1040px,calc(100vw-32px))] overflow-auto bg-popover text-foreground backdrop:bg-overlay max-sm:m-0 max-sm:h-dvh max-sm:max-h-none max-sm:w-screen max-sm:max-w-none',
        className,
      )}
      onClick={closeOutside}
      {...props}
    />
  );
}
