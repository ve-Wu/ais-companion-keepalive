import { useCallback, useEffect, useState } from 'react';
import { host } from '../bridge/host';

export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'ais_companion_theme';

function isThemePreference(val: unknown): val is ThemePreference {
  return val === 'system' || val === 'light' || val === 'dark';
}

function getSystemResolvedTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || !window.matchMedia) return 'dark';
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

export function readInitialThemePreference(): ThemePreference {
  if (typeof window === 'undefined') return 'system';
  try {
    const q = new URLSearchParams(window.location.search).get('theme');
    if (isThemePreference(q)) return q;
  } catch {
    /* ignore query parse errors */
  }
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (isThemePreference(saved)) return saved;
  } catch {
    /* ignore storage errors */
  }
  return 'system';
}

export function resolveTheme(pref: ThemePreference): ResolvedTheme {
  if (pref === 'light' || pref === 'dark') return pref;
  return getSystemResolvedTheme();
}

function buildFaviconDataUri(resolved: ResolvedTheme): string {
  const isLight = resolved === 'light';
  const bg = isLight ? '%230B57D0' : '%231A73E8';
  const ring = '%23D3E3FD';
  const spark = '%23FFFFFF';
  return (
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48'%3E" +
    `%3Crect x='2' y='2' width='44' height='44' rx='12' fill='${bg}'/%3E` +
    `%3Ccircle cx='24' cy='24' r='13.5' fill='none' stroke='${ring}' stroke-width='1.8' opacity='0.45'/%3E` +
    `%3Cpath d='M24 12 C24.6 18.8 29.2 23.4 36 24 C29.2 24.6 24.6 29.2 24 36 C23.4 29.2 18.8 24.6 12 24 C18.8 23.4 23.4 18.8 24 12 Z' fill='${spark}'/%3E` +
    `%3Ccircle cx='34.5' cy='13.5' r='2.6' fill='${ring}'/%3E` +
    '%3C/svg%3E'
  );
}

export function applyThemeToDocument(resolved: ResolvedTheme, preference: ThemePreference): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.theme = resolved;
  root.dataset.themePreference = preference;

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', resolved === 'light' ? '#F0F4F9' : '#1E1F20');
  }
  const icon = document.querySelector('link[rel="icon"]');
  if (icon) {
    icon.setAttribute('href', buildFaviconDataUri(resolved));
  }
}

export function themePreferenceLabel(pref: ThemePreference, resolved: ResolvedTheme): string {
  if (pref === 'light') return '浅色模式';
  if (pref === 'dark') return '深色模式';
  return `跟随系统 (${resolved === 'light' ? '浅色' : '深色'})`;
}

export function useMineralTheme() {
  const [preference, setPreferenceState] = useState<ThemePreference>(readInitialThemePreference);
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(getSystemResolvedTheme);

  const resolved: ResolvedTheme = preference === 'system' ? systemTheme : preference;

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const onChange = (ev: MediaQueryListEvent) => {
      setSystemTheme(ev.matches ? 'light' : 'dark');
    };
    setSystemTheme(mq.matches ? 'light' : 'dark');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onStorage = (ev: StorageEvent) => {
      if (ev.key !== THEME_STORAGE_KEY) return;
      if (isThemePreference(ev.newValue)) {
        setPreferenceState(ev.newValue);
      } else if (ev.newValue === null) {
        setPreferenceState('system');
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    applyThemeToDocument(resolved, preference);
    host.syncNativeTheme(resolved, preference);
  }, [resolved, preference]);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      /* ignore storage errors */
    }
  }, []);

  const cyclePreference = useCallback(() => {
    setPreferenceState((prev) => {
      const next: ThemePreference = prev === 'dark' ? 'light' : prev === 'light' ? 'system' : 'dark';
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        /* ignore storage errors */
      }
      return next;
    });
  }, []);

  return {
    preference,
    resolved,
    setPreference,
    cyclePreference,
  };
}
