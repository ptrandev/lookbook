import { cn } from 'cn';
import { NavLink, useLocation, useNavigate } from 'react-router';
import { useFilters } from '../hooks/useFilters.ts';
import { logout } from '../lib/api.ts';
import { withFilter } from '../lib/filters.ts';
import { clearStored } from '../lib/storage.ts';
import { THEME_KEY } from '../lib/theme.ts';
import { useAvatar } from '../store/AvatarContext.tsx';
import { useCloset } from '../store/ClosetContext.tsx';
import { useOutfit } from '../store/OutfitContext.tsx';
import { LinkText, TEXT_LINK } from './LinkText.tsx';
import { ThemeMenu } from './ThemeMenu.tsx';
import { Input } from './ui/input.tsx';

const LIST_VIEWS = ['/closet', '/wishlist'];

interface ViewLinkProps {
  to: string;
  name: string;
  count?: number;
  isUnsaved?: boolean;
  /** Large screens show this view next to the others, so they need no link to it. */
  isSmallOnly?: boolean;
}

function ViewLink({ to, name, count, isUnsaved = false, isSmallOnly = false }: ViewLinkProps) {
  return (
    <NavLink to={to} className={cn(TEXT_LINK, isSmallOnly && 'lg:hidden')}>
      <LinkText>{name}</LinkText>
      {count !== undefined && (
        // Phones have no room for the other counts, and the smallest ones for none.
        <span
          className={cn('text-muted-foreground tabular-nums', isSmallOnly ? 'max-[381px]:hidden' : 'max-sm:hidden')}
        >
          {count}
        </span>
      )}
      {isUnsaved && (
        // A dot on phones. Screen readers still read the text.
        <span className="text-muted-foreground max-sm:size-1.75 max-sm:rounded-full max-sm:bg-foreground max-sm:text-[0px]">
          unsaved changes
        </span>
      )}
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
    <nav
      className="flex gap-5.5 max-sm:order-2 max-sm:w-full max-sm:justify-between max-sm:gap-2"
      aria-label="Lookbook views"
    >
      <ViewLink to={`/closet${query}`} name="Closet" count={owned.length} />
      <ViewLink to={`/wishlist${query}`} name="Wishlist" count={wanted.length} />
      <ViewLink to="/looks" name="Looks" count={state.outfits.length + state.days.length} />
      <ViewLink to="/activity" name="Activity" />
      <ViewLink to="/outfit" name="Outfit" count={pieces.length} isSmallOnly />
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
    <label
      className={cn(
        'max-lg:order-3 max-lg:mb-2.5 max-lg:w-full lg:ml-auto lg:w-[min(280px,30vw)]',
        // The preview of the avatar needs the space on small screens.
        pathname === '/avatar' && 'max-lg:hidden',
      )}
    >
      <span className="sr-only">Search by brand, color, or type</span>
      <Input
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
    <button type="button" className={TEXT_LINK} onClick={() => void leave()}>
      <LinkText>Log out</LinkText>
    </button>
  );
}

export function Header() {
  const { state } = useCloset();
  return (
    <header className="sticky top-0 z-5 flex items-center gap-x-5 border-b bg-background px-4.5 max-lg:flex-wrap max-lg:pt-2 lg:h-16 lg:gap-x-7 lg:px-7">
      <h1>Lookbook</h1>
      <ViewLinks />
      <SearchField />
      <ThemeMenu />
      {state.login && <LogOut />}
    </header>
  );
}
