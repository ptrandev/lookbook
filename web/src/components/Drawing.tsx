import { useMemo } from 'react';

interface Props {
  /** SVG from the drawing engine. The engine escapes the closet data, and the CSP blocks scripts. */
  svg: string;
  /** Hides the drawing from screen readers when nearby text describes it. */
  isDecoration?: boolean;
}

export function Drawing({ svg, isDecoration = true }: Props) {
  const html = useMemo(() => ({ __html: svg }), [svg]);
  return <span className="art" aria-hidden={isDecoration} dangerouslySetInnerHTML={html} />;
}
