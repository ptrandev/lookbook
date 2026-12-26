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
  return <div className="defs" aria-hidden="true" dangerouslySetInnerHTML={html} />;
}

export function Layout() {
  const { pathname } = useLocation();
  useFocusOnNavigate();
  const view = pathname.slice(1);
  return (
    <>
      <SharedDefinitions />
      <a className="skip" href={`#${MAIN_ID}`}>
        Skip to content
      </a>
      <Header />
      <div className="page" data-view={view}>
        <Outlet />
        {/* The Avatar view has its own preview here. */}
        {view !== 'avatar' && <OutfitPanel />}
      </div>
      <Notice />
    </>
  );
}
