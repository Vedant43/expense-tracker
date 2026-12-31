import { useState } from 'react';

export type Theme = 'dark' | 'light';

const STORAGE_KEY = 'theme';

function savedTheme(): Theme {
  return localStorage.getItem(STORAGE_KEY) === 'light' ? 'light' : 'dark';
}

/** Call once before the first screen appears, so it never flashes the wrong theme. */
export function applySavedTheme(): void {
  document.documentElement.dataset.theme = savedTheme();
}

/** Dark unless this device was switched to light. */
export function useTheme(): [Theme, (theme: Theme) => void] {
  const [theme, setTheme] = useState(savedTheme);

  function changeTheme(newTheme: Theme) {
    localStorage.setItem(STORAGE_KEY, newTheme);
    applySavedTheme();
    setTheme(newTheme);
  }

  return [theme, changeTheme];
}
