import React, { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

type Theme = 'light' | 'dark';

/** Shared with gaganlabs.co.in, so the choice carries between site and game. */
const STORAGE_KEY = 'theme';

function currentTheme(): Theme {
  const attr = document.documentElement.getAttribute('data-theme');
  return attr === 'dark' ? 'dark' : 'light';
}

interface ThemeToggleProps {
  tone?: 'dark' | 'light';
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ tone = 'dark' }) => {
  const [theme, setTheme] = useState<Theme>(currentTheme);

  // Follow the OS only while the player has not chosen for themselves.
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => {
      try {
        if (localStorage.getItem(STORAGE_KEY)) return;
      } catch {
        // Private mode: fall through and follow the OS
      }
      const next: Theme = e.matches ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', next);
      setTheme(next);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const toggle = () => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Choice just won't persist
    }
    setTheme(next);
  };

  const toneClass =
    tone === 'dark'
      ? 'border-white/25 bg-white/10 text-white hover:bg-white/20'
      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100';

  return (
    <button
      type="button"
      onClick={toggle}
      title={theme === 'dark' ? 'Switch to day' : 'Switch to night'}
      aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition cursor-pointer ${toneClass}`}
    >
      {theme === 'dark' ? (
        <Sun className="h-4 w-4 text-amber-500" />
      ) : (
        <Moon className="h-4 w-4 text-indigo-300" />
      )}
    </button>
  );
};
