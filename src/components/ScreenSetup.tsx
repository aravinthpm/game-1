import React, { useState } from 'react';
import {
  ArrowRight,
  Award,
  Ban,
  BookOpen,
  Box,
  Dices,
  History,
  Layers,
  PackageCheck,
  Plane,
  Sparkles,
  Timer,
  Trophy,
  Truck,
  Users,
} from 'lucide-react';
import { SKU_CONFIGS, SKU_IDS, type SkuId } from '../engine/constants';
import type { AttemptRecord } from '../engine/scoring';
import type { HorizonMonths, ScenarioData } from '../engine/types';
import { formatINR, formatINRCompact, formatUnits } from '../utils/formatters';
import { ExploreMoreMenu } from './ExploreMoreMenu';
import { HistoricalExplorer } from './HistoricalExplorer';
import { LeaderboardModal } from './LeaderboardModal';
import { ThemeToggle } from './ThemeToggle';
import { WalkthroughModal } from './WalkthroughModal';

interface ScreenSetupProps {
  playerName: string;
  onPlayerNameChange: (name: string) => void;
  seed: string;
  onSeedChange: (seed: string) => void;
  onRandomizeSeed: () => void;
  horizon: HorizonMonths;
  onHorizonChange: (h: HorizonMonths) => void;
  scenario: ScenarioData;
  openingAir: Record<SkuId, number>;
  onOpeningAirChange: (sku: SkuId, qty: number) => void;
  attempts: AttemptRecord[];
  onStartGame: () => void;
}

export const ScreenSetup: React.FC<ScreenSetupProps> = ({
  playerName,
  onPlayerNameChange,
  seed,
  onSeedChange,
  onRandomizeSeed,
  horizon,
  onHorizonChange,
  scenario,
  openingAir,
  onOpeningAirChange,
  attempts,
  onStartGame,
}) => {
  const [walkthroughOpen, setWalkthroughOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
      {/* Hero Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-900 to-indigo-950 px-6 py-5 text-white shadow-md">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-indigo-200">
            <Sparkles className="h-3 w-3" />
            <span>S&amp;OP Arena • Month 0 Pre-Game Briefing</span>
          </div>
          <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
            3-SKU Demand &amp; Supply Chain Simulation
          </h1>
          <p className="mt-0.5 text-xs text-slate-300 sm:text-sm">
            Analyze 36 months of historical demand, set your opening buffer, and manage replenishment across 12 or 24 months.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <ThemeToggle />
          <ExploreMoreMenu />

          <button
            type="button"
            onClick={() => setLeaderboardOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-amber-300/40 bg-amber-400/15 px-4 py-2.5 text-xs font-bold text-amber-200 transition hover:bg-amber-400/25 cursor-pointer"
          >
            <Trophy className="h-4 w-4 text-amber-300" />
            <span>Leaderboard</span>
          </button>

          <button
            type="button"
            onClick={() => setWalkthroughOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-white/20 cursor-pointer"
          >
            <BookOpen className="h-4 w-4 text-emerald-300" />
            <span>Demo Walkthrough &amp; Rules</span>
          </button>

          <button
            type="button"
            onClick={onStartGame}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-extrabold text-slate-950 shadow-md transition hover:bg-emerald-400 active:scale-[0.99] cursor-pointer"
          >
            <span>Lock Plan &amp; Start Month 1</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Game Setup Bar */}
      <div className="grid grid-cols-1 gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs md:grid-cols-12 md:items-end">
        <div className="md:col-span-4">
          <label className="mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <Users className="h-3.5 w-3.5 text-slate-400" />
            Player / Team Name
          </label>
          <input
            type="text"
            value={playerName}
            onChange={(e) => onPlayerNameChange(e.target.value)}
            placeholder="Team Alpha"
            className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
          />
        </div>

        <div className="md:col-span-4">
          <label className="mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <Box className="h-3.5 w-3.5 text-slate-400" />
            Scenario Seed
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={seed}
              onChange={(e) => onSeedChange(e.target.value.toUpperCase())}
              placeholder="SC-2026-ALPHA"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 font-mono-num text-sm font-bold text-slate-900 uppercase outline-none focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            />
            <button
              type="button"
              onClick={onRandomizeSeed}
              title="Randomize Seed"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <Dices className="h-4 w-4 text-indigo-600" />
              <span>New</span>
            </button>
          </div>
        </div>

        <div className="md:col-span-4">
          <label className="mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <Timer className="h-3.5 w-3.5 text-slate-400" />
            Simulation Horizon
          </label>
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => onHorizonChange(12)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                horizon === 12
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              12 Months (Year 4)
            </button>
            <button
              type="button"
              onClick={() => onHorizonChange(24)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                horizon === 24
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              24 Months (Years 4–5)
            </button>
          </div>
        </div>
      </div>

      {/* Clear Instructions: SKUs, Lead Times, Metrics & 100-Point Scoring */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: 3 Product Personas & Full-Word Lead Times */}
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
              <Truck className="h-4 w-4 text-indigo-600" />
              Your 3 Products, Lead Times &amp; Rules
            </h2>
            <span className="text-[11px] font-medium text-slate-500">
              Study the 36M chart to spot patterns yourself
            </span>
          </div>

          <div className="space-y-2.5">
            {SKU_IDS.map((id) => {
              const cfg = SKU_CONFIGS[id];
              const badgeCls =
                id === 'A'
                  ? 'bg-emerald-600 text-white'
                  : id === 'B'
                  ? 'bg-amber-600 text-white'
                  : 'bg-indigo-600 text-white';

              return (
                <div
                  key={id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className={`rounded-md px-2 py-0.5 text-[11px] font-extrabold ${badgeCls}`}>
                        {cfg.name}
                      </span>
                      <span className="font-extrabold text-slate-900">
                        {cfg.itemName}
                      </span>
                      <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 border border-slate-200">
                        {cfg.persona}
                      </span>
                    </div>
                    <span className="font-mono-num font-bold text-slate-800">
                      Cost {formatINR(cfg.unitCost)} | Sell {formatINR(cfg.sellingPrice)} (Margin {formatINR(cfg.baseMargin)})
                    </span>
                  </div>

                  <p className="mt-1 text-[11px] text-slate-600">{cfg.personaDescription}</p>

                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-700">
                    <span>
                      <strong>Standard Lead Time:</strong> {cfg.transportModeLabel} ({formatINR(cfg.standardOrderFee)} order fee)
                    </span>
                    <span>
                      <strong>Air Freight:</strong>{' '}
                      {cfg.airFreightAllowed
                        ? `1 month by Air (+${formatINR(cfg.airFreightSurcharge)}/unit)`
                        : 'Not allowed (Exceeds Air Cargo Weight Limit)'}
                    </span>
                    <span>
                      <strong>Holding:</strong> {formatINR(cfg.holdingCostPerUnit)}/unit/month •{' '}
                      <strong>Stockout:</strong>{' '}
                      {cfg.stockoutMode === 'lost_sale'
                        ? `Lost Sale (loses margin + ${formatINR(cfg.goodwillPenaltyPerUnit)} goodwill)`
                        : `Backlog (carries forward + ${formatINR(cfg.backlogPenaltyPerUnit)}/unit/month SLA penalty)`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Metrics Explained & 100-Point Scoring Formula */}
        <div className="flex flex-col justify-between space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-5">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
              <Award className="h-4 w-4 text-emerald-600" />
              Metrics &amp; How Your 100-Point Score Is Calculated
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              You compete against a non-clairvoyant <strong>Optimal Bot</strong> running the exact same seed.
            </p>

            <div className="mt-3 space-y-2 text-xs">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-2.5">
                <div className="flex justify-between font-bold text-emerald-950">
                  <span>1. True Net Profit</span>
                  <span className="font-mono-num">40 pts (+2 bonus)</span>
                </div>
                <p className="mt-0.5 text-[11px] text-emerald-900">
                  Gross Margin minus Operating Friction and Goodwill Penalties. Match/beat the Bot = 40 pts (+2 bonus if ≥10% ahead); ₹0 break-even = 15 pts.
                </p>
              </div>

              <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-2.5">
                <div className="flex justify-between font-bold text-indigo-950">
                  <span>2. Volume Fill Rate (%)</span>
                  <span className="font-mono-num">30 pts</span>
                </div>
                <p className="mt-0.5 text-[11px] text-indigo-900">
                  Share of customer demand fulfilled on time. ≥96% = 30 pts; 90% = 20 pts; 80% = 10 pts; &lt;70% = 0 pts.
                </p>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-2.5">
                <div className="flex justify-between font-bold text-amber-950">
                  <span>3. Operating Friction Cost Efficiency</span>
                  <span className="font-mono-num">20 pts</span>
                </div>
                <p className="mt-0.5 text-[11px] text-amber-900">
                  Sum of Holding + Standard Order Fees + Air Surcharges + Backlog SLA Penalties. ≤ Bot&apos;s cost earns full 20 pts.
                </p>
              </div>

              <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-2.5">
                <div className="flex justify-between font-bold text-sky-950">
                  <span>4. Annualized Inventory Turns</span>
                  <span className="font-mono-num">10 pts</span>
                </div>
                <p className="mt-0.5 text-[11px] text-sky-900">
                  Annualized COGS ÷ Average Inventory Value. Optimal band is <strong>5.5x – 8.5x</strong> (10 pts); hoarding (&lt;3.5x) or thin stock (&gt;11x) lowers points.
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
            <span className="flex items-center gap-1.5 font-bold text-slate-800">
              <Layers className="h-3.5 w-3.5 text-indigo-600" />
              Pipeline Notation:
            </span>
            <strong>M+0</strong> = Arriving start of this month • <strong>M+1</strong> = Arriving next month • <strong>M+2 / M+3 / M+4</strong> = Arriving in 2, 3, or 4 months.
          </div>
        </div>
      </div>

      {/* 36-Month Demand Explorer (Only 36M Data) */}
      <HistoricalExplorer scenario={scenario} compact />

      {/* Opening Buffer & Free First Air Freight Order */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <PackageCheck className="h-5 w-5 text-emerald-600" />
              Opening Stock Buffer (1.5–2 Months) &amp; Free Pre-Game Air Freight
            </h2>
            <p className="text-xs text-slate-600">
              You start with <strong>1.5–2 months of inventory on hand</strong> plus scheduled <strong>M+0 (Month 1)</strong> and <strong>M+1 (Month 2)</strong> arrivals. Your <strong>first Air Freight order placed here is FREE of air surcharge (₹0)</strong>!
            </p>
          </div>
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
            First Air Order: ₹0 Surcharge
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          {SKU_IDS.map((sku) => {
            const cfg = SKU_CONFIGS[sku];
            const open = scenario.openingState[sku];
            const airQty = openingAir[sku] || 0;

            return (
              <div
                key={sku}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
              >
                <div>
                  <div className="text-sm font-extrabold text-slate-900">
                    {cfg.name} — {cfg.itemName}
                  </div>
                  <div className="text-[11px] font-medium text-slate-500">
                    {cfg.transportModeLabel}
                  </div>

                  {/* Opening On-Hand & Pipeline */}
                  <div className="mt-2.5 grid grid-cols-3 gap-2 text-center text-xs tabular-nums">
                    <div className="rounded-lg bg-slate-900 px-2 py-1.5 text-white">
                      <div className="text-[9px] uppercase text-slate-400">On Hand</div>
                      <div className="font-mono-num font-bold">{formatUnits(open.onHand)}</div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-white px-2 py-1.5">
                      <div className="text-[9px] uppercase text-slate-500">M+0 (Mo 1)</div>
                      <div className="font-mono-num font-bold text-emerald-700">
                        +{formatUnits(open.pipeline[0])}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-white px-2 py-1.5">
                      <div className="text-[9px] uppercase text-slate-500">M+1 (Mo 2)</div>
                      <div className="font-mono-num font-bold text-slate-700">
                        +{formatUnits(open.pipeline[1])}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-3 border-t border-slate-200 pt-2.5">
                  {cfg.airFreightAllowed ? (
                    <div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1 font-semibold text-slate-700">
                          <Plane className="h-3.5 w-3.5 text-emerald-600" />
                          First Air Order (Arrives Day 1)
                        </span>
                        <span className="font-mono-num text-[11px] font-bold text-emerald-700">
                          ₹0 Surcharge
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center gap-2">
                        <input
                          type="number"
                          min={0}
                          step={1}
                          value={airQty === 0 ? '' : airQty}
                          placeholder="0"
                          onChange={(e) =>
                            onOpeningAirChange(
                              sku,
                              Math.max(0, Math.floor(Number(e.target.value) || 0))
                            )
                          }
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono-num text-sm font-bold outline-none focus:border-emerald-500"
                        />
                        {airQty > 0 && (
                          <button
                            type="button"
                            onClick={() => onOpeningAirChange(sku, 0)}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                      <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
                        Month 1 Start Stock: {formatUnits(open.onHand + airQty)} units
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between rounded-lg bg-rose-50 px-2.5 py-2 text-[11px] font-semibold text-rose-700">
                      <span className="flex items-center gap-1">
                        <Ban className="h-3.5 w-3.5" />
                        Exceeds Air Cargo Weight Limit
                      </span>
                      <span>Heavy Rail Only</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Previous Attempts on this seed (if any) */}
        {attempts.length > 0 && (
          <div className="mt-4 border-t border-slate-100 pt-3">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <History className="h-3.5 w-3.5 text-indigo-600" />
              <span>Previous Attempts on Seed {seed}</span>
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {attempts.slice(0, 6).map((a, idx) => (
                <div
                  key={a.id}
                  className="min-w-[205px] shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] tabular-nums"
                >
                  <div className="flex items-center justify-between font-bold text-slate-800">
                    <span>Attempt #{attempts.length - idx}</span>
                    <span className="rounded bg-slate-900 px-1.5 py-0.5 font-mono-num text-[10px] text-white">
                      {a.compositeScore}/100
                    </span>
                  </div>
                  <div className="mt-0.5 font-mono-num font-bold text-emerald-700">
                    Profit: {formatINRCompact(a.netProfit)}
                  </div>
                  <div className="text-slate-600">
                    Friction: <strong className="font-mono-num text-amber-700">{formatINRCompact(a.operatingFrictionCost)}</strong> • Fill {a.fillRatePct.toFixed(1)}%
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onStartGame}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700 cursor-pointer"
          >
            <span>Lock Opening Plan &amp; Start Month 1</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <WalkthroughModal
        open={walkthroughOpen}
        onClose={() => setWalkthroughOpen(false)}
      />

      <LeaderboardModal
        open={leaderboardOpen}
        onClose={() => setLeaderboardOpen(false)}
        currentSeed={seed}
        currentHorizon={horizon}
      />
    </div>
  );
};
