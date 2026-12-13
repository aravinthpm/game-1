import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Layers,
  MousePointerClick,
  Package,
  Plane,
  Target,
  X,
} from 'lucide-react';
import { SKU_CONFIGS, SKU_IDS } from '../engine/constants';
import { formatINR } from '../utils/formatters';

interface WalkthroughModalProps {
  open: boolean;
  onClose: () => void;
}

export const WalkthroughModal: React.FC<WalkthroughModalProps> = ({
  open,
  onClose,
}) => {
  const [step, setStep] = useState(0);

  if (!open) return null;

  const steps = [
    {
      title: '1. Your Mission & Goal',
      icon: Target,
      content: (
        <div className="space-y-3 text-sm text-slate-700">
          <p>
            You are the <strong>Demand &amp; Supply Chain Planner</strong> managing 3 distinct industrial/consumer SKUs over <strong>12 or 24 months</strong>. Every month, you decide how many units to replenish before customer demand arrives.
          </p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
              <div className="font-bold text-emerald-900">Earn Profit &amp; Fulfill Orders</div>
              <p className="mt-1 text-xs text-emerald-800">
                Keep enough stock to satisfy demand on time. Running out loses sales (SKU A) or triggers monthly SLA backlog penalties (SKUs B &amp; C).
              </p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
              <div className="font-bold text-amber-900">Control Holding &amp; Friction</div>
              <p className="mt-1 text-xs text-amber-800">
                Over-ordering locks up cash and charges monthly holding fees. Late panic air-freight cuts deeply into unit margins.
              </p>
            </div>
          </div>
          <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-xs text-indigo-900">
            <strong>Bonus Advantage at Start:</strong> You begin with <strong>1.5–2 months of stock buffer</strong> plus scheduled shipments, and your <strong>Pre-Game Opening Air Freight order has ₹0 Air Surcharge</strong>!
          </div>
        </div>
      ),
    },
    {
      title: '2. Meet Your 3 SKUs & Exact Lead Times',
      icon: Package,
      content: (
        <div className="space-y-2.5 text-xs text-slate-700">
          <p className="text-sm">
            Each product has its own real-world persona, transport lead time, and stockout rule. Study the <strong>36-month historical data</strong> to discover each SKU&apos;s demand rhythm yourself!
          </p>
          {SKU_IDS.map((id) => {
            const cfg = SKU_CONFIGS[id];
            return (
              <div
                key={id}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-extrabold text-slate-900">
                    {cfg.name}: {cfg.itemName} ({cfg.persona})
                  </span>
                  <span className="rounded-md bg-white px-2 py-0.5 font-mono-num font-bold text-slate-800 border border-slate-200">
                    Margin: {formatINR(cfg.baseMargin)}/unit
                  </span>
                </div>
                <p className="mt-1 text-slate-600">{cfg.personaDescription}</p>
                <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-3 text-[11px] font-medium">
                  <span className="rounded bg-white px-2 py-1 border border-slate-200">
                    <strong>Standard Lead Time:</strong> {cfg.transportModeLabel} ({formatINR(cfg.standardOrderFee)} fixed fee)
                  </span>
                  <span className="rounded bg-white px-2 py-1 border border-slate-200">
                    <strong>Air Freight:</strong>{' '}
                    {cfg.airFreightAllowed
                      ? `1 month by Air (+${formatINR(cfg.airFreightSurcharge)}/unit)`
                      : 'Disabled (Exceeds Air Cargo Weight Limit)'}
                  </span>
                  <span className="rounded bg-white px-2 py-1 border border-slate-200">
                    <strong>Holding / Stockout:</strong> {formatINR(cfg.holdingCostPerUnit)}/u/mo •{' '}
                    {cfg.stockoutMode === 'lost_sale'
                      ? `Lost Sale (-${formatINR(cfg.goodwillPenaltyPerUnit)} goodwill)`
                      : `Backlog (-${formatINR(cfg.backlogPenaltyPerUnit)}/u/mo)`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      ),
    },
    {
      title: '3. Understanding Pipeline Slots (M+0, M+1, M+2...)',
      icon: Layers,
      content: (
        <div className="space-y-3 text-sm text-slate-700">
          <p>
            When you place an order today, it travels through the inbound pipeline before landing in your warehouse:
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5 text-center text-xs">
            {[
              { tag: 'On Hand', desc: 'Already sitting in your warehouse right now' },
              { tag: 'M+0 (This Month)', desc: 'Arrives at the start of the current month when you advance' },
              { tag: 'M+1 (Next Month)', desc: 'Arrives next month (1 month away). Air Freight lands here!' },
              { tag: 'M+2 (In 2 Months)', desc: 'Arrives in 2 months. SKU A Truck orders land here!' },
              { tag: 'M+3 / M+4', desc: 'Arrives in 3 or 4 months (SKU B Ocean / SKU C Heavy Rail)' },
            ].map((slot) => (
              <div
                key={slot.tag}
                className="rounded-xl border border-slate-200 bg-slate-50 p-2.5"
              >
                <div className="font-mono-num font-extrabold text-indigo-700">
                  {slot.tag}
                </div>
                <p className="mt-1 text-[11px] text-slate-600">{slot.desc}</p>
              </div>
            ))}
          </div>
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <Plane className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              <strong>Example:</strong> In Month 1 (Jan), a Standard Truck order for SKU A takes <strong>2 months by Truck</strong>, so it enters <strong>M+2</strong> and arrives at the start of <strong>Month 3 (Mar)</strong>. An Air Freight order takes <strong>1 month by Air</strong>, arriving at the start of <strong>Month 2 (Feb)</strong>.
            </span>
          </div>
        </div>
      ),
    },
    {
      title: '4. Click Any SKU to Open Its Planning Sheet',
      icon: MousePointerClick,
      content: (
        <div className="space-y-3 text-sm text-slate-700">
          <p>
            During gameplay, simply <strong>click any SKU card</strong> to open its clean <strong>Monthly Planning Matrix</strong>:
          </p>
          <ul className="space-y-2 text-xs">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>
                <strong>Months as Rows (Jan–Dec), Years as Columns:</strong> View all 3 historical years side-by-side right next to your active Year 4 (and Year 5) column.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>
                <strong>History + Actual Sales + Your Orders Together:</strong> Completed months show actual demand, units actually sold, and the orders you placed—zero switching between screens.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>
                <strong>Copy &amp; Paste Anytime:</strong> Copy any table (36-month history, SKU matrix, overall turn ledger, or scorecard) straight into Excel or Google Sheets.
              </span>
            </li>
          </ul>
        </div>
      ),
    },
    {
      title: '5. Every Metric & How Your 100-Point Score Works',
      icon: Award,
      content: (
        <div className="space-y-3 text-xs text-slate-700">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
              <div className="font-bold text-slate-900">1. True Net Profit (40 pts, up to 42 bonus)</div>
              <p className="mt-0.5 text-slate-600">
                <code>Gross Margin − Operating Friction − Goodwill Penalties</code>. Match or beat the non-clairvoyant Optimal Bot for 40 pts (+2 bonus if you beat it by ≥10%); ₹0 break-even scores 15 pts.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
              <div className="font-bold text-slate-900">2. Volume Fill Rate (30 pts)</div>
              <p className="mt-0.5 text-slate-600">
                <code>% of customer demand fulfilled on time</code>. ≥96% = 30 pts, 90% = 20 pts, 80% = 10 pts, below 70% = 0 pts.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
              <div className="font-bold text-slate-900">3. Operating Friction Cost (20 pts)</div>
              <p className="mt-0.5 text-slate-600">
                <code>Holding + Standard Order Fees + Air Surcharges + Backlog Penalties</code>. ≤ Bot&apos;s friction cost earns full 20 pts; scales down as costs exceed the Bot.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
              <div className="font-bold text-slate-900">4. Annualized Inventory Turns (10 pts)</div>
              <p className="mt-0.5 text-slate-600">
                <code>Annualized COGS ÷ Average Inventory Value</code>. Sweet spot is <strong>5.5x – 8.5x</strong> (10 pts); hoarding (&lt;3.5x) or razor-thin stock (&gt;11x) is penalized.
              </p>
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-2.5">
            <strong>Missed Sales Opportunity (₹):</strong> Cumulative selling revenue lost on unfulfilled lost-sale demand (SKU A).
          </div>
        </div>
      ),
    },
  ];

  const current = steps[step];
  const StepIcon = current.icon;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-5 w-5 text-emerald-400" />
            <div>
              <h2 className="text-base font-extrabold">
                Interactive Demo Walkthrough &amp; Scoring Guide
              </h2>
              <p className="text-[11px] text-slate-300">
                Step {step + 1} of {steps.length}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-white/10 p-1.5 text-slate-200 hover:bg-white/20 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Stepper Pills */}
        <div className="flex gap-1.5 border-b border-slate-100 bg-slate-50 px-5 py-2.5">
          {steps.map((s, idx) => (
            <button
              key={s.title}
              type="button"
              onClick={() => setStep(idx)}
              className={`flex-1 rounded-lg py-1 text-[11px] font-bold transition cursor-pointer ${
                idx === step
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : idx < step
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-white text-slate-500 border border-slate-200'
              }`}
            >
              Step {idx + 1}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          <div className="mb-3 flex items-center gap-2">
            <StepIcon className="h-5 w-5 text-indigo-600" />
            <h3 className="text-lg font-extrabold text-slate-900">{current.title}</h3>
          </div>
          {current.content}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-5 py-3">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </button>

          {step < steps.length - 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(steps.length - 1, s + 1))}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2 text-xs font-bold text-white hover:bg-indigo-700 cursor-pointer"
            >
              <span>Next Step</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
            >
              <span>Got It — Ready to Play!</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
