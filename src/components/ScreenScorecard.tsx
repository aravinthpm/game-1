import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BarChart2,
  Check,
  CheckCircle2,
  Copy,
  Dices,
  Download,
  ExternalLink,
  History,
  Image as ImageIcon,
  Info,
  LineChart as LineChartIcon,
  Link2,
  RotateCcw,
  Share2,
  Table2,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { SkuId } from '../engine/constants';
import { buildSeedChallengeUrl } from '../engine/leaderboardApi';
import {
  computeScorecard,
  generateDiagnosticInsights,
  type AttemptRecord,
} from '../engine/scoring';
import type { ScenarioData, SessionTelemetryExport, SimulationState } from '../engine/types';
import {
  copyTextToClipboard,
  downloadTextFile,
  formatINR,
  formatINRCompact,
  formatUnits,
} from '../utils/formatters';
import {
  generateLinkedInAchievementPng,
  generateLinkedInPostText,
} from '../utils/shareCardGenerator';
import { CopyTableButton } from './CopyTableButton';
import { ExploreMoreMenu } from './ExploreMoreMenu';
import { LeaderboardModal } from './LeaderboardModal';
import { ReviewForm } from './ReviewForm';
import { ThemeToggle } from './ThemeToggle';
import { TurnLedgerTable } from './TurnLedgerTable';

interface ScreenScorecardProps {
  playerState: SimulationState;
  botState: SimulationState;
  scenario: ScenarioData;
  attempts: AttemptRecord[];
  onReplaySameSeed: () => void;
  onNewScenarioSeed: () => void;
}

type ScorecardTab = 'overview' | 'charts' | 'share' | 'tables';

export const ScreenScorecard: React.FC<ScreenScorecardProps> = ({
  playerState,
  botState,
  scenario,
  attempts,
  onReplaySameSeed,
  onNewScenarioSeed,
}) => {
  const [activeTab, setActiveTab] = useState<ScorecardTab>('overview');
  const [chart2Sku, setChart2Sku] = useState<SkuId>('A');
  const [chart4Sku, setChart4Sku] = useState<SkuId>('A');
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [sharePngUrl, setSharePngUrl] = useState<string>('');
  const [copiedPost, setCopiedPost] = useState(false);
  const [copiedChallenge, setCopiedChallenge] = useState(false);

  const score = useMemo(
    () => computeScorecard(playerState, botState),
    [playerState, botState]
  );

  const diagnostics = useMemo(
    () => generateDiagnosticInsights(playerState, botState),
    [playerState, botState]
  );

  useEffect(() => {
    const dataUrl = generateLinkedInAchievementPng(playerState, botState, score);
    setSharePngUrl(dataUrl);
  }, [playerState, botState, score]);

  const challengeUrl = useMemo(
    () => buildSeedChallengeUrl(playerState.seed, playerState.horizon),
    [playerState.seed, playerState.horizon]
  );

  const linkedInPostText = useMemo(
    () => generateLinkedInPostText(playerState, botState, score, challengeUrl),
    [playerState, botState, score, challengeUrl]
  );

  const profitComparisonData = useMemo(
    () =>
      playerState.logs.map((pLog, idx) => {
        const bLog = botState.logs[idx];
        return {
          month: pLog.shortLabel,
          playerProfit: Math.round(pLog.cumulative.netProfit),
          botProfit: Math.round(bLog ? bLog.cumulative.netProfit : 0),
        };
      }),
    [playerState.logs, botState.logs]
  );

  const fulfillmentChartData = useMemo(
    () =>
      playerState.logs.map((l) => {
        const s = l.bySku[chart2Sku];
        return {
          month: l.shortLabel,
          demand: s.newDemand,
          fulfilled: s.fulfilledUnits,
          endingOH: s.endingOnHand,
        };
      }),
    [playerState.logs, chart2Sku]
  );

  const costLeakageData = useMemo(
    () =>
      playerState.logs.map((l) => ({
        month: l.shortLabel,
        holding: Math.round(l.totals.holdingCost),
        airFreight: Math.round(l.totals.airFreightCost),
        stdOrdering: Math.round(l.totals.standardOrderCost),
        backlogAndGW: Math.round(l.totals.backlogPenalty + l.totals.goodwillPenalty),
      })),
    [playerState.logs]
  );

  const bullwhipData = useMemo(
    () =>
      playerState.logs.map((l) => {
        const s = l.bySku[chart4Sku];
        return {
          month: l.shortLabel,
          ordersPlaced: s.standardOrderPlaced + s.airOrderPlaced,
          actualDemand: s.newDemand,
        };
      }),
    [playerState.logs, chart4Sku]
  );

  const p = playerState.cumulative;
  const b = botState.cumulative;
  const comparisonRows = useMemo(
    () => [
      {
        metric: 'True Net Profit (₹)',
        player: formatINR(p.netProfit),
        bot: formatINR(b.netProfit),
        delta: formatINR(p.netProfit - b.netProfit),
        rawPlayer: Math.round(p.netProfit),
        rawBot: Math.round(b.netProfit),
        rawDelta: Math.round(p.netProfit - b.netProfit),
        good: p.netProfit >= b.netProfit,
      },
      {
        metric: 'Gross Margin (₹)',
        player: formatINR(p.grossProfit),
        bot: formatINR(b.grossProfit),
        delta: formatINR(p.grossProfit - b.grossProfit),
        rawPlayer: Math.round(p.grossProfit),
        rawBot: Math.round(b.grossProfit),
        rawDelta: Math.round(p.grossProfit - b.grossProfit),
        good: p.grossProfit >= b.grossProfit,
      },
      {
        metric: 'Volume Fill Rate (%)',
        player: `${p.fillRatePct.toFixed(1)}%`,
        bot: `${b.fillRatePct.toFixed(1)}%`,
        delta: `${p.fillRatePct - b.fillRatePct >= 0 ? '+' : ''}${(
          p.fillRatePct - b.fillRatePct
        ).toFixed(1)}%`,
        rawPlayer: Number(p.fillRatePct.toFixed(1)),
        rawBot: Number(b.fillRatePct.toFixed(1)),
        rawDelta: Number((p.fillRatePct - b.fillRatePct).toFixed(1)),
        good: p.fillRatePct >= b.fillRatePct,
      },
      {
        metric: 'Operating Friction Cost (₹)',
        player: formatINR(p.operatingFrictionCost),
        bot: formatINR(b.operatingFrictionCost),
        delta: formatINR(p.operatingFrictionCost - b.operatingFrictionCost),
        rawPlayer: Math.round(p.operatingFrictionCost),
        rawBot: Math.round(b.operatingFrictionCost),
        rawDelta: Math.round(p.operatingFrictionCost - b.operatingFrictionCost),
        good: p.operatingFrictionCost <= b.operatingFrictionCost,
      },
      {
        metric: '  • Holding Cost (₹)',
        player: formatINR(p.holdingCost),
        bot: formatINR(b.holdingCost),
        delta: formatINR(p.holdingCost - b.holdingCost),
        rawPlayer: Math.round(p.holdingCost),
        rawBot: Math.round(b.holdingCost),
        rawDelta: Math.round(p.holdingCost - b.holdingCost),
        good: p.holdingCost <= b.holdingCost,
      },
      {
        metric: '  • Standard Order Fees (₹)',
        player: formatINR(p.standardOrderCost),
        bot: formatINR(b.standardOrderCost),
        delta: formatINR(p.standardOrderCost - b.standardOrderCost),
        rawPlayer: Math.round(p.standardOrderCost),
        rawBot: Math.round(b.standardOrderCost),
        rawDelta: Math.round(p.standardOrderCost - b.standardOrderCost),
        good: p.standardOrderCost <= b.standardOrderCost,
      },
      {
        metric: '  • Air-Freight Surcharges (₹)',
        player: formatINR(p.airFreightCost),
        bot: formatINR(b.airFreightCost),
        delta: formatINR(p.airFreightCost - b.airFreightCost),
        rawPlayer: Math.round(p.airFreightCost),
        rawBot: Math.round(b.airFreightCost),
        rawDelta: Math.round(p.airFreightCost - b.airFreightCost),
        good: p.airFreightCost <= b.airFreightCost,
      },
      {
        metric: '  • Backlog SLA Penalties (₹)',
        player: formatINR(p.backlogPenalty),
        bot: formatINR(b.backlogPenalty),
        delta: formatINR(p.backlogPenalty - b.backlogPenalty),
        rawPlayer: Math.round(p.backlogPenalty),
        rawBot: Math.round(b.backlogPenalty),
        rawDelta: Math.round(p.backlogPenalty - b.backlogPenalty),
        good: p.backlogPenalty <= b.backlogPenalty,
      },
      {
        metric: 'Missed Sales Opportunity (₹)',
        player: formatINR(p.missedSalesRevenue),
        bot: formatINR(b.missedSalesRevenue),
        delta: formatINR(p.missedSalesRevenue - b.missedSalesRevenue),
        rawPlayer: Math.round(p.missedSalesRevenue),
        rawBot: Math.round(b.missedSalesRevenue),
        rawDelta: Math.round(p.missedSalesRevenue - b.missedSalesRevenue),
        good: p.missedSalesRevenue <= b.missedSalesRevenue,
      },
      {
        metric: 'Annualized Inventory Turns',
        player: `${p.annualizedTurns.toFixed(2)}x`,
        bot: `${b.annualizedTurns.toFixed(2)}x`,
        delta: `${p.annualizedTurns - b.annualizedTurns >= 0 ? '+' : ''}${(
          p.annualizedTurns - b.annualizedTurns
        ).toFixed(2)}x`,
        rawPlayer: Number(p.annualizedTurns.toFixed(2)),
        rawBot: Number(b.annualizedTurns.toFixed(2)),
        rawDelta: Number((p.annualizedTurns - b.annualizedTurns).toFixed(2)),
        good: p.annualizedTurns >= 5.5 && p.annualizedTurns <= 8.5,
      },
    ],
    [p, b]
  );

  const handleDownloadSharePng = () => {
    if (!sharePngUrl) return;
    const link = document.createElement('a');
    link.href = sharePngUrl;
    link.download = `sop-arena-${score.compositeScore}pts-${playerState.seed}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopyLinkedInPost = async () => {
    const ok = await copyTextToClipboard(linkedInPostText);
    if (ok) {
      setCopiedPost(true);
      setTimeout(() => setCopiedPost(false), 2500);
    }
  };

  const handleCopyChallengeLink = async () => {
    const ok = await copyTextToClipboard(challengeUrl);
    if (ok) {
      setCopiedChallenge(true);
      setTimeout(() => setCopiedChallenge(false), 2500);
    }
  };

  const handleOpenLinkedInShare = async () => {
    await copyTextToClipboard(linkedInPostText);
    setCopiedPost(true);
    setTimeout(() => setCopiedPost(false), 3000);
    const shareUrl = `https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(
      linkedInPostText
    )}`;
    window.open(shareUrl, '_blank', 'noopener,noreferrer');
  };

  const handleExportJSON = () => {
    const payload: SessionTelemetryExport = {
      schemaVersion: '1.0.0',
      exportedAt: new Date().toISOString(),
      playerName: playerState.playerName,
      scenarioSeed: playerState.seed,
      horizonMonths: playerState.horizon,
      openingAirFreight: playerState.openingAirFreight,
      openingState: scenario.openingState,
      monthlyLogs: playerState.logs,
      finalSummary: playerState.cumulative,
      botComparison: {
        botSummary: botState.cumulative,
        compositeScore: score.compositeScore,
        archetype: score.archetype,
      },
    };
    downloadTextFile(
      `sop-session-${playerState.seed}-${playerState.playerName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')}.json`,
      JSON.stringify(payload, null, 2)
    );
  };

  const archetypeBadgeStyle =
    score.compositeScore >= 90
      ? 'bg-emerald-400/20 text-emerald-200 border-emerald-400/40'
      : score.compositeScore >= 75
      ? 'bg-sky-400/20 text-sky-200 border-sky-400/40'
      : score.compositeScore >= 55
      ? 'bg-amber-400/20 text-amber-200 border-amber-400/40'
      : 'bg-rose-400/20 text-rose-200 border-rose-400/40';

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
      {/* Hero Trophy Banner */}
      <div className="flex flex-wrap items-center justify-between gap-5 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-900 to-indigo-950 p-6 text-white shadow-lg">
        <div className="flex items-center gap-5">
          <div className="flex h-24 w-24 shrink-0 flex-col items-center justify-center rounded-2xl border border-white/15 bg-white/10 backdrop-blur-xs">
            <span className="font-mono-num text-4xl font-extrabold leading-none">
              {score.compositeScore}
            </span>
            <span className="mt-1 text-[10px] font-bold uppercase tracking-widest text-slate-300">
              / 100 Pts
            </span>
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-xs font-bold ${archetypeBadgeStyle}`}
              >
                <Award className="h-3.5 w-3.5" />
                {score.archetype}
              </span>
              <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono-num text-xs text-slate-300">
                {playerState.seed} • {playerState.horizon}M
              </span>
            </div>
            <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight">
              {playerState.playerName}
            </h1>
            <p className="mt-1 max-w-xl text-xs text-slate-300 sm:text-sm">
              {score.archetypeDescription}
            </p>
          </div>
        </div>

        {/* Quick Top Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          <ThemeToggle />
          <ExploreMoreMenu />
          <button
            type="button"
            onClick={() => setActiveTab('share')}
            className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-sm hover:bg-sky-400 cursor-pointer"
          >
            <Share2 className="h-4 w-4" />
            <span>Share Win on LinkedIn</span>
          </button>
          <button
            type="button"
            onClick={() => setLeaderboardOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-amber-300/40 bg-amber-400/15 px-4 py-2.5 text-xs font-extrabold text-amber-200 hover:bg-amber-400/25 cursor-pointer"
          >
            <Trophy className="h-4 w-4 text-amber-300" />
            <span>Leaderboard</span>
          </button>
          <button
            type="button"
            onClick={onReplaySameSeed}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-emerald-400 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Replay Same Seed</span>
          </button>
          <button
            type="button"
            onClick={onNewScenarioSeed}
            className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/20 cursor-pointer"
          >
            <Dices className="h-4 w-4" />
            <span>New Seed</span>
          </button>
          <button
            type="button"
            onClick={handleExportJSON}
            className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/20 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            <span>Export JSON</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs">
        <button
          type="button"
          onClick={() => setActiveTab('overview')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer ${
            activeTab === 'overview'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Trophy className="h-4 w-4" />
          <span>Score Breakdown &amp; Bot Comparison</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('charts')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer ${
            activeTab === 'charts'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <LineChartIcon className="h-4 w-4" />
          <span>4 Diagnostic Charts</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('share')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer ${
            activeTab === 'share'
              ? 'bg-sky-600 text-white'
              : 'text-sky-700 bg-sky-50 hover:bg-sky-100'
          }`}
        >
          <Share2 className="h-4 w-4" />
          <span>LinkedIn Achievement Card</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('tables')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer ${
            activeTab === 'tables'
              ? 'bg-indigo-600 text-white'
              : 'text-indigo-700 hover:bg-indigo-50'
          }`}
        >
          <Table2 className="h-4 w-4" />
          <span>Copyable Ledger &amp; Attempts</span>
        </button>
      </div>

      {/* TAB 1: Overview */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          {/* What Went Right / What Cost You */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-slate-900">
              <Info className="h-4 w-4 text-indigo-600" />
              Run Diagnostics — What You Did Right &amp; Where Margin Was Lost
            </h2>
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {diagnostics.map((d) => {
                const cls =
                  d.kind === 'positive'
                    ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
                    : d.kind === 'critical'
                    ? 'border-rose-200 bg-rose-50/70 text-rose-950'
                    : 'border-amber-200 bg-amber-50/70 text-amber-950';
                const Icon =
                  d.kind === 'positive' ? CheckCircle2 : AlertTriangle;
                return (
                  <div
                    key={d.title}
                    className={`flex items-start gap-2.5 rounded-xl border p-3 text-xs ${cls}`}
                  >
                    <Icon className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <div className="font-bold">{d.title}</div>
                      <p className="mt-0.5 opacity-90">{d.detail}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Score Bars */}
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
            <h2 className="text-base font-bold text-slate-900">100-Point Scorecard Breakdown</h2>
            {[
              {
                label: 'True Net Profit (vs Bot)',
                pts: score.profitScore,
                max: 40,
                displayMax: '40 (+2 bonus)',
                color: 'bg-emerald-500',
              },
              {
                label: 'Volume Fill Rate (≥96% = 30)',
                pts: score.fillRateScore,
                max: 30,
                displayMax: '30',
                color: 'bg-indigo-500',
              },
              {
                label: 'Operating Friction Efficiency',
                pts: score.frictionScore,
                max: 20,
                displayMax: '20',
                color: 'bg-amber-500',
              },
              {
                label: 'Inventory Turns Band (5.5x–8.5x)',
                pts: score.turnsScore,
                max: 10,
                displayMax: '10',
                color: 'bg-sky-500',
              },
            ].map((bar) => (
              <div key={bar.label}>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="font-semibold text-slate-700">{bar.label}</span>
                  <span className="font-mono-num font-bold text-slate-900">
                    {bar.pts} / {bar.displayMax}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${bar.color}`}
                    style={{ width: `${Math.min(100, (bar.pts / bar.max) * 100)}%` }}
                  />
                </div>
              </div>
            ))}

            {/* Attempts Strip */}
            {attempts.length > 0 && (
              <div className="border-t border-slate-100 pt-4">
                <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <History className="h-3.5 w-3.5" />
                  Your Attempts on {playerState.seed}
                </h3>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {attempts.slice(0, 6).map((a, idx) => (
                    <div
                      key={a.id}
                      className={`min-w-[185px] shrink-0 rounded-xl border p-2.5 text-xs tabular-nums ${
                        idx === 0
                          ? 'border-indigo-300 bg-indigo-50/70'
                          : 'border-slate-200 bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between font-bold">
                        <span>{idx === 0 ? 'Latest' : `#${attempts.length - idx}`}</span>
                        <span className="rounded bg-slate-900 px-1.5 py-0.5 font-mono-num text-[10px] text-white">
                          {a.compositeScore}/100
                        </span>
                      </div>
                      <div className="mt-1 font-mono-num font-bold text-emerald-700">
                        Net: {formatINRCompact(a.netProfit)}
                      </div>
                      <div className="mt-0.5 font-mono-num text-[11px] font-semibold text-amber-700">
                        Friction: {formatINRCompact(a.operatingFrictionCost)}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        Fill {a.fillRatePct.toFixed(1)}% • {a.annualizedTurns.toFixed(1)}x
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* You vs Bot Table */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-900">
                You vs. Non-Clairvoyant Optimal Bot
              </h2>
              <CopyTableButton
                headers={['Metric', playerState.playerName, 'Optimal Bot', 'Delta']}
                rows={comparisonRows.map((r) => [
                  r.metric.trim(),
                  r.rawPlayer,
                  r.rawBot,
                  r.rawDelta,
                ])}
                filenameBase={`scorecard-${playerState.seed}`}
                label="Copy Scorecard"
                compact
              />
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full border-collapse text-left text-xs tabular-nums">
                <thead className="bg-slate-100 text-slate-700">
                  <tr>
                    <th className="border-b border-slate-200 px-3 py-2 font-semibold">Metric</th>
                    <th className="border-b border-slate-200 px-3 py-2 font-semibold">You</th>
                    <th className="border-b border-slate-200 px-3 py-2 font-semibold text-indigo-700">
                      Optimal Bot
                    </th>
                    <th className="border-b border-slate-200 px-3 py-2 font-semibold">Delta</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {comparisonRows.map((r) => (
                    <tr key={r.metric} className="hover:bg-slate-50">
                      <td className="px-3 py-1.5 font-medium text-slate-700 whitespace-pre">
                        {r.metric}
                      </td>
                      <td className="px-3 py-1.5 font-mono-num font-bold text-slate-900">
                        {r.player}
                      </td>
                      <td className="px-3 py-1.5 font-mono-num font-semibold text-indigo-700">
                        {r.bot}
                      </td>
                      <td
                        className={`px-3 py-1.5 font-mono-num font-semibold ${
                          r.good ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        {r.delta}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        </div>
      )}

      {/* TAB 2: 4 Diagnostic Charts */}
      {activeTab === 'charts' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <TrendingUp className="h-4 w-4 text-emerald-600" />
              Chart 1 — Cumulative Profit: You vs. Bot
            </h3>
            <div className="h-64 w-full">
              <ResponsiveContainer>
                <AreaChart data={profitComparisonData}>
                  <defs>
                    <linearGradient id="playerProfitGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6c9b46" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="#6c9b46" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e0c99c" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#7a5c36' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#7a5c36' }}
                    tickFormatter={(v) => formatINRCompact(v)}
                  />
                  <Tooltip
                    formatter={(value: number, name: string) => [formatINR(value), name]}
                    contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Area
                    type="monotone"
                    dataKey="playerProfit"
                    name="You"
                    stroke="#6c9b46"
                    fill="url(#playerProfitGrad)"
                    strokeWidth={3}
                    dot={{ r: 3 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="botProfit"
                    name="Optimal Bot"
                    stroke="#2f6690"
                    fill="transparent"
                    strokeWidth={2.5}
                    strokeDasharray="5 4"
                    dot={{ r: 2.5 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                <BarChart2 className="h-4 w-4 text-indigo-600" />
                Chart 2 — Demand vs. Fulfilled &amp; Stock
              </h3>
              <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
                {(['A', 'B', 'C'] as SkuId[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setChart2Sku(s)}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                      chart2Sku === s ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer>
                <ComposedChart data={fulfillmentChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e0c99c" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#7a5c36' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#7a5c36' }} />
                  <Tooltip
                    formatter={(value: number, name: string) => [`${formatUnits(value)} u`, name]}
                    contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="demand" name="Demand" fill="#a07f4e" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="fulfilled" name="Fulfilled" fill="#6c9b46" radius={[4, 4, 0, 0]} />
                  <Line
                    type="monotone"
                    dataKey="endingOH"
                    name="Ending On-Hand"
                    stroke="#2f6690"
                    strokeWidth={2.2}
                    dot={{ r: 2.5 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <h3 className="mb-2 text-sm font-bold text-slate-900">
              Chart 3 — Monthly Cost Leakage Breakdown
            </h3>
            <div className="h-64 w-full">
              <ResponsiveContainer>
                <ComposedChart data={costLeakageData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e0c99c" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#7a5c36' }} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#7a5c36' }}
                    tickFormatter={(v) => formatINRCompact(v)}
                  />
                  <Tooltip
                    formatter={(value: number, name: string) => [formatINR(value), name]}
                    contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="holding" stackId="cost" name="Holding" fill="#654827" />
                  <Bar dataKey="stdOrdering" stackId="cost" name="Std Fees" fill="#2e7fa6" />
                  <Bar dataKey="airFreight" stackId="cost" name="Air Freight" fill="#e0a82e" />
                  <Bar dataKey="backlogAndGW" stackId="cost" name="Backlog+GW" fill="#b3402f" />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Chart 4 — Bullwhip &amp; Lead-Time Timing
              </h3>
              <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
                {(['A', 'B', 'C'] as SkuId[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setChart4Sku(s)}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                      chart4Sku === s ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer>
                <LineChart data={bullwhipData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e0c99c" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#7a5c36' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#7a5c36' }} />
                  <Tooltip
                    formatter={(value: number, name: string) => [`${formatUnits(value)} u`, name]}
                    contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line
                    type="monotone"
                    dataKey="ordersPlaced"
                    name="Orders Placed"
                    stroke="#e0a82e"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="actualDemand"
                    name="Actual Demand"
                    stroke="#2b1d12"
                    strokeWidth={2.2}
                    strokeDasharray="4 3"
                    dot={{ r: 2.5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: LinkedIn Achievement Card & Viral Share Studio */}
      {activeTab === 'share' && (
        <div className="grid grid-cols-1 gap-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
                  <ImageIcon className="h-4 w-4 text-sky-600" />
                  1200×628 Executive Achievement Graphic
                </h2>
                <p className="text-xs text-slate-500">
                  Download this high-res PNG and attach it to your LinkedIn post alongside your Seed Challenge link.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadSharePng}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-extrabold text-white hover:bg-slate-800 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download PNG Card</span>
              </button>
            </div>

            {sharePngUrl && (
              <div className="overflow-hidden rounded-2xl border border-slate-200 shadow-md">
                <img
                  src={sharePngUrl}
                  alt="S&OP Arena LinkedIn Achievement Card"
                  className="h-auto w-full block"
                />
              </div>
            )}
          </div>

          <div className="flex flex-col justify-between space-y-4 lg:col-span-5">
            <div className="space-y-3">
              <h3 className="text-sm font-extrabold text-slate-900">
                1-Click Frictionless LinkedIn Share
              </h3>
              <p className="text-xs text-slate-600">
                Your post includes your composite score, archetype badge, net profit vs. Bot delta, and a direct URL so connections can play exact seed <strong>{playerState.seed}</strong>.
              </p>

              <textarea
                readOnly
                rows={10}
                value={linkedInPostText}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-sans text-xs text-slate-800 outline-none"
              />
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleOpenLinkedInShare}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0A66C2] px-4 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#004182] cursor-pointer"
              >
                <ExternalLink className="h-4 w-4" />
                <span>Open LinkedIn &amp; Share Achievement</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleCopyLinkedInPost}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {copiedPost ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedPost ? 'Post Copied!' : 'Copy Post Text'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyChallengeLink}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                >
                  {copiedChallenge ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
                  <span>{copiedChallenge ? 'Link Copied!' : 'Copy Challenge URL'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Copyable Ledger & Attempts */}
      {activeTab === 'tables' && (
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <TurnLedgerTable logs={playerState.logs} seed={playerState.seed} />
        </div>
      )}

      <ReviewForm
        playerName={playerState.playerName}
        seed={playerState.seed}
        horizon={playerState.horizon}
        compositeScore={score.compositeScore}
      />

      <LeaderboardModal
        open={leaderboardOpen}
        onClose={() => setLeaderboardOpen(false)}
        currentSeed={playerState.seed}
        currentHorizon={playerState.horizon}
      />
    </div>
  );
};
