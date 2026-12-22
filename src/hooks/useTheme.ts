import { useCallback, useEffect, useSyncExternalStore } from 'react';

export type ThemeChoice = 'system' | 'light' | 'dark';

/** A mesma chave é lida pelo script do index.html, antes de o React carregar (evita piscar a tela). */
const KEY = 'lifeflow:theme';
const DARK = '(prefers-color-scheme: dark)';
const listeners = new Set<() => void>();

function read(): ThemeChoice {
  const v = localStorage.getItem(KEY);
  return v === 'light' || v === 'dark' ? v : 'system';
}

function apply(choice: ThemeChoice) {
  const theme = choice === 'system' ? (window.matchMedia(DARK).matches ? 'dark' : 'light') : choice;
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#171A26' : '#FFFFFF');
}

const subscribe = (onChange: () => void) => {
  listeners.add(onChange);
  return () => { listeners.delete(onChange); };
};

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, read, () => 'system' as ThemeChoice);
  useEffect(() => {
    apply(theme);
    const media = window.matchMedia(DARK);
    const follow = () => apply(read());
    media.addEventListener('change', follow);
    return () => media.removeEventListener('change', follow);
  }, [theme]);
  const setTheme = useCallback((next: ThemeChoice) => {
    localStorage.setItem(KEY, next);
    listeners.forEach((l) => l());
  }, []);
  return { theme, setTheme };
}
