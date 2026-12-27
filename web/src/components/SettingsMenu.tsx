import { cn } from 'cn';
import { useEffect, useId, useRef, useState } from 'react';
import { NavLink } from 'react-router';
import { useStoredState } from '../hooks/useStoredState.ts';
import { capitalize } from '../lib/names.ts';
import { applyTheme, isTheme, THEME_KEY, THEMES, type Theme } from '../lib/theme.ts';
import { useAvatar } from '../store/AvatarContext.tsx';
import { Icon } from './Icon.tsx';
import { LinkText, TEXT_LINK } from './LinkText.tsx';
import { NativeSelect } from './ui/native-select.tsx';

/** The choice of light, dark, or the theme of the device. Each browser keeps its own. */
function useTheme() {
  const [theme, setTheme] = useStoredState<Theme>('localStorage', THEME_KEY, 'system', isTheme);
  useEffect(() => applyTheme(theme), [theme]);
  return [theme, setTheme] as const;
}

/** Closes an open panel with the Escape key, or when the pointer or the focus goes elsewhere. */
function useDismiss(isOpen: boolean, setIsOpen: (isOpen: boolean) => void) {
  const area = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!isOpen) return undefined;
    const leave = ({ target }: Event) => {
      if (target instanceof Node && !area.current?.contains(target)) setIsOpen(false);
    };
    const press = ({ key }: KeyboardEvent) => {
      if (key !== 'Escape') return;
      setIsOpen(false);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', leave);
    document.addEventListener('focusin', leave);
    document.addEventListener('keydown', press);
    return () => {
      document.removeEventListener('pointerdown', leave);
      document.removeEventListener('focusin', leave);
      document.removeEventListener('keydown', press);
    };
  }, [isOpen, setIsOpen]);
  return { area, button };
}

const ROW = 'flex min-h-11 items-center justify-between gap-4 px-4';

/** A button that opens the views and choices that people need less often: the avatar, the activity, and the theme. */
export function SettingsMenu() {
  const [isOpen, setIsOpen] = useState(false);
  const [theme, setTheme] = useTheme();
  const { isUnsaved } = useAvatar();
  const { area, button } = useDismiss(isOpen, setIsOpen);
  const panel = useId();
  const close = () => setIsOpen(false);
  return (
    // The negative margins line up the icon with the edge of the page, and keep the first line of a small header as low
    // as the title.
    <div ref={area} className="relative -mr-3.5 shrink-0 max-lg:-my-2 max-lg:ml-auto">
      <button
        ref={button}
        type="button"
        className="relative grid size-11 place-items-center"
        title="Settings"
        aria-expanded={isOpen}
        aria-controls={panel}
        onClick={() => setIsOpen(!isOpen)}
      >
        <span className="sr-only">Settings{isUnsaved && ', unsaved changes'}</span>
        <Icon name="settings" />
        {isUnsaved && <span className="absolute top-2 right-2 size-1.75 rounded-full bg-foreground" />}
      </button>
      <div
        id={panel}
        className={cn(
          'absolute top-full right-3.5 z-9 w-60 border border-input bg-popover py-1.5 lg:mt-2.5',
          !isOpen && 'hidden',
        )}
      >
        <nav aria-label="Settings">
          <NavLink to="/avatar" className={cn(TEXT_LINK, ROW)} onClick={close}>
            <LinkText>Avatar</LinkText>
            {isUnsaved && <span className="text-muted-foreground">unsaved changes</span>}
          </NavLink>
          <NavLink to="/activity" className={cn(TEXT_LINK, ROW)} onClick={close}>
            <LinkText>Activity</LinkText>
          </NavLink>
        </nav>
        <label className={cn(ROW, 'mt-1.5 border-t pt-1.5')}>
          Theme
          <NativeSelect
            value={theme}
            onChange={({ target }) => {
              if (isTheme(target.value)) setTheme(target.value);
            }}
          >
            {THEMES.map((name) => (
              <option key={name} value={name}>
                {capitalize(name)}
              </option>
            ))}
          </NativeSelect>
        </label>
      </div>
    </div>
  );
}
