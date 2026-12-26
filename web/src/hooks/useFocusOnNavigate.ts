import { useEffect, useRef } from 'react';
import { NavigationType, useLocation, useNavigationType } from 'react-router';
import { MAIN_ID } from '../components/Main.tsx';
import { OUTFIT_TITLE_ID } from '../components/OutfitPanel.tsx';

/** Scrolls a new view to the top and moves the focus to it, unless the user is typing in the search. */
export function useFocusOnNavigate() {
  const { pathname } = useLocation();
  const how = useNavigationType();
  const shown = useRef(pathname);
  useEffect(() => {
    if (shown.current === pathname) return;
    shown.current = pathname;
    if (how !== NavigationType.Pop) window.scrollTo(0, 0);
    if (document.activeElement instanceof HTMLInputElement) return;
    const start = pathname === '/outfit' ? OUTFIT_TITLE_ID : MAIN_ID;
    document.getElementById(start)?.focus({ preventScroll: true });
  }, [pathname, how]);
}
