import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { applyStoredTheme, THEME_KEY, type Theme } from '../lib/theme.ts';
import { renderApp } from '../test-utils.tsx';

const root = document.documentElement;
const button = () => screen.findByRole('button', { name: /^Settings/ });
const menu = async () => {
  if ((await button()).getAttribute('aria-expanded') === 'false') await userEvent.click(await button());
  return screen.findByRole('combobox', { name: 'Theme' });
};
const choose = async (name: string) => userEvent.selectOptions(await menu(), name);
/** The conditions for the light and the dark browser color. */
const browserColors = () => [...document.querySelectorAll('meta')].map(({ media }) => media);
const SYSTEM = ['(prefers-color-scheme: light)', '(prefers-color-scheme: dark)'];

/** What a browser does when a person blocks the data of a site. */
function blockStorage() {
  for (const storage of ['localStorage', 'sessionStorage'] as const) {
    vi.spyOn(window, storage, 'get').mockImplementation(() => {
      throw new DOMException('Access is denied for this document.', 'SecurityError');
    });
  }
}

beforeEach(() => {
  delete root.dataset.theme;
  document.head.innerHTML =
    '<meta name="theme-color" data-theme="light"><meta name="theme-color" data-theme="dark" media="not all">';
});

describe('SettingsMenu', () => {
  const isOpen = async () => (await button()).getAttribute('aria-expanded') === 'true';
  it('opens a view and closes', async () => {
    renderApp('/closet');
    await userEvent.click(await button());
    await userEvent.click(screen.getByRole('link', { name: 'Activity' }));
    expect(screen.getByTestId('url')).toHaveTextContent('/activity');
    expect(screen.getByRole('main')).toHaveFocus();
    expect(await isOpen()).toBe(false);
    await userEvent.click(await button());
    expect(screen.getByRole('link', { name: 'Activity' })).toHaveAttribute('aria-current', 'page');
  });
  it('closes with Escape and returns the focus', async () => {
    renderApp('/closet');
    await userEvent.click(await button());
    await userEvent.tab();
    await userEvent.keyboard('{Escape}');
    expect(await isOpen()).toBe(false);
    expect(await button()).toHaveFocus();
  });
  it('closes when the focus or the pointer leaves it', async () => {
    renderApp('/closet');
    await userEvent.click(await button());
    await userEvent.click(screen.getByRole('searchbox'));
    expect(await isOpen()).toBe(false);
    await userEvent.click(await button());
    await userEvent.click(document.body);
    expect(await isOpen()).toBe(false);
  });
  it('marks unsaved changes to the avatar', async () => {
    localStorage.setItem('avatar-draft', '{"height_in":70}');
    renderApp('/closet');
    await userEvent.click(await screen.findByRole('button', { name: 'Settings, unsaved changes' }));
    expect(screen.getByRole('link', { name: /^Avatar\s*unsaved changes/ })).toBeInTheDocument();
  });
});

describe('theme', () => {
  it('follows the device until the person chooses', async () => {
    renderApp('/closet');
    expect(await menu()).toHaveDisplayValue('System');
    await waitFor(() => expect(root).toHaveAttribute('data-theme', 'system'));
    expect(browserColors()).toEqual(SYSTEM);
  });
  it('applies and keeps a choice', async () => {
    const { unmount } = renderApp('/closet');
    await choose('Dark');
    expect(root).toHaveAttribute('data-theme', 'dark');
    expect(browserColors()).toEqual(['not all', 'all']);
    unmount();
    renderApp('/looks');
    expect(await menu()).toHaveDisplayValue('Dark');
  });
  it('returns to the device', async () => {
    localStorage.setItem(THEME_KEY, '"light"');
    renderApp('/closet');
    await choose('System');
    expect(root).toHaveAttribute('data-theme', 'system');
    expect(browserColors()).toEqual(SYSTEM);
  });
  it('keeps the choice after a logout', async () => {
    renderApp('/closet', { login: true });
    await choose('Dark');
    await userEvent.click(screen.getByRole('button', { name: 'Log out' }));
    expect(await screen.findByLabelText('Password')).toBeVisible();
    expect(localStorage.getItem(THEME_KEY)).toBe('"dark"');
  });
  it('works while the browser blocks its storage', async () => {
    blockStorage();
    renderApp('/closet', { login: true });
    await choose('Dark');
    expect(root).toHaveAttribute('data-theme', 'dark');
    await userEvent.click(screen.getByRole('button', { name: 'Log out' }));
    expect(await screen.findByLabelText('Password')).toBeVisible();
  });
});

describe('applyStoredTheme', () => {
  it.each<Theme>(['light', 'dark', 'system'])('applies %s before the first paint', (theme) => {
    localStorage.setItem(THEME_KEY, JSON.stringify(theme));
    applyStoredTheme();
    expect(root).toHaveAttribute('data-theme', theme);
  });
  it.each(['"sepia"', 'not json'])('ignores %s', (stored) => {
    localStorage.setItem(THEME_KEY, stored);
    applyStoredTheme();
    expect(root).not.toHaveAttribute('data-theme');
  });
  it('leaves the page to the device while the storage is blocked', () => {
    blockStorage();
    applyStoredTheme();
    expect(root).not.toHaveAttribute('data-theme');
  });
});
