import { useEffect } from 'react';
import type { AccentColor, ThemeMode } from '@/types/academic';

export function useTheme(theme: ThemeMode, accent: AccentColor) {
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-accent', accent);

    const applyDark = (isDark: boolean) => {
      if (isDark) {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
    };

    if (theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      applyDark(mq.matches);
      const listener = (e: MediaQueryListEvent) => applyDark(e.matches);
      mq.addEventListener('change', listener);
      return () => mq.removeEventListener('change', listener);
    }

    applyDark(theme === 'dark');
  }, [theme, accent]);
}
