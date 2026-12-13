import { MONTH_NAMES, SKU_CONFIGS, type SkuId } from './constants';
import { createInitialSimulationState, executeMonthTurn } from './simulation';
import type {
  HorizonMonths,
  ScenarioData,
  SimulationState,
  TurnOrders,
} from './types';

interface SeasonalTrendModel {
  indices: number[]; // length 12
  forecastAtOffset: (stepsAhead: number) => number;
  residualSigma: number;
}

/**
 * Deseasonalized OLS trend + seasonal index estimator using strictly observed data.
 */
function fitSkuASeasonalTrend(
  historyDemands: { monthOfYear: number; demand: number }[]
): SeasonalTrendModel {
  const window = historyDemands.slice(-36);
  const sumByMonth = new Array(12).fill(0);
  const countByMonth = new Array(12).fill(0);

  let total = 0;
  for (const pt of window) {
    sumByMonth[pt.monthOfYear] += pt.demand;
    countByMonth[pt.monthOfYear] += 1;
    total += pt.demand;
  }

  const overallMean = window.length > 0 ? total / window.length : 600;
  const rawIndices = sumByMonth.map((sum, m) => {
    const cnt = countByMonth[m];
    if (cnt === 0 || overallMean <= 0) return 1;
    return sum / cnt / overallMean;
  });

  const idxMean = rawIndices.reduce((a, b) => a + b, 0) / 12;
  const indices = rawIndices.map((v) => (idxMean > 0 ? v / idxMean : 1));

  const n = historyDemands.length;
  const deseasonalized = historyDemands.map((pt) => {
    const s = indices[pt.monthOfYear] || 1;
    return pt.demand / s;
  });

  let sumX = 0;
  let sumY = 0;
  let sumXX = 0;
  let sumXY = 0;
  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += deseasonalized[i];
    sumXX += i * i;
    sumXY += i * deseasonalized[i];
  }

  const denom = n * sumXX - sumX * sumX;
  const slope = denom !== 0 ? (n * sumXY - sumX * sumY) / denom : 0;
  const intercept = n > 0 ? (sumY - slope * sumX) / n : overallMean;

  const recentStart = Math.max(0, n - 24);
  let sqErr = 0;
  let errCount = 0;
  for (let i = recentStart; i < n; i++) {
    const pred = (intercept + slope * i) * indices[historyDemands[i].monthOfYear];
    const err = historyDemands[i].demand - pred;
    sqErr += err * err;
    errCount++;
  }
  const residualSigma = errCount > 1 ? Math.sqrt(sqErr / (errCount - 1)) : 45;

  const forecastAtOffset = (stepsAhead: number) => {
    const targetIdx = n + stepsAhead;
    const baseLevel = Math.max(200, intercept + slope * targetIdx);
    const lastM = historyDemands[n - 1]?.monthOfYear ?? 11;
    const targetM = (lastM + 1 + stepsAhead) % 12;
    return Math.max(0, Math.round(baseLevel * indices[targetM]));
  };

  return { indices, forecastAtOffset, residualSigma };
}

function estimateSkuBPolicyParams(demands: number[]): {
  targetBaseStock: number;
} {
  const sorted = [...demands].sort((a, b) => a - b);
  const q90Idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.9));
  const spikes = demands.filter((d) => d >= 150);
  const avgSpike =
    spikes.length > 0 ? spikes.reduce((a, b) => a + b, 0) / spikes.length : 400;

  // Elite spike-absorber base stock: balances ₹120/mo holding vs ₹400/mo backlog + ₹900 air
  const targetBaseStock = Math.min(
    440,
    Math.max(350, Math.round(Math.max(sorted[q90Idx] || 360, avgSpike * 0.96)))
  );
  return { targetBaseStock };
}

function estimateSkuCCrostonParams(demands: number[]): {
  targetBuffer: number;
  expectedMonthlyRate: number;
} {
  const nonZero = demands.filter((d) => d > 0);
  const pArrival = demands.length > 0 ? nonZero.length / demands.length : 0.28;
  const meanSize =
    nonZero.length > 0
      ? nonZero.reduce((a, b) => a + b, 0) / nonZero.length
      : 7.5;
  const sortedNonZero = [...nonZero].sort((a, b) => a - b);
  const q85Order =
    sortedNonZero.length > 0
      ? sortedNonZero[
          Math.min(sortedNonZero.length - 1, Math.floor(sortedNonZero.length * 0.85))
        ]
      : 10;

  // High critical ratio (2500 / (2500 + 625) = 0.80) favors strong buffer against 4m LT
  const targetBuffer = Math.max(
    10,
    Math.min(13, Math.ceil(Math.max(meanSize * 1.4, q85Order + 1)))
  );
  return {
    targetBuffer,
    expectedMonthlyRate: pArrival * meanSize,
  };
}

/**
 * Elite Non-Clairvoyant Optimal Bot:
 * Uses strictly observed historical + past-turn data and known cost/lead-time economics.
 * Calibrated to challenge even experienced S&OP planners while maintaining 5.5x-8.5x turns.
 */
export function runOptimalBot(
  scenario: ScenarioData,
  horizon: HorizonMonths
): SimulationState {
  const observedHistory = scenario.history.map((pt) => ({
    monthOfYear: pt.monthOfYear,
    demand: pt.demand,
  }));

  // Month 0 Free Pre-Game Air Freight Optimization (₹0 surcharge)
  const modelA0 = fitSkuASeasonalTrend(
    observedHistory.map((p) => ({ monthOfYear: p.monthOfYear, demand: p.demand.A }))
  );
  const fM1A = modelA0.forecastAtOffset(0);
  const fM2A = modelA0.forecastAtOffset(1);
  const openAvail2MoA =
    scenario.openingState.A.onHand +
    scenario.openingState.A.pipeline[0] +
    scenario.openingState.A.pipeline[1];
  const openingAirA = Math.max(
    0,
    Math.round(fM1A + fM2A + 1.2 * modelA0.residualSigma - openAvail2MoA)
  );

  // Use free pre-game air freight on SKU B to establish an immediate spike-absorbing cushion
  const openAvailB = scenario.openingState.B.onHand + scenario.openingState.B.pipeline[0];
  const openingAirB = openAvailB < 340 ? Math.max(0, 340 - openAvailB) : 0;

  let botState = createInitialSimulationState(scenario, 'Optimal Bot', horizon, {
    A: openingAirA,
    B: openingAirB,
    C: 0,
  });

  for (let turn = 1; turn <= horizon; turn++) {
    const startMonthOfYear = (turn - 1) % 12;
    const remainingMonths = horizon - turn;

    // 1. SKU A: Deseasonalized OLS trend + seasonal index + Newsvendor safety stock (z=1.42)
    const modelA = fitSkuASeasonalTrend(
      observedHistory.map((p) => ({ monthOfYear: p.monthOfYear, demand: p.demand.A }))
    );
    const f0 = modelA.forecastAtOffset(0);
    const f1 = modelA.forecastAtOffset(1);
    const f2 = modelA.forecastAtOffset(2);

    const skuA = botState.skus.A;
    const endM0Proj = Math.max(0, skuA.onHand + skuA.pipeline[0] - f0);
    const projM1BeforeNewAir = endM0Proj + skuA.pipeline[1] - f1;

    let airA = 0;
    if (remainingMonths >= 1 && projM1BeforeNewAir < 0) {
      // Only air-freight exact expected shortfall + tiny buffer
      airA = Math.ceil(-projM1BeforeNewAir + 0.5 * modelA.residualSigma);
    }

    let stdA = 0;
    if (remainingMonths >= SKU_CONFIGS.A.standardLeadTime) {
      // Newsvendor critical ratio 350/(350+30)=0.921 -> z=1.42; taper in final arrival window
      const safetyZ = remainingMonths === 2 ? 0.65 : remainingMonths === 3 ? 1.15 : 1.45;
      const safetyA = Math.round(safetyZ * modelA.residualSigma * Math.sqrt(1.6));
      const targetIPA = f0 + f1 + f2 + safetyA;
      const currentIPA =
        skuA.onHand + skuA.pipeline.reduce((a, b) => a + b, 0) + airA;
      const gapA = targetIPA - currentIPA;
      if (gapA >= 20) {
        stdA = Math.round(gapA);
      }
    }

    // 2. SKU B: Elite Spike-Resilient Base-Stock + Profit-Optimal Air Clearance
    const histB = observedHistory.map((p) => p.demand.B);
    const paramsB = estimateSkuBPolicyParams(histB);
    const skuB = botState.skus.B;
    const availM0B = skuB.onHand + skuB.pipeline[0];

    let airB = 0;
    if (remainingMonths >= 1) {
      if (skuB.backlog > 0) {
        // Air-clearing backlog captures ₹2,200 margin - ₹900 air = +₹1,300/u AND stops ₹400/mo SLA
        airB = skuB.backlog + (remainingMonths >= 2 ? 30 : 0);
      } else if (remainingMonths >= 2 && availM0B + skuB.pipeline[1] < 90) {
        airB = Math.max(0, 130 - (availM0B + skuB.pipeline[1]));
      }
    }

    let stdB = 0;
    if (remainingMonths >= SKU_CONFIGS.B.standardLeadTime) {
      const currentIPB =
        skuB.onHand + skuB.pipeline.reduce((a, b) => a + b, 0) - skuB.backlog + airB;
      const horizonTaper =
        remainingMonths === 3 ? 0.48 : remainingMonths === 4 ? 0.72 : 1.0;
      const targetIPB = Math.round(paramsB.targetBaseStock * horizonTaper);
      const gapB = targetIPB - currentIPB;
      if (gapB >= 20) {
        stdB = Math.round(gapB);
      }
    }

    // 3. SKU C: Croston + Critical-Ratio Intermittent Buffer
    const histC = observedHistory.map((p) => p.demand.C);
    const paramsC = estimateSkuCCrostonParams(histC);
    const skuC = botState.skus.C;
    let stdC = 0;
    if (remainingMonths >= SKU_CONFIGS.C.standardLeadTime) {
      const currentIPC =
        skuC.onHand + skuC.pipeline.reduce((a, b) => a + b, 0) - skuC.backlog;
      const lookaheadMonths = Math.min(3, Math.max(0, remainingMonths - 4));
      const expectedDrain = Math.round(paramsC.expectedMonthlyRate * lookaheadMonths);
      const endTaper = remainingMonths === 4 ? 0.5 : remainingMonths === 5 ? 0.75 : 1.0;
      const targetIPC = Math.round(paramsC.targetBuffer * endTaper) + expectedDrain;
      if (currentIPC < targetIPC) {
        stdC = Math.max(2, Math.round(targetIPC - currentIPC));
      }
    }

    const orders: TurnOrders = {
      A: { standardQty: stdA, airQty: airA },
      B: { standardQty: stdB, airQty: airB },
      C: { standardQty: stdC, airQty: 0 },
    };

    botState = executeMonthTurn(botState, scenario, orders);

    const lastLog = botState.logs[botState.logs.length - 1];
    observedHistory.push({
      monthOfYear: startMonthOfYear,
      demand: {
        A: lastLog.bySku.A.newDemand,
        B: lastLog.bySku.B.newDemand,
        C: lastLog.bySku.C.newDemand,
      },
    });
  }

  return botState;
}

export function getTurnCalendarInfo(turnNumber: number): {
  monthName: string;
  yearNumber: number;
  label: string;
  fullLabel: string;
} {
  const idx = turnNumber - 1;
  const monthOfYear = idx % 12;
  const yearNumber = 4 + Math.floor(idx / 12);
  const monthName = MONTH_NAMES[monthOfYear];
  return {
    monthName,
    yearNumber,
    label: `${monthName} Y${yearNumber}`,
    fullLabel: `${monthName} Year ${yearNumber}`,
  };
}

export function formatSkuIdLabel(sku: SkuId): string {
  return `SKU ${sku}`;
}
