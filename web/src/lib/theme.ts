import { readStored } from './storage.ts';

export const THEMES = ['system', 'light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];

export const THEME_KEY = 'theme';

export const isTheme = (value: unknown): value is Theme => THEMES.some((theme) => theme === value);

/** Set the theme of the page. The styles follow the device for `system`, so a change of the device needs no code. */
export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  // index.html has a browser color for each theme.
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    const own = meta.dataset.theme;
    if (theme === 'system') meta.media = `(prefers-color-scheme: ${own ?? 'light'})`;
    else meta.media = own === theme ? 'all' : 'not all';
  }
}

export function applyStoredTheme() {
  const theme = readStored('localStorage', THEME_KEY);
  if (isTheme(theme)) applyTheme(theme);
}
