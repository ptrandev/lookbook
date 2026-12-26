import { useEffect } from 'react';
import { useStoredState } from '../hooks/useStoredState.ts';
import { capitalize } from '../lib/names.ts';
import { applyTheme, isTheme, THEME_KEY, THEMES, type Theme } from '../lib/theme.ts';
import { Icon } from './Icon.tsx';
import { NativeSelect } from './ui/native-select.tsx';

/** The choice of light, dark, or the theme of the device. Each browser keeps its own. */
export function ThemeMenu() {
  const [theme, setTheme] = useStoredState<Theme>('localStorage', THEME_KEY, 'system', isTheme);
  useEffect(() => applyTheme(theme), [theme]);
  return (
    // Only the icon shows. The menu lies on top of it, invisible, and opens with a click. The negative margins line up the
    // icon with the edge of the page, and keep the first line of a small header as low as the title.
    <label
      className="relative -mr-3.5 grid size-11 shrink-0 place-items-center outline-ring has-focus-visible:outline-2 max-lg:-my-2 max-lg:ml-auto"
      title="Theme"
    >
      <span className="sr-only">Theme</span>
      <Icon name="theme" />
      <NativeSelect
        className="absolute inset-0 size-full opacity-0"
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
  );
}
