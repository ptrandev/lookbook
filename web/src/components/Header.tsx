import { NavLink, useLocation, useNavigate } from 'react-router';
import { useFilters } from '../hooks/useFilters.ts';
import { logout } from '../lib/api.ts';
import { withFilter } from '../lib/filters.ts';
import { clearStored } from '../lib/storage.ts';
import { THEME_KEY } from '../lib/theme.ts';
import { useAvatar } from '../store/AvatarContext.tsx';
import { useCloset } from '../store/ClosetContext.tsx';
import { useOutfit } from '../store/OutfitContext.tsx';
import { ThemeMenu } from './ThemeMenu.tsx';

const LIST_VIEWS = ['/closet', '/wishlist'];

interface ViewLinkProps {
  to: string;
  name: string;
  count?: number;
  isUnsaved?: boolean;
  className?: string;
}

function ViewLink({ to, name, count, isUnsaved = false, className = '' }: ViewLinkProps) {
  return (
    <NavLink to={to} className={`link ${className}`}>
      <span className="t">{name}</span>
      {count !== undefined && <span className="n">{count}</span>}
      {isUnsaved && <span className="unsaved">unsaved changes</span>}
    </NavLink>
  );
}

function ViewLinks() {
  const { state, owned, wanted } = useCloset();
  const { pieces } = useOutfit();
  const { isUnsaved } = useAvatar();
  const { pathname } = useLocation();
  const { address } = useFilters();
  // Keep the search and the category when switching between the closet and the wishlist.
  const shared = new URLSearchParams([...address].filter(([key]) => key === 'search' || key === 'category'));
  const query = LIST_VIEWS.includes(pathname) && shared.size ? `?${shared.toString()}` : '';
  return (
    <nav className="views" aria-label="Lookbook views">
      <ViewLink to={`/closet${query}`} name="Closet" count={owned.length} />
      <ViewLink to={`/wishlist${query}`} name="Wishlist" count={wanted.length} />
      <ViewLink to="/looks" name="Looks" count={state.outfits.length + state.days.length} />
      <ViewLink to="/activity" name="Activity" />
      <ViewLink to="/outfit" name="Outfit" count={pieces.length} className="only-small" />
      <ViewLink to="/avatar" name="Avatar" isUnsaved={isUnsaved} />
    </nav>
  );
}

function SearchField() {
  const { pathname } = useLocation();
  const { address, filters } = useFilters();
  const navigate = useNavigate();
  const isList = LIST_VIEWS.includes(pathname);
  const search = (text: string) => {
    const query = withFilter(isList ? address : new URLSearchParams(), 'search', text).toString();
    // Replace the URL while typing, so the Back button doesn't step through each letter.
    void navigate({ pathname: isList ? pathname : '/closet', search: query }, { replace: isList });
  };
  return (
    <label className="search">
      <span className="sr">Search by brand, color, or type</span>
      <input
        className="field"
        type="search"
        placeholder="Search brand, color, or type"
        value={filters.search}
        onChange={(event) => search(event.target.value)}
      />
    </label>
  );
}

function LogOut() {
  const { showMessage } = useOutfit();
  const navigate = useNavigate();
  const leave = async () => {
    try {
      await logout();
      clearStored('sessionStorage');
      clearStored('localStorage', THEME_KEY); // the theme belongs to the browser, not to the closet
      void navigate('/login');
    } catch {
      showMessage('Couldn’t log out. Check your connection and try again.', true);
    }
  };
  return (
    <button type="button" className="link log-out" onClick={() => void leave()}>
      <span className="t">Log out</span>
    </button>
  );
}

export function Header() {
  const { state } = useCloset();
  return (
    <header className="header">
      <h1>Lookbook</h1>
      <ViewLinks />
      <SearchField />
      <ThemeMenu />
      {state.login && <LogOut />}
    </header>
  );
}
