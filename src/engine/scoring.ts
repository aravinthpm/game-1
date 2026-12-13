import { SKU_CONFIGS, SKU_IDS } from './constants';
import type { HorizonMonths, SimulationState } from './types';
import { formatINRCompact } from '../utils/formatters';

export interface ScoreBreakdown {
  profitScore: number; // 0..42
  fillRateScore: number; // 0..30
  frictionScore: number; // 0..20
  turnsScore: number; // 0..10
  compositeScore: number; // 0..100 (capped at 100)
  archetype:
    | 'S&OP Grandmaster'
    | 'Disciplined Planner'
    | 'Warehouse Hoarder'
    | 'Reactive Firefighter'
    | 'Bullwhip Victim';
  archetypeDescription: string;
}

export interface AttemptRecord {
  id: string;
  timestamp: string;
  playerName: string;
  seed: string;
  horizon: HorizonMonths;
  compositeScore: number;
  netProfit: number;
  botNetProfit: number;
  fillRatePct: number;
  operatingFrictionCost: number;
  annualizedTurns: number;
  archetype: ScoreBreakdown['archetype'];
}

export interface DiagnosticInsight {
  kind: 'positive' | 'warning' | 'critical';
  title: string;
  detail: string;
}

export function computeScorecard(
  player: SimulationState,
  bot: SimulationState
): ScoreBreakdown {
  const p = player.cumulative;
  const b = bot.cumulative;

  // 1. True Net Profit (40 pts; up to 42 pts bonus for beating bot by >=10%)
  let profitScore = 0;
  if (b.netProfit <= 0) {
    profitScore = p.netProfit >= b.netProfit ? 40 : 0;
  } else if (p.netProfit >= b.netProfit) {
    const beatRatio = (p.netProfit - b.netProfit) / b.netProfit;
    const bonus = Math.min(2, (beatRatio / 0.1) * 2);
    profitScore = 40 + bonus;
  } else if (p.netProfit >= 0) {
    profitScore = 15 + (p.netProfit / b.netProfit) * 25;
  } else {
    const lossScale = b.netProfit * 0.5;
    profitScore = Math.max(0, 15 * (1 + p.netProfit / lossScale));
  }

  // 2. Volume Fill Rate (30 pts)
  const r = p.fillRatePct;
  let fillRateScore = 0;
  if (r >= 96) {
    fillRateScore = 30;
  } else if (r >= 90) {
    fillRateScore = 20 + ((r - 90) / 6) * 10;
  } else if (r >= 80) {
    fillRateScore = 10 + ((r - 80) / 10) * 10;
  } else if (r >= 70) {
    fillRateScore = ((r - 70) / 10) * 10;
  } else {
    fillRateScore = 0;
  }

  // 3. Operating Friction Cost Efficiency (20 pts)
  let frictionScore = 0;
  if (p.operatingFrictionCost <= b.operatingFrictionCost) {
    frictionScore = 20;
  } else if (b.operatingFrictionCost <= 0) {
    frictionScore = 0;
  } else {
    const ratio = p.operatingFrictionCost / b.operatingFrictionCost;
    frictionScore = Math.max(0, Math.min(20, 20 * (2 - ratio)));
  }

  // 4. Annualized Inventory Turns (10 pts; optimal band 5.5x - 8.5x)
  const t = p.annualizedTurns;
  let turnsScore = 0;
  if (t >= 5.5 && t <= 8.5) {
    turnsScore = 10;
  } else if (t < 5.5) {
    if (t >= 3.5) {
      turnsScore = 4 + ((t - 3.5) / 2.0) * 6;
    } else {
      turnsScore = Math.max(0, (t / 3.5) * 4);
    }
  } else {
    if (t <= 11.0) {
      turnsScore = 10 - ((t - 8.5) / 2.5) * 6;
    } else {
      turnsScore = Math.max(0, 4 * (1 - (t - 11.0) / 5.0));
    }
  }

  const rawTotal = profitScore + fillRateScore + frictionScore + turnsScore;
  const compositeScore = Math.min(100, Math.max(0, Math.round(rawTotal)));

  const holdingShare =
    p.operatingFrictionCost > 0 ? p.holdingCost / p.operatingFrictionCost : 0;

  let archetype: ScoreBreakdown['archetype'];
  let archetypeDescription: string;

  if (compositeScore >= 90) {
    archetype = 'S&OP Grandmaster';
    archetypeDescription =
      'Balanced forward-looking replenishment across all 3 SKUs with strong service and lean friction.';
  } else if (compositeScore >= 75) {
    archetype = 'Disciplined Planner';
    archetypeDescription =
      'Strong service levels and controlled working capital; small timing refinements will unlock top-decile profit.';
  } else if (compositeScore >= 55) {
    if (holdingShare > 0.5) {
      archetype = 'Warehouse Hoarder';
      archetypeDescription =
        'High service protection achieved by over-buffering stock—carrying costs ate over half of operating friction.';
    } else {
      archetype = 'Reactive Firefighter';
      archetypeDescription =
        'Relied on late expedited air freight or absorbed recurring backlog/lost-sale penalties after demand arrived.';
    }
  } else {
    archetype = 'Bullwhip Victim';
    archetypeDescription =
      'Order oscillations lagged lead times, compounding stockouts, SLA penalties, and excess holding swings.';
  }

  return {
    profitScore: Number(profitScore.toFixed(1)),
    fillRateScore: Number(fillRateScore.toFixed(1)),
    frictionScore: Number(frictionScore.toFixed(1)),
    turnsScore: Number(turnsScore.toFixed(1)),
    compositeScore,
    archetype,
    archetypeDescription,
  };
}

/**
 * Generates plain-English diagnostic insights explaining what the player did right or wrong.
 */
export function generateDiagnosticInsights(
  player: SimulationState,
  bot: SimulationState
): DiagnosticInsight[] {
  const insights: DiagnosticInsight[] = [];
  const p = player.cumulative;
  const b = bot.cumulative;

  // 1. Profit & Fill Rate headline
  if (p.netProfit >= b.netProfit) {
    insights.push({
      kind: 'positive',
      title: 'Outperformed the Optimal Bot on Net Profit',
      detail: `You earned ${formatINRCompact(p.netProfit - b.netProfit)} more true net profit than the automated benchmark.`,
    });
  } else {
    insights.push({
      kind: 'warning',
      title: 'Profit Gap vs. Benchmark Bot',
      detail: `You trailed the Optimal Bot by ${formatINRCompact(b.netProfit - p.netProfit)}. Compare Chart 1 to spot the exact divergence months.`,
    });
  }

  // 2. Per-SKU Stockout & Air Freight diagnostics
  let totalLostSalesA = 0;
  let totalBacklogCostBC = 0;
  let totalAirCost = 0;
  let strandedValueEnd = 0;

  for (const l of player.logs) {
    totalLostSalesA += l.bySku.A.lostSaleUnits;
    totalBacklogCostBC += l.bySku.B.backlogPenalty + l.bySku.C.backlogPenalty;
    totalAirCost += l.totals.airFreightCost;
  }

  const lastLog = player.logs[player.logs.length - 1];
  if (lastLog) {
    for (const sku of SKU_IDS) {
      const endOH = lastLog.bySku[sku].endingOnHand;
      strandedValueEnd += endOH * SKU_CONFIGS[sku].unitCost;
    }
  }

  if (totalLostSalesA === 0) {
    insights.push({
      kind: 'positive',
      title: 'Zero Lost Sales on SKU A (Smart Energy Meters)',
      detail: 'You kept SKU A stocked ahead of demand waves without losing a single unit of retail margin.',
    });
  } else {
    insights.push({
      kind: 'critical',
      title: `Lost ${totalLostSalesA.toLocaleString('en-IN')} Units on SKU A`,
      detail: `Unfulfilled SKU A demand cost ${formatINRCompact(totalLostSalesA * 350)} in lost margin + goodwill. Place Truck orders 2 months before demand climbs.`,
    });
  }

  if (totalBacklogCostBC > 25000) {
    insights.push({
      kind: 'critical',
      title: 'Heavy Backlog SLA Penalties on SKUs B / C',
      detail: `Backlog penalties totaled ${formatINRCompact(totalBacklogCostBC)}. Consider holding higher safety stock on B & C because standard ocean/rail lead times are 3–4 months.`,
    });
  }

  if (totalAirCost > b.airFreightCost * 1.4 && totalAirCost > 30000) {
    insights.push({
      kind: 'warning',
      title: 'High Emergency Air-Freight Spend',
      detail: `You spent ${formatINRCompact(totalAirCost)} on mid-game Air Freight surcharges (vs Bot's ${formatINRCompact(b.airFreightCost)}). Earlier standard orders protect unit margins.`,
    });
  }

  // 3. Inventory Turns & End-of-Horizon Taper
  if (p.annualizedTurns < 5.5) {
    insights.push({
      kind: 'warning',
      title: `Over-Stocked Warehouse (${p.annualizedTurns.toFixed(2)}x Turns)`,
      detail: `Your annualized turns fell below the 5.5x–8.5x target band, causing ${formatINRCompact(p.holdingCost)} in holding costs. Taper orders 2–4 months before the simulation ends (ending stock value: ${formatINRCompact(strandedValueEnd)}).`,
    });
  } else if (p.annualizedTurns > 8.5) {
    insights.push({
      kind: 'warning',
      title: `Razor-Thin Buffers (${p.annualizedTurns.toFixed(2)}x Turns)`,
      detail: `Turns exceeded 8.5x, leaving very little safety buffer against sudden demand bursts.`,
    });
  } else {
    insights.push({
      kind: 'positive',
      title: `Optimal Inventory Velocity (${p.annualizedTurns.toFixed(2)}x Turns)`,
      detail: 'You stayed squarely inside the 5.5x–8.5x turns sweet spot—balancing service reliability with lean working capital.',
    });
  }

  return insights;
}

const STORAGE_KEY_PREFIX = 'sop_arena_attempts_v1::';

export function loadSeedAttempts(seed: string): AttemptRecord[] {
  try {
    const key = STORAGE_KEY_PREFIX + (seed.trim().toUpperCase() || 'SC-2026-ALPHA');
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSeedAttempt(record: AttemptRecord): AttemptRecord[] {
  const normalizedSeed = record.seed.trim().toUpperCase() || 'SC-2026-ALPHA';
  const existing = loadSeedAttempts(normalizedSeed);
  const filtered = existing.filter((a) => a.id !== record.id);
  const updated = [{ ...record, seed: normalizedSeed }, ...filtered].slice(0, 50);
  try {
    localStorage.setItem(STORAGE_KEY_PREFIX + normalizedSeed, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors gracefully
  }
  return updated;
}

export function loadAllAttempts(): AttemptRecord[] {
  const all: AttemptRecord[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(STORAGE_KEY_PREFIX)) {
        const raw = localStorage.getItem(k);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            all.push(...parsed);
          }
        }
      }
    }
  } catch {
    // Ignore storage errors
  }
  return all;
}

export function importAttemptsBatch(records: AttemptRecord[]): number {
  let added = 0;
  for (const rec of records) {
    if (!rec || !rec.seed || !rec.playerName || typeof rec.compositeScore !== 'number') {
      continue;
    }
    const normalizedSeed = rec.seed.trim().toUpperCase();
    const existing = loadSeedAttempts(normalizedSeed);
    if (!existing.some((e) => e.id === rec.id)) {
      saveSeedAttempt({ ...rec, seed: normalizedSeed });
      added++;
    }
  }
  return added;
}
