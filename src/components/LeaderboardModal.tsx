import React, { useEffect, useMemo, useState } from 'react';
import {
  Bot,
  Check,
  Cloud,
  HardDrive,
  Link2,
  Medal,
  Search,
  Trophy,
  Upload,
  X,
} from 'lucide-react';
import { runOptimalBot } from '../engine/bot';
import {
  buildSeedChallengeUrl,
  fetchLeaderboard,
  isCloudLeaderboardEnabled,
} from '../engine/leaderboardApi';
import {
  computeScorecard,
  importAttemptsBatch,
  loadAllAttempts,
  type AttemptRecord,
} from '../engine/scoring';
import { generateScenario } from '../engine/simulation';
import type { HorizonMonths } from '../engine/types';
import {
  copyTextToClipboard,
  downloadTextFile,
  formatINR,
  formatINRCompact,
} from '../utils/formatters';
import { CopyTableButton } from './CopyTableButton';

interface LeaderboardModalProps {
  open: boolean;
  onClose: () => void;
  currentSeed: string;
  currentHorizon: HorizonMonths;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  open,
  onClose,
  currentSeed,
  currentHorizon,
}) => {
  const [tab, setTab] = useState<'seed' | 'overall'>('seed');
  const [horizonFilter, setHorizonFilter] = useState<'ALL' | HorizonMonths>('ALL');
  const [bestPerPlayer, setBestPerPlayer] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [records, setRecords] = useState<AttemptRecord[]>([]);
  const [source, setSource] = useState<'cloud' | 'local'>('local');
  const [loading, setLoading] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [importMsg, setImportMsg] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    const res = await fetchLeaderboard(tab === 'seed' ? currentSeed : undefined);
    setRecords(res.records);
    setSource(res.source);
    setLoading(false);
  };

  useEffect(() => {
    if (open) {
      void loadData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, tab, currentSeed]);

  const botGhost = useMemo(() => {
    const sc = generateScenario(currentSeed);
    const bot = runOptimalBot(sc, currentHorizon);
    const score = computeScorecard(bot, bot);
    return { bot, score };
  }, [currentSeed, currentHorizon]);

  const displayedRows = useMemo(() => {
    let list = [...records];
    if (tab === 'overall' && horizonFilter !== 'ALL') {
      list = list.filter((a) => a.horizon === horizonFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (a) =>
          a.playerName.toLowerCase().includes(q) ||
          a.seed.toLowerCase().includes(q) ||
          a.archetype.toLowerCase().includes(q)
      );
    }
    list.sort((a, b) => b.compositeScore - a.compositeScore || b.netProfit - a.netProfit);

    if (tab === 'overall' && bestPerPlayer) {
      const seen = new Set<string>();
      const best: AttemptRecord[] = [];
      for (const item of list) {
        const key = `${item.playerName.trim().toLowerCase()}::${item.seed}::${item.horizon}`;
        if (!seen.has(key)) {
          seen.add(key);
          best.push(item);
        }
      }
      return best;
    }
    return list;
  }, [records, tab, horizonFilter, bestPerPlayer, searchQuery]);

  if (!open) return null;

  const copyHeaders = [
    'Rank',
    'Player / Team',
    'Seed',
    'Horizon',
    'Score (/100)',
    'Net Profit (₹)',
    'vs Bot (₹)',
    'Operational Friction (₹)',
    'Fill Rate (%)',
    'Inv. Turns',
    'Archetype',
  ];

  const copyRows = displayedRows.map((r, idx) => [
    idx + 1,
    r.playerName,
    r.seed,
    `${r.horizon}M`,
    r.compositeScore,
    Math.round(r.netProfit),
    Math.round(r.netProfit - r.botNetProfit),
    Math.round(r.operatingFrictionCost),
    Number(r.fillRatePct.toFixed(1)),
    Number(r.annualizedTurns.toFixed(2)),
    r.archetype,
  ]);

  const handleCopyChallengeLink = async () => {
    const url = buildSeedChallengeUrl(currentSeed, currentHorizon);
    const ok = await copyTextToClipboard(url);
    if (ok) {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    }
  };

  const handleExportLeaderboard = () => {
    const all = loadAllAttempts();
    downloadTextFile(`sop-leaderboard-all-seeds.json`, JSON.stringify(all, null, 2));
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const txt = await file.text();
      const parsed = JSON.parse(txt);
      let added = 0;
      if (Array.isArray(parsed)) {
        added = importAttemptsBatch(parsed);
      } else if (parsed && parsed.scenarioSeed && parsed.finalSummary && parsed.botComparison) {
        const rec: AttemptRecord = {
          id: `${parsed.exportedAt || Date.now()}-${parsed.playerName}`,
          timestamp: parsed.exportedAt || new Date().toISOString(),
          playerName: parsed.playerName || 'Imported Team',
          seed: parsed.scenarioSeed,
          horizon: parsed.horizonMonths || 12,
          compositeScore: parsed.botComparison.compositeScore ?? 0,
          netProfit: parsed.finalSummary.netProfit ?? 0,
          botNetProfit: parsed.botComparison.botSummary?.netProfit ?? 0,
          fillRatePct: parsed.finalSummary.fillRatePct ?? 0,
          operatingFrictionCost: parsed.finalSummary.operatingFrictionCost ?? 0,
          annualizedTurns: parsed.finalSummary.annualizedTurns ?? 0,
          archetype: parsed.botComparison.archetype || 'Disciplined Planner',
        };
        added = importAttemptsBatch([rec]);
      }
      await loadData();
      setImportMsg(`Imported ${added} run(s) into leaderboard.`);
      setTimeout(() => setImportMsg(null), 3000);
    } catch {
      setImportMsg('Invalid JSON file. Export a session or leaderboard JSON to import.');
    }
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-900 px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <Trophy className="h-5 w-5 text-amber-400" />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold">
                  S&amp;OP Arena Leaderboard — Seed-Wise &amp; Overall
                </h2>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    source === 'cloud'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                      : 'bg-white/10 text-slate-300 border border-white/15'
                  }`}
                >
                  {source === 'cloud' ? (
                    <>
                      <Cloud className="h-3 w-3" />
                      Global Cloud Sync
                    </>
                  ) : (
                    <>
                      <HardDrive className="h-3 w-3" />
                      {isCloudLeaderboardEnabled() ? 'Offline Fallback' : 'Local + JSON Sync'}
                    </>
                  )}
                </span>
              </div>
              <p className="text-[11px] text-slate-300">
                Compare scores, Beat-Bot deltas, and Operational Friction across runs or share a Seed Challenge Link.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyChallengeLink}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-emerald-400 cursor-pointer"
            >
              {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
              <span>{copiedLink ? 'Challenge Link Copied!' : 'Copy Seed Challenge Link'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-white/10 p-1.5 text-slate-200 hover:bg-white/20 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Controls Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-5 py-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTab('seed')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                tab === 'seed'
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Medal className="h-3.5 w-3.5 text-amber-400" />
              <span>This Seed ({currentSeed})</span>
            </button>

            <button
              type="button"
              onClick={() => setTab('overall')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                tab === 'overall'
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <Trophy className="h-3.5 w-3.5 text-indigo-400" />
              <span>Overall (All Seeds)</span>
            </button>

            <div className="relative ml-1">
              <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter player or seed..."
                className="w-44 rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-2.5 text-xs outline-none focus:border-indigo-400"
              />
            </div>

            {tab === 'overall' && (
              <>
                <div className="ml-1 inline-flex rounded-lg bg-slate-200/70 p-0.5 text-[11px] font-bold">
                  {(['ALL', 12, 24] as const).map((h) => (
                    <button
                      key={String(h)}
                      type="button"
                      onClick={() => setHorizonFilter(h)}
                      className={`rounded-md px-2 py-1 cursor-pointer ${
                        horizonFilter === h
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600'
                      }`}
                    >
                      {h === 'ALL' ? 'All' : `${h}M`}
                    </button>
                  ))}
                </div>

                <label className="ml-1 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={bestPerPlayer}
                    onChange={(e) => setBestPerPlayer(e.target.checked)}
                    className="rounded border-slate-300 accent-indigo-600"
                  />
                  <span>Best per Team/Seed</span>
                </label>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer">
              <Upload className="h-3.5 w-3.5 text-indigo-600" />
              <span>Import JSON</span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleImportFile}
                className="hidden"
              />
            </label>

            <button
              type="button"
              onClick={handleExportLeaderboard}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              Export All JSON
            </button>

            <CopyTableButton
              headers={copyHeaders}
              rows={copyRows}
              filenameBase={`leaderboard-${tab === 'seed' ? currentSeed : 'overall'}`}
              label="Copy Leaderboard"
              compact
            />
          </div>
        </div>

        {importMsg && (
          <div className="border-b border-emerald-200 bg-emerald-50 px-5 py-2 text-xs font-semibold text-emerald-800">
            {importMsg}
          </div>
        )}

        {/* Table Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'seed' && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-2.5 text-xs tabular-nums">
              <div className="flex items-center gap-2 font-bold text-indigo-950">
                <Bot className="h-4 w-4 text-indigo-600" />
                <span>
                  Target to Beat — Optimal Bot ({currentSeed}, {currentHorizon}M):
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-4 font-mono-num font-bold text-indigo-900">
                <span>Score: {botGhost.score.compositeScore}/100</span>
                <span>Net: {formatINR(botGhost.bot.cumulative.netProfit)}</span>
                <span>
                  Friction: {formatINRCompact(botGhost.bot.cumulative.operatingFrictionCost)}
                </span>
                <span>Fill: {botGhost.bot.cumulative.fillRatePct.toFixed(1)}%</span>
                <span>Turns: {botGhost.bot.cumulative.annualizedTurns.toFixed(2)}x</span>
              </div>
            </div>
          )}

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full border-collapse text-left text-xs tabular-nums">
              <thead className="bg-slate-100 text-slate-700">
                <tr>
                  <th className="border-b border-slate-200 px-3 py-2 font-bold">Rank</th>
                  <th className="border-b border-slate-200 px-3 py-2 font-bold">Player / Team</th>
                  {tab === 'overall' && (
                    <th className="border-b border-slate-200 px-3 py-2 font-bold">Seed</th>
                  )}
                  <th className="border-b border-slate-200 px-3 py-2 font-bold">Horizon</th>
                  <th className="border-b border-slate-200 px-3 py-2 font-bold">Score</th>
                  <th className="border-b border-slate-200 px-3 py-2 font-bold">True Net Profit</th>
                  <th className="border-b border-slate-200 px-3 py-2 font-bold">vs Bot</th>
                  <th className="border-b border-slate-200 px-3 py-2 font-bold">Operational Friction</th>
                  <th className="border-b border-slate-200 px-3 py-2 font-bold">Fill Rate</th>
                  <th className="border-b border-slate-200 px-3 py-2 font-bold">Turns</th>
                  <th className="border-b border-slate-200 px-3 py-2 font-bold">Archetype</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {loading ? (
                  <tr>
                    <td
                      colSpan={tab === 'overall' ? 11 : 10}
                      className="px-4 py-8 text-center text-slate-400"
                    >
                      Loading leaderboard...
                    </td>
                  </tr>
                ) : displayedRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={tab === 'overall' ? 11 : 10}
                      className="px-4 py-8 text-center text-slate-400"
                    >
                      No completed runs recorded yet for this view. Finish a simulation to claim #1!
                    </td>
                  </tr>
                ) : (
                  displayedRows.map((r, idx) => {
                    const vsBot = r.netProfit - r.botNetProfit;
                    return (
                      <tr key={r.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-mono-num font-extrabold text-slate-800">
                          {idx === 0
                            ? '🥇 #1'
                            : idx === 1
                            ? '🥈 #2'
                            : idx === 2
                            ? '🥉 #3'
                            : `#${idx + 1}`}
                        </td>
                        <td className="px-3 py-2 font-bold text-slate-900">{r.playerName}</td>
                        {tab === 'overall' && (
                          <td className="px-3 py-2 font-mono-num text-xs text-slate-600">
                            {r.seed}
                          </td>
                        )}
                        <td className="px-3 py-2 text-slate-600">{r.horizon}M</td>
                        <td className="px-3 py-2 font-mono-num font-extrabold text-indigo-700">
                          {r.compositeScore}/100
                        </td>
                        <td
                          className={`px-3 py-2 font-mono-num font-bold ${
                            r.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                          }`}
                        >
                          {formatINR(r.netProfit)}
                        </td>
                        <td
                          className={`px-3 py-2 font-mono-num font-semibold ${
                            vsBot >= 0 ? 'text-emerald-700' : 'text-rose-600'
                          }`}
                        >
                          {vsBot >= 0 ? '+' : ''}
                          {formatINRCompact(vsBot)}
                        </td>
                        <td className="px-3 py-2 font-mono-num font-semibold text-amber-700">
                          {formatINR(r.operatingFrictionCost)}
                        </td>
                        <td className="px-3 py-2 font-mono-num">{r.fillRatePct.toFixed(1)}%</td>
                        <td className="px-3 py-2 font-mono-num">{r.annualizedTurns.toFixed(2)}x</td>
                        <td className="px-3 py-2 text-slate-700">{r.archetype}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
