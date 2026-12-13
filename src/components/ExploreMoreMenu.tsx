import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Compass, ExternalLink, Layers } from 'lucide-react';

interface GameEntry {
  name: string;
  tagline: string;
  url: string;
  /** The game this build is. Rendered as a non-clickable "you are here" row. */
  current?: boolean;
}

/** Add future titles here — the menu renders whatever is in this list. */
const GAMES: GameEntry[] = [
  {
    name: '3 SKU Game',
    tagline: 'Plan demand & replenishment across 3 SKUs over 12–24 months.',
    url: 'https://github.com/aravinthpm/game-1',
    current: true,
  },
];

interface ExploreMoreMenuProps {
  /** `dark` for the navy/wood headers, `light` for parchment headers. */
  tone?: 'dark' | 'light';
}

export const ExploreMoreMenu: React.FC<ExploreMoreMenuProps> = ({ tone = 'dark' }) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const triggerClass =
    tone === 'dark'
      ? 'border-white/25 bg-white/10 text-white hover:bg-white/20'
      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100';

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition cursor-pointer ${triggerClass}`}
      >
        <Compass className="h-4 w-4 text-amber-300" />
        <span>Explore More</span>
        <ChevronDown className={`h-3.5 w-3.5 transition ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-72 overflow-hidden rounded-2xl border-2 border-slate-300 bg-white text-left shadow-md"
        >
          <div className="border-b border-slate-200 bg-slate-100 px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-600">
            More Games
          </div>
          <ul className="divide-y divide-slate-200">
            {GAMES.map((game) => (
              <li key={game.name}>
                {game.current ? (
                  <div className="flex items-start gap-2.5 px-4 py-3">
                    <Layers className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-extrabold text-slate-900">{game.name}</span>
                        <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                          Playing Now
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-600">{game.tagline}</p>
                    </div>
                  </div>
                ) : (
                  <a
                    href={game.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-start gap-2.5 px-4 py-3 hover:bg-slate-50"
                  >
                    <Layers className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-extrabold text-slate-900">{game.name}</span>
                        <ExternalLink className="h-3 w-3 text-slate-400" />
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-600">{game.tagline}</p>
                    </div>
                  </a>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
