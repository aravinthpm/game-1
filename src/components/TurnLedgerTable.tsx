import React, { useMemo } from 'react';
import type { MonthlyTurnLog } from '../engine/types';
import { formatINR, formatUnits } from '../utils/formatters';
import { CopyTableButton } from './CopyTableButton';

interface TurnLedgerTableProps {
  logs: MonthlyTurnLog[];
  seed: string;
  maxHeightClass?: string;
}

export const TurnLedgerTable: React.FC<TurnLedgerTableProps> = ({
  logs,
  seed,
  maxHeightClass = 'max-h-96',
}) => {
  const headers = [
    'Month',
    'Calendar',
    'A Dem',
    'A Ful',
    'A Lost',
    'A EndOH',
    'A Ord(Std/Air)',
    'B Dem',
    'B Ful',
    'B Bklg',
    'B EndOH',
    'B Ord(Std/Air)',
    'C Dem',
    'C Ful',
    'C Bklg',
    'C EndOH',
    'C Ord(Std)',
    'Gross Profit',
    'Holding',
    'Order+Air',
    'Bklg+GW',
    'Net Profit',
    'Cum Net Profit',
    'Cum Fill %',
  ];

  const rows = useMemo(
    () =>
      logs.map((l) => [
        l.turnNumber,
        l.shortLabel,
        l.bySku.A.newDemand,
        l.bySku.A.fulfilledUnits,
        l.bySku.A.lostSaleUnits,
        l.bySku.A.endingOnHand,
        `${l.bySku.A.standardOrderPlaced}/${l.bySku.A.airOrderPlaced}`,
        l.bySku.B.newDemand,
        l.bySku.B.fulfilledUnits,
        l.bySku.B.endingBacklog,
        l.bySku.B.endingOnHand,
        `${l.bySku.B.standardOrderPlaced}/${l.bySku.B.airOrderPlaced}`,
        l.bySku.C.newDemand,
        l.bySku.C.fulfilledUnits,
        l.bySku.C.endingBacklog,
        l.bySku.C.endingOnHand,
        l.bySku.C.standardOrderPlaced,
        Math.round(l.totals.grossProfit),
        Math.round(l.totals.holdingCost),
        Math.round(l.totals.standardOrderCost + l.totals.airFreightCost),
        Math.round(l.totals.backlogPenalty + l.totals.goodwillPenalty),
        Math.round(l.totals.netProfit),
        Math.round(l.cumulative.netProfit),
        Number(l.cumulative.fillRatePct.toFixed(1)),
      ]),
    [logs]
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500">
          Turn-by-turn operational &amp; P&amp;L log ({logs.length} months). Copy directly to Excel / Google Sheets for analysis.
        </p>
        <CopyTableButton
          headers={headers}
          rows={rows}
          filenameBase={`sop-ledger-${seed}`}
          label="Copy Full Ledger Table (Excel / Sheets)"
          compact
        />
      </div>

      <div className={`${maxHeightClass} overflow-auto rounded-xl border border-slate-200`}>
        <table className="w-full border-collapse text-left text-[11px] tabular-nums whitespace-nowrap">
          <thead className="sticky top-0 z-10 bg-slate-100 text-slate-700">
            <tr>
              <th className="border-b border-slate-200 px-2.5 py-2 font-semibold">Mo</th>
              <th className="border-b border-slate-200 px-2.5 py-2 font-semibold">Cal</th>
              <th className="border-b border-slate-200 px-2.5 py-2 font-semibold text-emerald-700">A Dem/Ful</th>
              <th className="border-b border-slate-200 px-2.5 py-2 font-semibold text-emerald-700">A OH (Lost)</th>
              <th className="border-b border-slate-200 px-2.5 py-2 font-semibold text-emerald-700">A Ord</th>
              <th className="border-b border-slate-200 px-2.5 py-2 font-semibold text-amber-700">B Dem/Ful</th>
              <th className="border-b border-slate-200 px-2.5 py-2 font-semibold text-amber-700">B OH (Bklg)</th>
              <th className="border-b border-slate-200 px-2.5 py-2 font-semibold text-amber-700">B Ord</th>
              <th className="border-b border-slate-200 px-2.5 py-2 font-semibold text-indigo-700">C Dem/Ful</th>
              <th className="border-b border-slate-200 px-2.5 py-2 font-semibold text-indigo-700">C OH (Bklg)</th>
              <th className="border-b border-slate-200 px-2.5 py-2 font-semibold text-indigo-700">C Ord</th>
              <th className="border-b border-slate-200 px-2.5 py-2 font-semibold">Friction</th>
              <th className="border-b border-slate-200 px-2.5 py-2 font-semibold">Mo Net Profit</th>
              <th className="border-b border-slate-200 px-2.5 py-2 font-semibold">Cum Profit</th>
              <th className="border-b border-slate-200 px-2.5 py-2 font-semibold">Fill %</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {logs.length === 0 ? (
              <tr>
                <td colSpan={15} className="px-4 py-6 text-center text-slate-400">
                  No months completed yet. Submit Month 1 orders to start logging turns.
                </td>
              </tr>
            ) : (
              logs.map((l) => (
                <tr key={l.turnNumber} className="hover:bg-slate-50">
                  <td className="px-2.5 py-1.5 font-mono-num font-bold text-slate-700">
                    M{l.turnNumber}
                  </td>
                  <td className="px-2.5 py-1.5 font-medium text-slate-700">{l.shortLabel}</td>
                  <td className="px-2.5 py-1.5 font-mono-num">
                    {formatUnits(l.bySku.A.newDemand)} / {formatUnits(l.bySku.A.fulfilledUnits)}
                  </td>
                  <td className="px-2.5 py-1.5 font-mono-num">
                    {formatUnits(l.bySku.A.endingOnHand)}
                    {l.bySku.A.lostSaleUnits > 0 && (
                      <span className="ml-1 text-rose-600 font-semibold">
                        (-{l.bySku.A.lostSaleUnits})
                      </span>
                    )}
                  </td>
                  <td className="px-2.5 py-1.5 font-mono-num text-slate-600">
                    {l.bySku.A.standardOrderPlaced}/{l.bySku.A.airOrderPlaced}
                  </td>
                  <td className="px-2.5 py-1.5 font-mono-num">
                    {formatUnits(l.bySku.B.newDemand)} / {formatUnits(l.bySku.B.fulfilledUnits)}
                  </td>
                  <td className="px-2.5 py-1.5 font-mono-num">
                    {formatUnits(l.bySku.B.endingOnHand)}
                    {l.bySku.B.endingBacklog > 0 && (
                      <span className="ml-1 text-rose-600 font-semibold">
                        (B:{l.bySku.B.endingBacklog})
                      </span>
                    )}
                  </td>
                  <td className="px-2.5 py-1.5 font-mono-num text-slate-600">
                    {l.bySku.B.standardOrderPlaced}/{l.bySku.B.airOrderPlaced}
                  </td>
                  <td className="px-2.5 py-1.5 font-mono-num">
                    {l.bySku.C.newDemand} / {l.bySku.C.fulfilledUnits}
                  </td>
                  <td className="px-2.5 py-1.5 font-mono-num">
                    {l.bySku.C.endingOnHand}
                    {l.bySku.C.endingBacklog > 0 && (
                      <span className="ml-1 text-rose-600 font-semibold">
                        (B:{l.bySku.C.endingBacklog})
                      </span>
                    )}
                  </td>
                  <td className="px-2.5 py-1.5 font-mono-num text-slate-600">
                    {l.bySku.C.standardOrderPlaced}
                  </td>
                  <td className="px-2.5 py-1.5 font-mono-num text-amber-700">
                    {formatINR(l.totals.operatingFrictionCost)}
                  </td>
                  <td
                    className={`px-2.5 py-1.5 font-mono-num font-semibold ${
                      l.totals.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                    }`}
                  >
                    {formatINR(l.totals.netProfit)}
                  </td>
                  <td
                    className={`px-2.5 py-1.5 font-mono-num font-bold ${
                      l.cumulative.netProfit >= 0 ? 'text-slate-900' : 'text-rose-600'
                    }`}
                  >
                    {formatINR(l.cumulative.netProfit)}
                  </td>
                  <td className="px-2.5 py-1.5 font-mono-num font-semibold text-slate-700">
                    {l.cumulative.fillRatePct.toFixed(1)}%
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
