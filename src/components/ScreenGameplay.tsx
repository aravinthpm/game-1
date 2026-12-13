import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Ban,
  BookOpen,
  ClipboardPaste,
  History,
  Layers,
  MousePointerClick,
  Plane,
  Ship,
  Sparkles,
  Table2,
  Trophy,
  X,
} from 'lucide-react';
import { getTurnCalendarInfo } from '../engine/bot';
import { SKU_CONFIGS, SKU_IDS, type SkuId } from '../engine/constants';
import type { ScenarioData, SimulationState, TurnOrders } from '../engine/types';
import { formatINR, formatINRCompact, formatUnits } from '../utils/formatters';
import { ExploreMoreMenu } from './ExploreMoreMenu';
import { HistoryModal } from './HistoryModal';
import { LeaderboardModal } from './LeaderboardModal';
import { SkuPlanningModal } from './SkuPlanningModal';
import { ThemeToggle } from './ThemeToggle';
import { TurnLedgerTable } from './TurnLedgerTable';
import { WalkthroughModal } from './WalkthroughModal';

interface ScreenGameplayProps {
  state: SimulationState;
  scenario: ScenarioData;
  onSubmitTurn: (orders: TurnOrders) => void;
  onResetToSetup: () => void;
}

const EMPTY_ORDERS: TurnOrders = {
  A: { standardQty: 0, airQty: 0 },
  B: { standardQty: 0, airQty: 0 },
  C: { standardQty: 0, airQty: 0 },
};

export const ScreenGameplay: React.FC<ScreenGameplayProps> = ({
  state,
  scenario,
  onSubmitTurn,
  onResetToSetup,
}) => {
  const [orders, setOrders] = useState<TurnOrders>(EMPTY_ORDERS);
  const [activeModalSku, setActiveModalSku] = useState<SkuId | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [ledgerOpen, setLedgerOpen] = useState(false);
  const [walkthroughOpen, setWalkthroughOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pasteError, setPasteError] = useState<string | null>(null);

  const cal = getTurnCalendarInfo(state.currentMonth);
  const lastLog = state.logs[state.logs.length - 1] ?? null;

  const setSkuOrder = (sku: SkuId, field: 'standardQty' | 'airQty', val: number) => {
    const clean = Math.max(0, Math.floor(Number.isFinite(val) ? val : 0));
    setOrders((prev) => ({
      ...prev,
      [sku]: {
        ...prev[sku],
        [field]: sku === 'C' && field === 'airQty' ? 0 : clean,
      },
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmitTurn(orders);
    setOrders(EMPTY_ORDERS);
  };

  const handleApplyPaste = () => {
    const nums = pasteText
      .trim()
      .split(/[\t,\s;]+/)
      .map((s) => Number(s))
      .filter((n) => Number.isFinite(n) && n >= 0);

    if (nums.length === 3) {
      setOrders({
        A: { standardQty: Math.floor(nums[0]), airQty: 0 },
        B: { standardQty: Math.floor(nums[1]), airQty: 0 },
        C: { standardQty: Math.floor(nums[2]), airQty: 0 },
      });
      setPasteText('');
      setPasteError(null);
      setShowPasteBox(false);
    } else if (nums.length >= 5) {
      setOrders({
        A: { standardQty: Math.floor(nums[0]), airQty: Math.floor(nums[1]) },
        B: { standardQty: Math.floor(nums[2]), airQty: Math.floor(nums[3]) },
        C: { standardQty: Math.floor(nums[4]), airQty: 0 },
      });
      setPasteText('');
      setPasteError(null);
      setShowPasteBox(false);
    } else {
      setPasteError(
        'Paste 3 numbers (A, B, C) or 5 numbers (A_std, A_air, B_std, B_air, C_std).'
      );
    }
  };

  const totalOrderOutlay = useMemo(() => {
    let fee = 0;
    for (const sku of SKU_IDS) {
      const cfg = SKU_CONFIGS[sku];
      const o = orders[sku];
      if (o.standardQty > 0) fee += cfg.standardOrderFee;
      if (o.airQty > 0 && cfg.airFreightAllowed) fee += o.airQty * cfg.airFreightSurcharge;
    }
    return fee;
  }, [orders]);

  return (
    <div className="min-h-screen bg-slate-50 pb-6">
      {/* 1. FIXED STICKY TOP KPI HEADER */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 px-3 py-2.5 shadow-xs backdrop-blur-sm sm:px-5">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          {/* Month & Seed */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onResetToSetup}
              title="Back to Month 0 Setup"
              className="rounded-xl border border-slate-200 p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-slate-900 px-2.5 py-0.5 font-mono-num text-xs font-extrabold text-white">
                  Month {state.currentMonth} / {state.horizon}
                </span>
                <span className="text-sm font-extrabold text-slate-900">
                  {cal.fullLabel}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-2">
                <div className="h-1.5 w-36 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-indigo-600 transition-all duration-300"
                    style={{ width: `${(state.currentMonth / state.horizon) * 100}%` }}
                  />
                </div>
                <span className="text-[11px] font-medium text-slate-500">
                  {state.playerName} • {state.seed}
                </span>
              </div>
            </div>
          </div>

          {/* Fixed 5 Overall KPIs */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            <div className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Net Profit
              </div>
              <div
                className={`font-mono-num text-sm font-extrabold ${
                  state.cumulative.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                {formatINR(state.cumulative.netProfit)}
              </div>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Missed Sales
              </div>
              <div
                className={`font-mono-num text-sm font-extrabold ${
                  state.cumulative.missedSalesRevenue > 0
                    ? 'text-rose-600'
                    : 'text-slate-700'
                }`}
              >
                {formatINRCompact(state.cumulative.missedSalesRevenue)}
              </div>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Fill Rate
              </div>
              <div
                className={`font-mono-num text-sm font-extrabold ${
                  state.cumulative.fillRatePct >= 95
                    ? 'text-emerald-700'
                    : state.cumulative.fillRatePct >= 85
                    ? 'text-amber-600'
                    : 'text-rose-600'
                }`}
              >
                {state.cumulative.fillRatePct.toFixed(1)}%
              </div>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Friction Cost
              </div>
              <div className="font-mono-num text-sm font-extrabold text-amber-700">
                {formatINRCompact(state.cumulative.operatingFrictionCost)}
              </div>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Inv. Turns
              </div>
              <div className="font-mono-num text-sm font-extrabold text-indigo-700">
                {state.cumulative.annualizedTurns.toFixed(2)}x
              </div>
            </div>
          </div>

          {/* Persistent History, Overall Table & Walkthrough Buttons */}
          <div className="flex flex-wrap items-center gap-1.5">
            <ThemeToggle tone="light" />
            <ExploreMoreMenu tone="light" />
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
            >
              <History className="h-3.5 w-3.5" />
              <span>36M History</span>
            </button>
            <button
              type="button"
              onClick={() => setLedgerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <Table2 className="h-3.5 w-3.5" />
              <span>Overall Table ({state.logs.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setLeaderboardOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100 cursor-pointer"
              title="Seed-Wise & Overall Leaderboard"
            >
              <Trophy className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setWalkthroughOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
              title="Demo Walkthrough & Scoring Rules"
            >
              <BookOpen className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-4 px-3 pt-4 sm:px-5">
        {/* 2. Pipeline Definition + Turn Result Banner */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs shadow-xs">
          <div className="flex items-center gap-2 text-slate-700">
            <Layers className="h-4 w-4 shrink-0 text-indigo-600" />
            <span>
              <strong>Pipeline Guide:</strong> <strong>M+0</strong> arrives start of this month •{' '}
              <strong>M+1</strong> arrives next month • <strong>M+2 / M+3 / M+4</strong> arrive in 2, 3, or 4 months.
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 font-semibold text-indigo-700">
            <MousePointerClick className="h-3.5 w-3.5" />
            Click any SKU card to open its 3-Year Historical &amp; Order Sheet
          </span>
        </div>

        {lastLog ? (
          <div
            key={lastLog.turnNumber}
            className="animate-pulse-once flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs shadow-xs"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-extrabold text-slate-900">
                {lastLog.calendarLabel} Result:
              </span>
              <span
                className={`font-mono-num font-extrabold ${
                  lastLog.totals.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                {lastLog.totals.netProfit >= 0 ? '+' : ''}
                {formatINR(lastLog.totals.netProfit)} Net
              </span>
              <span className="text-slate-300">|</span>
              {SKU_IDS.map((sku) => {
                const sLog = lastLog.bySku[sku];
                const ev = sLog.event;
                const pillCls =
                  ev.kind === 'fulfilled'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : ev.kind === 'air_saved'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : ev.kind === 'zero_demand'
                    ? 'bg-slate-100 text-slate-600 border-slate-200'
                    : 'bg-rose-50 text-rose-700 border-rose-200';
                return (
                  <span
                    key={sku}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${pillCls}`}
                  >
                    <strong>{sku}</strong> (Dem {formatUnits(sLog.newDemand)} / Sold{' '}
                    {formatUnits(sLog.fulfilledUnits)}): {ev.label}
                  </span>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-2.5 text-xs text-indigo-900">
            <Sparkles className="h-4 w-4 shrink-0 text-indigo-600" />
            <span>
              <strong>Month 1 Ready ({cal.fullLabel}):</strong>
              {state.openingAirFreight.A > 0 || state.openingAirFreight.B > 0
                ? ` Your free Opening Air order arrived (+${state.openingAirFreight.A} SKU A, +${state.openingAirFreight.B} SKU B added to On Hand).`
                : ' Starting buffer (1.5–2 months stock) and inherited M+0/M+1 shipments are loaded.'}{' '}
              Click any SKU below to inspect its 3-Year monthly matrix and place orders.
            </span>
          </div>
        )}

        {/* 3. 3 Clean Clickable SKU Cards */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {SKU_IDS.map((sku) => {
              const cfg = SKU_CONFIGS[sku];
              const rt = state.skus[sku];
              const order = orders[sku];

              const inTransitTotal = rt.pipeline.reduce((a, b) => a + b, 0);
              const availableNow = rt.onHand + (rt.pipeline[0] ?? 0);
              const inventoryPosition = rt.onHand + inTransitTotal - rt.backlog;
              const baselineRate = Math.max(0.5, scenario.avg36[sku]);
              const monthsCover = availableNow / baselineRate;

              const badgeCls =
                sku === 'A'
                  ? 'bg-emerald-600 text-white'
                  : sku === 'B'
                  ? 'bg-amber-600 text-white'
                  : 'bg-indigo-600 text-white';

              const borderCls =
                rt.backlog > 0
                  ? 'border-rose-300 ring-1 ring-rose-200'
                  : order.standardQty + order.airQty > 0
                  ? 'border-indigo-300'
                  : 'border-slate-200';

              return (
                <section
                  key={sku}
                  className={`flex flex-col justify-between rounded-2xl border ${borderCls} bg-white shadow-xs transition hover:shadow-md`}
                >
                  {/* Clickable Top Region -> Opens 3-Year Historical & Ordering Modal */}
                  <div
                    onClick={() => setActiveModalSku(sku)}
                    className="cursor-pointer space-y-3 p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className={`rounded-lg px-2 py-0.5 text-xs font-extrabold ${badgeCls}`}>
                            {cfg.name}
                          </span>
                          <span className="text-xs font-bold text-slate-500">
                            {cfg.persona}
                          </span>
                        </div>
                        <h3 className="mt-1 text-base font-extrabold text-slate-900">
                          {cfg.itemName}
                        </h3>
                        <p className="text-[11px] font-medium text-slate-500">
                          {cfg.transportModeLabel}
                          {cfg.airFreightAllowed ? ' • 1 month by Air' : ' • No Air Freight'}
                        </p>
                      </div>

                      <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700 border border-indigo-200">
                        <MousePointerClick className="h-3 w-3" />
                        Open Sheet
                      </span>
                    </div>

                    {/* Stock, Cover & Backlog Summary */}
                    <div className="grid grid-cols-3 gap-2 text-center text-xs tabular-nums">
                      <div className="rounded-xl bg-slate-900 p-2 text-white">
                        <div className="text-[9px] font-bold uppercase text-slate-400">
                          On Hand
                        </div>
                        <div className="font-mono-num text-base font-extrabold">
                          {formatUnits(rt.onHand)}
                        </div>
                      </div>

                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-2">
                        <div className="text-[9px] font-bold uppercase text-slate-500">
                          Months Cover
                        </div>
                        <div className="font-mono-num text-base font-extrabold text-emerald-700">
                          {monthsCover.toFixed(1)} mo
                        </div>
                      </div>

                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-2">
                        <div className="text-[9px] font-bold uppercase text-slate-500">
                          {cfg.stockoutMode === 'lost_sale' ? 'Last Sold' : 'Backlog'}
                        </div>
                        <div
                          className={`font-mono-num text-base font-extrabold ${
                            rt.backlog > 0 ? 'text-rose-600' : 'text-slate-800'
                          }`}
                        >
                          {cfg.stockoutMode === 'lost_sale'
                            ? formatUnits(rt.lastFulfilled)
                            : formatUnits(rt.backlog)}
                        </div>
                      </div>
                    </div>

                    {/* Clear M+0, M+1, M+2... Pipeline */}
                    <div>
                      <div className="mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        <span>Inbound Pipeline</span>
                        <span className="font-mono-num text-slate-700">
                          Inv. Position: {formatUnits(inventoryPosition)} u
                        </span>
                      </div>
                      <div className="flex gap-1.5">
                        {rt.pipeline.map((qty, idx) => {
                          const arrTurn = state.currentMonth + idx;
                          const arrCal = getTurnCalendarInfo(arrTurn);
                          return (
                            <div
                              key={idx}
                              className={`flex-1 rounded-lg border px-1.5 py-1.5 text-center tabular-nums ${
                                idx === 0 && qty > 0
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                                  : qty > 0
                                  ? 'border-sky-200 bg-sky-50 text-sky-900'
                                  : 'border-slate-200 bg-slate-50 text-slate-400'
                              }`}
                            >
                              <div className="text-[9px] font-extrabold">M+{idx}</div>
                              <div className="font-mono-num text-xs font-extrabold">
                                {formatUnits(qty)}
                              </div>
                              <div className="truncate text-[9px] opacity-80">
                                {arrCal.label}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Quick Inline Order Footer (Direct Step=1 Inputs + Modal Trigger) */}
                  <div className="space-y-2 rounded-b-2xl border-t border-slate-100 bg-slate-50/90 p-3.5">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 flex items-center gap-1 text-[10px] font-bold uppercase text-slate-600">
                          <Ship className="h-3 w-3 text-slate-500" />
                          Std ({cfg.standardLeadTime}m)
                        </label>
                        <input
                          type="number"
                          min={0}
                          step={1}
                          value={order.standardQty === 0 ? '' : order.standardQty}
                          placeholder="0"
                          onChange={(e) =>
                            setSkuOrder(sku, 'standardQty', Number(e.target.value))
                          }
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono-num text-sm font-bold text-slate-900 outline-none focus:border-indigo-500"
                        />
                      </div>

                      <div>
                        <label className="mb-1 flex items-center gap-1 text-[10px] font-bold uppercase text-amber-800">
                          <Plane className="h-3 w-3 text-amber-600" />
                          Air (1m)
                        </label>
                        {cfg.airFreightAllowed ? (
                          <input
                            type="number"
                            min={0}
                            step={1}
                            value={order.airQty === 0 ? '' : order.airQty}
                            placeholder="0"
                            onChange={(e) =>
                              setSkuOrder(sku, 'airQty', Number(e.target.value))
                            }
                            className="w-full rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 font-mono-num text-sm font-bold text-slate-900 outline-none focus:border-amber-500"
                          />
                        ) : (
                          <div className="flex h-[34px] items-center justify-center rounded-lg border border-rose-200 bg-rose-50 px-2 text-[10px] font-bold text-rose-700">
                            <Ban className="mr-1 h-3 w-3" />
                            Disabled
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveModalSku(sku)}
                      className="w-full rounded-xl border border-indigo-200 bg-white py-1.5 text-xs font-bold text-indigo-700 transition hover:bg-indigo-50 cursor-pointer"
                    >
                      View 3-Year Table &amp; Order SKU {sku} →
                    </button>
                  </div>
                </section>
              );
            })}
          </div>

          {/* Paste Excel Row Helper */}
          {showPasteBox && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-indigo-900">
                  Paste Order Row from Excel (A, B, C standard or A_std, A_air, B_std, B_air, C_std):
                </span>
                <button
                  type="button"
                  onClick={() => setShowPasteBox(false)}
                  className="text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <input
                  type="text"
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  placeholder="e.g. 600  120  6"
                  className="min-w-[240px] flex-1 rounded-lg border border-indigo-200 bg-white px-3 py-1.5 font-mono-num text-xs outline-none focus:border-indigo-500"
                />
                <button
                  type="button"
                  onClick={handleApplyPaste}
                  className="rounded-lg bg-indigo-600 px-3 py-1.5 font-bold text-white hover:bg-indigo-700 cursor-pointer"
                >
                  Apply
                </button>
              </div>
              {pasteError && (
                <p className="mt-1 flex items-center gap-1 font-medium text-rose-600">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {pasteError}
                </p>
              )}
            </div>
          )}

          {/* Submit Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <button
                type="button"
                onClick={() => setShowPasteBox((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <ClipboardPaste className="h-3.5 w-3.5 text-indigo-600" />
                <span>Paste Excel Row</span>
              </button>
              <span className="text-slate-500 tabular-nums">
                Current Order Fees + Air Surcharges:{' '}
                <strong className="font-mono-num text-amber-700">
                  {formatINR(totalOrderOutlay)}
                </strong>
              </span>
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-indigo-700 active:scale-[0.99] cursor-pointer"
            >
              <span>
                {state.currentMonth === state.horizon
                  ? `Submit Final Month (${state.currentMonth}/${state.horizon}) & View Scorecard`
                  : `Submit Orders & Advance to Month ${state.currentMonth + 1}`}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>
      </main>

      {/* Modals */}
      <SkuPlanningModal
        sku={activeModalSku}
        onClose={() => setActiveModalSku(null)}
        onSwitchSku={(nextSku) => setActiveModalSku(nextSku)}
        state={state}
        scenario={scenario}
        order={activeModalSku ? orders[activeModalSku] : { standardQty: 0, airQty: 0 }}
        onChangeOrder={setSkuOrder}
      />

      <HistoryModal
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        scenario={scenario}
      />

      <WalkthroughModal
        open={walkthroughOpen}
        onClose={() => setWalkthroughOpen(false)}
      />

      <LeaderboardModal
        open={leaderboardOpen}
        onClose={() => setLeaderboardOpen(false)}
        currentSeed={state.seed}
        currentHorizon={state.horizon}
      />

      {ledgerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setLedgerOpen(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-6xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold text-slate-900">
                Overall Turn Ledger &amp; Copyable Table ({state.playerName} • {state.seed})
              </h2>
              <button
                type="button"
                onClick={() => setLedgerOpen(false)}
                className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <TurnLedgerTable logs={state.logs} seed={state.seed} maxHeightClass="max-h-[65vh]" />
          </div>
        </div>
      )}
    </div>
  );
};
