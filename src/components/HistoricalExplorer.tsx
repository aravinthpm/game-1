import React, { useMemo, useState } from 'react';
import { CalendarRange, FileSpreadsheet, LineChart as LineChartIcon, Table2 } from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { MONTH_NAMES, SKU_CONFIGS, SKU_IDS, type SkuId } from '../engine/constants';
import type { ScenarioData } from '../engine/types';
import { formatINR, formatUnits } from '../utils/formatters';
import { CopyTableButton } from './CopyTableButton';

interface HistoricalExplorerProps {
  scenario: ScenarioData;
  compact?: boolean;
}

type ExplorerTab = 'monthly36' | 'seasonal' | 'table' | 'params';
type SkuFilter = 'ALL' | SkuId;

export const HistoricalExplorer: React.FC<HistoricalExplorerProps> = ({
  scenario,
  compact = false,
}) => {
  const [activeTab, setActiveTab] = useState<ExplorerTab>('monthly36');
  const [skuFilter, setSkuFilter] = useState<SkuFilter>('ALL');
  const [seasonalSku, setSeasonalSku] = useState<SkuId>('A');

  const monthlyData = useMemo(
    () =>
      scenario.history36.map((pt) => {
        const histYr = pt.yearNumber - 2; // 1, 2, 3
        const mName = MONTH_NAMES[pt.monthOfYear];
        return {
          monthIndex: pt.monthIndex,
          label: `${mName} Y${histYr}`,
          fullLabel: `${mName} Year ${histYr} (Hist)`,
          A: pt.demand.A,
          B: pt.demand.B,
          C: pt.demand.C,
        };
      }),
    [scenario.history36]
  );

  const seasonalOverlayData = useMemo(() => {
    return MONTH_NAMES.map((mName, mIdx) => {
      const y1 = scenario.history36.find(
        (p) => p.yearNumber === 3 && p.monthOfYear === mIdx
      );
      const y2 = scenario.history36.find(
        (p) => p.yearNumber === 4 && p.monthOfYear === mIdx
      );
      const y3 = scenario.history36.find(
        (p) => p.yearNumber === 5 && p.monthOfYear === mIdx
      );
      return {
        month: mName,
        Y1: y1 ? y1.demand[seasonalSku] : 0,
        Y2: y2 ? y2.demand[seasonalSku] : 0,
        Y3: y3 ? y3.demand[seasonalSku] : 0,
      };
    });
  }, [scenario.history36, seasonalSku]);

  const copyHeaders = [
    'Month #',
    'Month Name',
    'Hist Year',
    'Month Index (1-12)',
    'SKU A',
    'SKU B',
    'SKU C',
  ];
  const copyRows = useMemo(
    () =>
      scenario.history36.map((pt) => {
        const histYr = pt.yearNumber - 2;
        const mName = MONTH_NAMES[pt.monthOfYear];
        return [
          pt.monthIndex,
          mName,
          histYr,
          pt.monthOfYear + 1,
          pt.demand.A,
          pt.demand.B,
          pt.demand.C,
        ];
      }),
    [scenario.history36]
  );

  const paramHeaders = [
    'SKU',
    'Item Name',
    'Persona',
    'Unit Cost (INR)',
    'Selling Price (INR)',
    'Base Margin (INR)',
    'Std Lead Time (Months)',
    'Std Order Fee (INR)',
    'Air Allowed',
    'Air Lead Time (Months)',
    'Air Surcharge (INR/unit)',
    'Holding Cost (INR/unit/mo)',
    'Stockout Mode',
    'Goodwill Penalty (INR/unit)',
    'Backlog SLA Penalty (INR/unit/mo)',
    'Opening On-Hand',
    'Inherited M+0 (Month 1)',
    'Inherited M+1 (Month 2)',
  ];

  const paramRows = useMemo(
    () =>
      SKU_IDS.map((id) => {
        const cfg = SKU_CONFIGS[id];
        const open = scenario.openingState[id];
        return [
          cfg.name,
          cfg.itemName,
          cfg.persona,
          cfg.unitCost,
          cfg.sellingPrice,
          cfg.baseMargin,
          cfg.standardLeadTime,
          cfg.standardOrderFee,
          cfg.airFreightAllowed ? 'Yes' : 'No',
          cfg.airFreightAllowed ? cfg.airFreightLeadTime : 0,
          cfg.airFreightAllowed ? cfg.airFreightSurcharge : 0,
          cfg.holdingCostPerUnit,
          cfg.stockoutMode,
          cfg.goodwillPenaltyPerUnit,
          cfg.backlogPenaltyPerUnit,
          open.onHand,
          open.pipeline[0] ?? 0,
          open.pipeline[1] ?? 0,
        ];
      }),
    [scenario.openingState]
  );

  const chartHeight = compact ? 245 : 285;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* Header & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-100 px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('monthly36')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              activeTab === 'monthly36'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <LineChartIcon className="h-3.5 w-3.5" />
            <span>36-Month Demand (Years 1–3)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('seasonal')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              activeTab === 'seasonal'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <CalendarRange className="h-3.5 w-3.5" />
            <span>YoY Comparison (Jan–Dec)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('table')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              activeTab === 'table'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
            }`}
          >
            <Table2 className="h-3.5 w-3.5" />
            <span>36M Demand Table (Copy)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('params')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              activeTab === 'params'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
            }`}
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>SKU Specs &amp; Model Export</span>
          </button>
        </div>

        {/* Context Filter Controls */}
        {activeTab === 'monthly36' && (
          <div className="inline-flex items-center gap-0.5 rounded-lg bg-slate-100 p-0.5">
            {(['ALL', 'A', 'B', 'C'] as SkuFilter[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setSkuFilter(f)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                  skuFilter === f
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {f === 'ALL' ? 'All SKUs' : `SKU ${f}`}
              </button>
            ))}
          </div>
        )}

        {activeTab === 'seasonal' && (
          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(['A', 'B', 'C'] as SkuId[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSeasonalSku(s)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                  seasonalSku === s
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                SKU {s}
              </button>
            ))}
          </div>
        )}

        {activeTab === 'table' && (
          <CopyTableButton
            headers={copyHeaders}
            rows={copyRows}
            filenameBase={`demand-36m-${scenario.seed}`}
            label="Copy 36M Table (Excel)"
            compact
          />
        )}

        {activeTab === 'params' && (
          <CopyTableButton
            headers={paramHeaders}
            rows={paramRows}
            filenameBase={`sku-parameters-${scenario.seed}`}
            label="Copy SKU Parameters (Excel)"
            compact
          />
        )}
      </div>

      {/* Tab Body */}
      <div className="p-4 sm:p-5">
        {activeTab === 'monthly36' && (
          <div>
            <p className="mb-2.5 text-xs text-slate-500">
              36 months of recorded ERP monthly demand (Years 1–3). Inspect each product&apos;s timing and volume before setting your plan.
            </p>
            <div style={{ width: '100%', height: chartHeight }}>
              <ResponsiveContainer>
                <LineChart data={monthlyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e0c99c" />
                  <XAxis
                    dataKey="label"
                    interval={2}
                    tick={{ fontSize: 11, fill: '#7a5c36' }}
                  />
                  <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#7a5c36' }} />
                  {(skuFilter === 'ALL' || skuFilter === 'C') && (
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      domain={[0, 14]}
                      tick={{ fontSize: 11, fill: '#2f6690' }}
                    />
                  )}
                  <Tooltip
                    labelFormatter={(lbl, payload) =>
                      payload?.[0]?.payload?.fullLabel || lbl
                    }
                    formatter={(value: number, name: string) => [
                      `${formatUnits(value)} units`,
                      name,
                    ]}
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #e0c99c',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  {(skuFilter === 'ALL' || skuFilter === 'A') && (
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="A"
                      name="SKU A (Smart Energy Meters)"
                      stroke="#6c9b46"
                      strokeWidth={2.4}
                      dot={false}
                      activeDot={{ r: 5 }}
                    />
                  )}
                  {(skuFilter === 'ALL' || skuFilter === 'B') && (
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="B"
                      name="SKU B (HVAC Compressors)"
                      stroke="#e0a82e"
                      strokeWidth={2}
                      dot={{ r: 2 }}
                      activeDot={{ r: 5 }}
                    />
                  )}
                  {(skuFilter === 'ALL' || skuFilter === 'C') && (
                    <Line
                      yAxisId="right"
                      type="stepAfter"
                      dataKey="C"
                      name="SKU C (Transformers, Right Axis)"
                      stroke="#2f6690"
                      strokeWidth={2}
                      dot={{ r: 2.5 }}
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {activeTab === 'seasonal' && (
          <div>
            <p className="mb-2.5 text-xs text-slate-500">
              Month-by-month comparison across Historical Years 1, 2, and 3 for <strong>SKU {seasonalSku}</strong>.
            </p>
            <div style={{ width: '100%', height: chartHeight }}>
              <ResponsiveContainer>
                <LineChart data={seasonalOverlayData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e0c99c" />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#7a5c36' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#7a5c36' }} />
                  <Tooltip
                    formatter={(value: number, name: string) => [
                      `${formatUnits(value)} units`,
                      name,
                    ]}
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #e0c99c',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line
                    type="monotone"
                    dataKey="Y1"
                    name="Year 1 (Hist)"
                    stroke="#a07f4e"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="Y2"
                    name="Year 2 (Hist)"
                    stroke="#2e7fa6"
                    strokeWidth={2.2}
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="Y3"
                    name="Year 3 (Most Recent)"
                    stroke="#46702f"
                    strokeWidth={2.8}
                    dot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {activeTab === 'table' && (
          <div>
            <p className="mb-2.5 text-xs text-slate-500">
              Clean numeric 36-month historical demand table ready to paste into Excel, Google Sheets, or Python for forecasting models.
            </p>
            <div className="max-h-64 overflow-auto rounded-xl border border-slate-200">
              <table className="w-full border-collapse text-left text-xs tabular-nums">
                <thead className="sticky top-0 z-10 bg-slate-100 text-slate-700">
                  <tr>
                    <th className="border-b border-slate-200 px-3 py-2 font-semibold">Month #</th>
                    <th className="border-b border-slate-200 px-3 py-2 font-semibold">Month</th>
                    <th className="border-b border-slate-200 px-3 py-2 font-semibold">Hist Year</th>
                    <th className="border-b border-slate-200 px-3 py-2 font-semibold">Mo (1-12)</th>
                    <th className="border-b border-slate-200 px-3 py-2 font-semibold text-emerald-700">
                      SKU A
                    </th>
                    <th className="border-b border-slate-200 px-3 py-2 font-semibold text-amber-700">
                      SKU B
                    </th>
                    <th className="border-b border-slate-200 px-3 py-2 font-semibold text-indigo-700">
                      SKU C
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {scenario.history36.map((pt) => {
                    const histYr = pt.yearNumber - 2;
                    const mName = MONTH_NAMES[pt.monthOfYear];
                    return (
                      <tr key={pt.monthIndex} className="hover:bg-slate-50">
                        <td className="px-3 py-1.5 font-mono-num text-slate-500">
                          {pt.monthIndex}
                        </td>
                        <td className="px-3 py-1.5 font-medium text-slate-800">{mName}</td>
                        <td className="px-3 py-1.5 text-slate-600">{histYr}</td>
                        <td className="px-3 py-1.5 font-mono-num text-slate-600">
                          {pt.monthOfYear + 1}
                        </td>
                        <td className="px-3 py-1.5 font-mono-num font-semibold text-slate-900">
                          {pt.demand.A}
                        </td>
                        <td className="px-3 py-1.5 font-mono-num font-semibold text-slate-900">
                          {pt.demand.B}
                        </td>
                        <td className="px-3 py-1.5 font-mono-num font-semibold text-slate-900">
                          {pt.demand.C}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'params' && (
          <div>
            <p className="mb-2.5 text-xs text-slate-500">
              Complete machine-readable SKU specifications, cost structure, lead times, and opening inventory—copy into Excel or Python alongside the 36M table to build an optimization model.
            </p>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full border-collapse text-left text-xs tabular-nums whitespace-nowrap">
                <thead className="bg-slate-100 text-slate-700">
                  <tr>
                    <th className="border-b border-slate-200 px-3 py-2 font-semibold">SKU</th>
                    <th className="border-b border-slate-200 px-3 py-2 font-semibold">Item Name</th>
                    <th className="border-b border-slate-200 px-3 py-2 font-semibold">Cost</th>
                    <th className="border-b border-slate-200 px-3 py-2 font-semibold">Price</th>
                    <th className="border-b border-slate-200 px-3 py-2 font-semibold">Margin</th>
                    <th className="border-b border-slate-200 px-3 py-2 font-semibold">Std LT</th>
                    <th className="border-b border-slate-200 px-3 py-2 font-semibold">Order Fee</th>
                    <th className="border-b border-slate-200 px-3 py-2 font-semibold">Air (1m)</th>
                    <th className="border-b border-slate-200 px-3 py-2 font-semibold">Hold/mo</th>
                    <th className="border-b border-slate-200 px-3 py-2 font-semibold">Stockout Rule</th>
                    <th className="border-b border-slate-200 px-3 py-2 font-semibold">Open OH</th>
                    <th className="border-b border-slate-200 px-3 py-2 font-semibold">M+0 / M+1</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {SKU_IDS.map((id) => {
                    const cfg = SKU_CONFIGS[id];
                    const open = scenario.openingState[id];
                    return (
                      <tr key={id} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-bold text-slate-900">{cfg.name}</td>
                        <td className="px-3 py-2 font-medium text-slate-800">{cfg.itemName}</td>
                        <td className="px-3 py-2 font-mono-num">{formatINR(cfg.unitCost)}</td>
                        <td className="px-3 py-2 font-mono-num">{formatINR(cfg.sellingPrice)}</td>
                        <td className="px-3 py-2 font-mono-num font-bold text-emerald-700">
                          {formatINR(cfg.baseMargin)}
                        </td>
                        <td className="px-3 py-2">{cfg.standardLeadTime} months</td>
                        <td className="px-3 py-2 font-mono-num">{formatINR(cfg.standardOrderFee)}</td>
                        <td className="px-3 py-2 font-mono-num">
                          {cfg.airFreightAllowed ? `+${formatINR(cfg.airFreightSurcharge)}/u` : 'No'}
                        </td>
                        <td className="px-3 py-2 font-mono-num">
                          {formatINR(cfg.holdingCostPerUnit)}
                        </td>
                        <td className="px-3 py-2">
                          {cfg.stockoutMode === 'lost_sale'
                            ? `Lost Sale (-${formatINR(cfg.goodwillPenaltyPerUnit)} GW)`
                            : `Backlog (-${formatINR(cfg.backlogPenaltyPerUnit)}/mo)`}
                        </td>
                        <td className="px-3 py-2 font-mono-num font-bold">
                          {formatUnits(open.onHand)}
                        </td>
                        <td className="px-3 py-2 font-mono-num">
                          {formatUnits(open.pipeline[0])} / {formatUnits(open.pipeline[1])}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
