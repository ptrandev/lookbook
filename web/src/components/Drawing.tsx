import { cn } from 'cn';
import { useMemo } from 'react';

interface Props {
  /** SVG from the drawing engine. The engine escapes the closet data, and the CSP blocks scripts. */
  svg: string;
  /** Hides the drawing from screen readers when nearby text describes it. */
  isDecoration?: boolean;
  className?: string;
}

/** A drawing that fills its box. */
export function Drawing({ svg, isDecoration = true, className }: Props) {
  const html = useMemo(() => ({ __html: svg }), [svg]);
  return (
    <span
      className={cn('flex justify-center *:h-full *:min-w-0 *:flex-1', className)}
      aria-hidden={isDecoration}
      dangerouslySetInnerHTML={html}
    />
  );
}
