import React, { useMemo } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Ban,
  Check,
  Layers,
  Plane,
  Ship,
  X,
} from 'lucide-react';
import { getTurnCalendarInfo } from '../engine/bot';
import { MONTH_NAMES, SKU_CONFIGS, SKU_IDS, type SkuId } from '../engine/constants';
import type {
  ScenarioData,
  SimulationState,
  SkuOrderInput,
} from '../engine/types';
import { formatINR, formatUnits } from '../utils/formatters';
import { CopyTableButton } from './CopyTableButton';

interface SkuPlanningModalProps {
  sku: SkuId | null;
  onClose: () => void;
  onSwitchSku: (sku: SkuId) => void;
  state: SimulationState;
  scenario: ScenarioData;
  order: SkuOrderInput;
  onChangeOrder: (sku: SkuId, field: 'standardQty' | 'airQty', value: number) => void;
}

export const SkuPlanningModal: React.FC<SkuPlanningModalProps> = ({
  sku,
  onClose,
  onSwitchSku,
  state,
  scenario,
  order,
  onChangeOrder,
}) => {
  const cfg = sku ? SKU_CONFIGS[sku] : null;
  const rt = sku ? state.skus[sku] : null;

  const stdArrivalTurn = cfg ? state.currentMonth + cfg.standardLeadTime : 0;
  const airArrivalTurn = state.currentMonth + 1;

  // Map future turn numbers -> existing pipeline arrivals + live draft arrivals
  const scheduledArrivalByTurn = useMemo(() => {
    const map = new Map<
      number,
      { existing: number; draftStd: number; draftAir: number }
    >();
    if (!rt || !cfg) return map;

    rt.pipeline.forEach((qty, offset) => {
      const targetTurn = state.currentMonth + offset;
      map.set(targetTurn, { existing: qty, draftStd: 0, draftAir: 0 });
    });

    if (order.standardQty > 0) {
      const prev = map.get(stdArrivalTurn) ?? {
        existing: 0,
        draftStd: 0,
        draftAir: 0,
      };
      map.set(stdArrivalTurn, { ...prev, draftStd: order.standardQty });
    }
    if (cfg.airFreightAllowed && order.airQty > 0) {
      const prev = map.get(airArrivalTurn) ?? {
        existing: 0,
        draftStd: 0,
        draftAir: 0,
      };
      map.set(airArrivalTurn, { ...prev, draftAir: order.airQty });
    }
    return map;
  }, [rt, cfg, state.currentMonth, order, stdArrivalTurn, airArrivalTurn]);

  const matrixRows = useMemo(() => {
    if (!sku) return [];

    return MONTH_NAMES.map((monthName, mIdx) => {
      const h1 = scenario.history36.find(
        (p) => p.yearNumber === 3 && p.monthOfYear === mIdx
      );
      const h2 = scenario.history36.find(
        (p) => p.yearNumber === 4 && p.monthOfYear === mIdx
      );
      const h3 = scenario.history36.find(
        (p) => p.yearNumber === 5 && p.monthOfYear === mIdx
      );

      const turnY4 = mIdx + 1; // 1..12
      const turnY5 = mIdx + 13; // 13..24

      const logY4 = state.logs.find((l) => l.turnNumber === turnY4)?.bySku[sku] ?? null;
      const logY5 = state.logs.find((l) => l.turnNumber === turnY5)?.bySku[sku] ?? null;

      return {
        monthIndex: mIdx,
        monthName,
        y1Demand: h1 ? h1.demand[sku] : 0,
        y2Demand: h2 ? h2.demand[sku] : 0,
        y3Demand: h3 ? h3.demand[sku] : 0,
        turnY4,
        turnY5,
        logY4,
        logY5,
        isCurrentY4: state.currentMonth === turnY4,
        isCurrentY5: state.currentMonth === turnY5,
      };
    });
  }, [sku, scenario.history36, state.logs, state.currentMonth]);

  if (!sku || !cfg || !rt) return null;

  const inTransitTotal = rt.pipeline.reduce((a, b) => a + b, 0);
  const availableThisMonth = rt.onHand + (rt.pipeline[0] ?? 0);
  const inventoryPosition = rt.onHand + inTransitTotal - rt.backlog;
  const baselineRate = Math.max(0.5, scenario.avg36[sku]);
  const monthsCoverOnHand = rt.onHand / baselineRate;
  const monthsCoverAvail = availableThisMonth / baselineRate;

  const stdPastHorizon = stdArrivalTurn > state.horizon;
  const airPastHorizon = airArrivalTurn > state.horizon;

  const skuIdx = SKU_IDS.indexOf(sku);
  const prevSku = SKU_IDS[(skuIdx + 2) % 3];
  const nextSku = SKU_IDS[(skuIdx + 1) % 3];

  // Pure numeric 3-year historical copy for Excel/Python modeling
  const modelHeaders = ['Month', 'Year 1', 'Year 2', 'Year 3'];
  const modelRows = matrixRows.map((r) => [
    r.monthName,
    r.y1Demand,
    r.y2Demand,
    r.y3Demand,
  ]);

  const badgeCls =
    sku === 'A'
      ? 'bg-emerald-600 text-white'
      : sku === 'B'
      ? 'bg-amber-600 text-white'
      : 'bg-indigo-600 text-white';

  const renderActiveYearColumn = (
    turnNum: number,
    log: (typeof matrixRows)[number]['logY4'],
    isCurrent: boolean
  ) => {
    const arrivalInfo = scheduledArrivalByTurn.get(turnNum);
    const hasDraftArrival =
      arrivalInfo && (arrivalInfo.draftStd > 0 || arrivalInfo.draftAir > 0);

    if (log) {
      return (
        <div className="space-y-0.5 text-[11px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              Dem: <strong className="font-mono-num">{formatUnits(log.newDemand)}</strong> | Sold:{' '}
              <strong className="font-mono-num text-emerald-700">
                {formatUnits(log.fulfilledUnits)}
              </strong>
              {log.lostSaleUnits > 0 && (
                <span className="ml-1 font-bold text-rose-600">
                  (Lost {log.lostSaleUnits})
                </span>
              )}
              {log.endingBacklog > 0 && (
                <span className="ml-1 font-bold text-rose-600">
                  (Bklg {log.endingBacklog})
                </span>
              )}
            </span>
            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono-num text-[10px] font-semibold text-slate-700">
              Arrived: +{formatUnits(log.arrivedUnits)}
            </span>
          </div>
          <div className="text-[10px] text-slate-500 font-mono-num">
            Order Placed: Std {log.standardOrderPlaced}
            {log.airOrderPlaced > 0 ? ` • Air ${log.airOrderPlaced}` : ''}
          </div>
        </div>
      );
    }

    if (isCurrent) {
      return (
        <div className="space-y-1.5 py-0.5">
          {/* Show Pre-filled Arrival separately from New Order inputs! */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-900 border border-emerald-200">
            <span>
              Arriving This Month (M+0 Pre-filled): +{formatUnits(arrivalInfo?.existing ?? 0)} u
            </span>
            <span className="text-indigo-700">
              Orders placed below arrive in future months ↓
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1">
              <Ship className="h-3.5 w-3.5 text-indigo-600" />
              <span className="text-[11px] font-bold text-slate-700">
                Order ({cfg.standardLeadTime}m):
              </span>
              <input
                type="number"
                min={0}
                step={1}
                value={order.standardQty === 0 ? '' : order.standardQty}
                placeholder="0"
                autoFocus
                onChange={(e) =>
                  onChangeOrder(sku, 'standardQty', Number(e.target.value))
                }
                className="w-24 rounded-lg border-2 border-indigo-400 bg-white px-2 py-1 font-mono-num text-sm font-extrabold text-slate-900 outline-none focus:border-indigo-600"
              />
            </div>

            {cfg.airFreightAllowed ? (
              <div className="flex items-center gap-1">
                <Plane className="h-3.5 w-3.5 text-amber-600" />
                <span className="text-[11px] font-bold text-amber-800">Air (1m):</span>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={order.airQty === 0 ? '' : order.airQty}
                  placeholder="0"
                  onChange={(e) =>
                    onChangeOrder(sku, 'airQty', Number(e.target.value))
                  }
                  className="w-24 rounded-lg border-2 border-amber-400 bg-white px-2 py-1 font-mono-num text-sm font-extrabold text-slate-900 outline-none focus:border-amber-600"
                />
              </div>
            ) : (
              <span className="inline-flex items-center gap-1 rounded bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                <Ban className="h-3 w-3" />
                No Air Freight
              </span>
            )}
          </div>
        </div>
      );
    }

    // Future month row: clearly show existing pipeline + live draft arrival!
    if (arrivalInfo && (arrivalInfo.existing > 0 || hasDraftArrival)) {
      return (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono-num">
          {arrivalInfo.existing > 0 && (
            <span className="rounded bg-sky-50 px-2 py-0.5 font-bold text-sky-800 border border-sky-200">
              In Pipeline: +{formatUnits(arrivalInfo.existing)}
            </span>
          )}
          {arrivalInfo.draftStd > 0 && (
            <span className="rounded bg-indigo-100 px-2 py-0.5 font-extrabold text-indigo-800 border border-indigo-300">
              +Draft Std: {formatUnits(arrivalInfo.draftStd)}
            </span>
          )}
          {arrivalInfo.draftAir > 0 && (
            <span className="rounded bg-amber-100 px-2 py-0.5 font-extrabold text-amber-900 border border-amber-300">
              +Draft Air: {formatUnits(arrivalInfo.draftAir)}
            </span>
          )}
        </div>
      );
    }

    return <span className="text-slate-300">—</span>;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-xs sm:p-5"
      onClick={onClose}
    >
      <div
        className="flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-900 px-5 py-3.5 text-white">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className={`rounded-lg px-2.5 py-1 text-xs font-extrabold ${badgeCls}`}>
              {cfg.name}
            </span>
            <div>
              <h2 className="text-base font-extrabold leading-tight">
                {cfg.itemName}{' '}
                <span className="text-xs font-medium text-slate-300">
                  ({cfg.persona})
                </span>
              </h2>
              <p className="text-xs text-slate-300">
                Lead Time: <strong className="text-white">{cfg.transportModeLabel}</strong>
                {cfg.airFreightAllowed
                  ? ' | Air Freight: 1 month by Air'
                  : ' | Air Freight: Prohibited (Exceeds Weight Limit)'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {SKU_IDS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onSwitchSku(s)}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                  s === sku
                    ? 'bg-white text-slate-900'
                    : 'bg-white/10 text-slate-200 hover:bg-white/20'
                }`}
              >
                SKU {s}
              </button>
            ))}
            <button
              type="button"
              onClick={onClose}
              className="ml-2 rounded-lg bg-white/10 p-1.5 text-slate-200 hover:bg-white/20 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Modal Content */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {/* Stock, Months Cover & Economics */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            <div className="rounded-xl border border-slate-200 bg-slate-900 p-3 text-white tabular-nums">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                In Stock (On Hand)
              </div>
              <div className="mt-0.5 font-mono-num text-xl font-extrabold">
                {formatUnits(rt.onHand)} u
              </div>
              <div className="text-[11px] text-slate-300">
                {monthsCoverOnHand.toFixed(1)} months cover
              </div>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 tabular-nums">
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                Ready This Month
              </div>
              <div className="mt-0.5 font-mono-num text-xl font-extrabold text-emerald-900">
                {formatUnits(availableThisMonth)} u
              </div>
              <div className="text-[11px] text-emerald-700">
                {monthsCoverAvail.toFixed(1)} mo cover (OH + M+0)
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 tabular-nums">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Total In Transit
              </div>
              <div className="mt-0.5 font-mono-num text-xl font-extrabold text-slate-900">
                {formatUnits(inTransitTotal)} u
              </div>
              <div className="text-[11px] text-slate-500">
                Inv. Position: {formatUnits(inventoryPosition)} u
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 tabular-nums">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Active Backlog
              </div>
              <div
                className={`mt-0.5 font-mono-num text-xl font-extrabold ${
                  rt.backlog > 0 ? 'text-rose-600' : 'text-slate-700'
                }`}
              >
                {formatUnits(rt.backlog)} u
              </div>
              <div className="text-[11px] text-slate-500">
                {cfg.stockoutMode === 'lost_sale'
                  ? `Lost Sale (-${formatINR(cfg.goodwillPenaltyPerUnit)} GW)`
                  : `SLA Penalty ${formatINR(cfg.backlogPenaltyPerUnit)}/u/m`}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 tabular-nums">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Unit Economics
              </div>
              <div className="mt-0.5 font-mono-num text-sm font-extrabold text-slate-900">
                Margin {formatINR(cfg.baseMargin)}/u
              </div>
              <div className="text-[11px] text-slate-600">
                Order Fee {formatINR(cfg.standardOrderFee)} • Hold {formatINR(cfg.holdingCostPerUnit)}/m
              </div>
            </div>
          </div>

          {/* Pipeline Strip */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-1.5 font-bold text-slate-800">
                <Layers className="h-4 w-4 text-indigo-600" />
                Current Inbound Transit Schedule (Pre-filled &amp; Prior Orders)
              </span>
              <span className="text-[11px] text-slate-500">
                <strong>M+0</strong> arrives start of this month • Orders placed now enter future months below
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {rt.pipeline.map((qty, idx) => {
                const arrTurn = state.currentMonth + idx;
                const arrCal = getTurnCalendarInfo(arrTurn);
                return (
                  <div
                    key={idx}
                    className={`rounded-xl border p-2 text-center tabular-nums ${
                      idx === 0 && qty > 0
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                        : qty > 0
                        ? 'border-sky-300 bg-sky-50 text-sky-900'
                        : 'border-slate-200 bg-white text-slate-500'
                    }`}
                  >
                    <div className="text-[10px] font-extrabold">
                      M+{idx} ({idx === 0 ? 'This Month' : idx === 1 ? 'Next Month' : `In ${idx} Mos`})
                    </div>
                    <div className="font-mono-num text-base font-extrabold">
                      {formatUnits(qty)} u
                    </div>
                    <div className="text-[10px] opacity-80">
                      Month {arrTurn} ({arrCal.label})
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3-Year Historical + Active Year Matrix */}
          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  36-Month Demand Matrix &amp; Active Year Orders (Months × Years)
                </h3>
                <p className="text-xs text-slate-500">
                  Your order placed in <strong>Month {state.currentMonth} ({getTurnCalendarInfo(state.currentMonth).label})</strong> automatically shows as a <strong>+Draft Arrival</strong> in the future month row when it lands!
                </p>
              </div>
              <CopyTableButton
                headers={modelHeaders}
                rows={modelRows}
                filenameBase={`sku-${sku}-3y-matrix-${state.seed}`}
                label="Copy 3-Year Numeric Matrix (Excel)"
                compact
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs tabular-nums">
                <thead className="bg-slate-100 text-slate-700">
                  <tr>
                    <th className="border-b border-slate-200 px-3 py-2 font-bold">Month</th>
                    <th className="border-b border-slate-200 px-3 py-2 font-bold">Year 1 (Hist)</th>
                    <th className="border-b border-slate-200 px-3 py-2 font-bold">Year 2 (Hist)</th>
                    <th className="border-b border-slate-200 px-3 py-2 font-bold">Year 3 (Hist)</th>
                    <th className="border-b border-slate-200 px-3 py-2 font-bold text-indigo-800 bg-indigo-50/70">
                      Year 4 (Active: M1–M12)
                    </th>
                    {state.horizon === 24 && (
                      <th className="border-b border-slate-200 px-3 py-2 font-bold text-indigo-800 bg-indigo-50/70">
                        Year 5 (Active: M13–M24)
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {matrixRows.map((row) => {
                    const rowHighlight =
                      row.isCurrentY4 || row.isCurrentY5
                        ? 'bg-indigo-50/70'
                        : 'hover:bg-slate-50';

                    return (
                      <tr key={row.monthName} className={rowHighlight}>
                        <td className="px-3 py-2 font-bold text-slate-800">
                          {row.monthName}
                        </td>
                        <td className="px-3 py-2 font-mono-num text-slate-700">
                          {formatUnits(row.y1Demand)}
                        </td>
                        <td className="px-3 py-2 font-mono-num text-slate-700">
                          {formatUnits(row.y2Demand)}
                        </td>
                        <td className="px-3 py-2 font-mono-num font-semibold text-slate-900">
                          {formatUnits(row.y3Demand)}
                        </td>
                        <td className="bg-indigo-50/20 px-3 py-2">
                          {renderActiveYearColumn(row.turnY4, row.logY4, row.isCurrentY4)}
                        </td>
                        {state.horizon === 24 && (
                          <td className="bg-indigo-50/20 px-3 py-2">
                            {renderActiveYearColumn(row.turnY5, row.logY5, row.isCurrentY5)}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Live Order Cost & Arrival Preview */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs tabular-nums">
            <div className="flex flex-wrap items-center gap-4">
              <span>
                Standard Order ({cfg.transportModeLabel}):{' '}
                <strong className="font-mono-num text-slate-900">
                  {formatUnits(order.standardQty)} u
                </strong>
                {order.standardQty > 0 && (
                  <span className={stdPastHorizon ? 'ml-1.5 font-bold text-rose-600' : 'ml-1.5 text-slate-600'}>
                    {stdPastHorizon
                      ? `(⚠ Arrives M${stdArrivalTurn} after horizon)`
                      : `(Arrives M${stdArrivalTurn} • ${getTurnCalendarInfo(stdArrivalTurn).label} | Fee ${formatINR(cfg.standardOrderFee)})`}
                  </span>
                )}
              </span>

              {cfg.airFreightAllowed && (
                <span>
                  Air Freight (1 month by Air):{' '}
                  <strong className="font-mono-num text-amber-800">
                    {formatUnits(order.airQty)} u
                  </strong>
                  {order.airQty > 0 && (
                    <span className={airPastHorizon ? 'ml-1.5 font-bold text-rose-600' : 'ml-1.5 text-amber-800'}>
                      {airPastHorizon
                        ? `(⚠ Arrives M${airArrivalTurn} after horizon)`
                        : `(Arrives M${airArrivalTurn} • ${getTurnCalendarInfo(airArrivalTurn).label} | Surcharge ${formatINR(order.airQty * cfg.airFreightSurcharge)})`}
                    </span>
                  )}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-5 py-3">
          <button
            type="button"
            onClick={() => onSwitchSku(prevSku)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Save &amp; Switch to SKU {prevSku}</span>
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onSwitchSku(nextSku)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
            >
              <span>Save &amp; Next SKU ({nextSku})</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-5 py-2 text-xs font-extrabold text-white hover:bg-slate-800 cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Save Order &amp; Back to Cockpit</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
