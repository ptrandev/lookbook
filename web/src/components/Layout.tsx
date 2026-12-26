import { useMemo } from 'react';
import { Outlet, useLocation } from 'react-router';
import { useFocusOnNavigate } from '../hooks/useFocusOnNavigate.ts';
import { sharedDefinitions } from '../lib/drawing.ts';
import { Header } from './Header.tsx';
import { MAIN_ID } from './Main.tsx';
import { Notice } from './Notice.tsx';
import { OutfitPanel } from './OutfitPanel.tsx';

/** Gradients that all drawings on the page refer to. */
function SharedDefinitions() {
  const html = useMemo(() => ({ __html: sharedDefinitions() }), []);
  return <div className="absolute size-0 overflow-hidden" aria-hidden="true" dangerouslySetInnerHTML={html} />;
}

export function Layout() {
  const { pathname } = useLocation();
  useFocusOnNavigate();
  const view = pathname.slice(1);
  return (
    <>
      <SharedDefinitions />
      <a
        className="absolute -left-[999px] underline focus:top-3.5 focus:left-4 focus:z-9 focus:bg-background focus:px-3 focus:py-2"
        href={`#${MAIN_ID}`}
      >
        Skip to content
      </a>
      <Header />
      <div
        className="group/page items-start gap-x-7 px-4.5 lg:grid lg:grid-cols-[168px_minmax(0,1fr)_minmax(360px,38vw)] lg:px-7"
        data-view={view}
      >
        <Outlet />
        {/* The Avatar view has its own preview here. */}
        {view !== 'avatar' && <OutfitPanel />}
      </div>
      <Notice />
    </>
  );
}
