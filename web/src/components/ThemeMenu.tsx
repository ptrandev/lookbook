import { useEffect } from 'react';
import { useStoredState } from '../hooks/useStoredState.ts';
import { capitalize } from '../lib/names.ts';
import { applyTheme, isTheme, THEME_KEY, THEMES, type Theme } from '../lib/theme.ts';
import { Icon } from './Icon.tsx';

/** The choice of light, dark, or the theme of the device. Each browser keeps its own. */
export function ThemeMenu() {
  const [theme, setTheme] = useStoredState<Theme>('localStorage', THEME_KEY, 'system', isTheme);
  useEffect(() => applyTheme(theme), [theme]);
  return (
    <label className="theme" title="Theme">
      <span className="sr">Theme</span>
      <Icon name="theme" />
      <select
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
      </select>
    </label>
  );
}
