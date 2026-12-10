import { createContext, useCallback, useContext, useEffect, useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';
export type ThemeScope = 'app' | 'kitchen';

const listeners = new Set<() => void>();
const keyOf = (scope: ThemeScope) => `coffee.theme.${scope}`;
const defaultOf = (scope: ThemeScope): Theme => (scope === 'kitchen' ? 'dark' : 'light');

function readTheme(scope: ThemeScope): Theme {
  try {
    const value = window.localStorage.getItem(keyOf(scope));
    return value === 'dark' || value === 'light' ? value : defaultOf(scope);
  } catch {
    return defaultOf(scope);
  }
}

function writeTheme(scope: ThemeScope, theme: Theme) {
  try {
    window.localStorage.setItem(keyOf(scope), theme);
  } catch {
    // bỏ qua
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Mỗi layout cung cấp phạm vi giao diện riêng (bếp mặc định tối) */
export const ThemeScopeContext = createContext<ThemeScope>('app');

export function useTheme() {
  const scope = useContext(ThemeScopeContext);
  const theme = useSyncExternalStore(subscribe, () => readTheme(scope));
  const toggleTheme = useCallback(() => writeTheme(scope, theme === 'dark' ? 'light' : 'dark'), [scope, theme]);
  return { theme, toggleTheme };
}

/** Gắn class `dark` lên <html> theo phạm vi của layout hiện tại */
export function useApplyTheme(scope: ThemeScope) {
  const theme = useSyncExternalStore(subscribe, () => readTheme(scope));
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);
}
