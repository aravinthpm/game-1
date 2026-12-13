import {
  HISTORY_MONTHS,
  MAX_HORIZON,
  MONTH_NAMES,
  SKU_A_SEASONAL_FACTORS,
  SKU_CONFIGS,
  SKU_IDS,
  type SkuId,
} from './constants';
import { hashSeed, mulberry32, normalNoise, randInt } from './prng';
import type {
  AnnualDemandPoint,
  HorizonMonths,
  MonthlyDemandPoint,
  MonthlyTurnLog,
  ScenarioData,
  SimulationState,
  SkuOrderInput,
  SkuRuntimeState,
  SkuTurnEvent,
  SkuTurnLog,
  TurnOrders,
} from './types';

function makeLabel(monthIndex: number): {
  yearNumber: number;
  monthOfYear: number;
  label: string;
  fullLabel: string;
} {
  const offset = monthIndex + (HISTORY_MONTHS - 1); // -59 => 0, 0 => 59, 1 => 60
  const yearIndex = Math.floor(offset / 12);
  const yearNumber = yearIndex + 1;
  const monthOfYear = offset % 12;
  const mName = MONTH_NAMES[monthOfYear];
  const displayYear = monthIndex >= 1 ? yearNumber - 2 : yearNumber;
  return {
    yearNumber,
    monthOfYear,
    label: `${mName} Y${displayYear}`,
    fullLabel: `${mName} Year ${displayYear}`,
  };
}

export function generateScenario(rawSeed: string): ScenarioData {
  const seed = rawSeed.trim() || 'SC-2026-ALPHA';

  const rngA = mulberry32(hashSeed(`${seed}::SKU_A`));
  const rngB = mulberry32(hashSeed(`${seed}::SKU_B`));
  const rngC = mulberry32(hashSeed(`${seed}::SKU_C`));

  const allPoints: MonthlyDemandPoint[] = [];

  for (let monthIndex = -(HISTORY_MONTHS - 1); monthIndex <= MAX_HORIZON; monthIndex++) {
    const { yearNumber, monthOfYear, label, fullLabel } = makeLabel(monthIndex);
    const yearIndex = yearNumber - 1; // 0..4 for Y1..Y5, 5..6 for Y6..Y7

    // Mandatory Exact Seeded Demand Formulas:
    // SKU A: round((480 * (1 + 0.05 * yearIndex)) * seasonalFactor[monthOfYear] + normalNoise(0, 40))
    const demandA = Math.max(
      0,
      Math.round(
        480 * (1 + 0.05 * yearIndex) * SKU_A_SEASONAL_FACTORS[monthOfYear] +
          normalNoise(rngA, 0, 40)
      )
    );

    // SKU B: 80% probability of randInt(15, 45); 20% probability of randInt(280, 520)
    const demandB = rngB() < 0.8 ? randInt(rngB, 15, 45) : randInt(rngB, 280, 520);

    // SKU C: 72% probability of 0; 28% probability of randInt(4, 11)
    const demandC = rngC() < 0.72 ? 0 : randInt(rngC, 4, 11);

    allPoints.push({
      monthIndex,
      yearNumber,
      monthOfYear,
      label,
      fullLabel,
      demand: {
        A: demandA,
        B: demandB,
        C: demandC,
      },
    });
  }

  const history = allPoints.filter((p) => p.monthIndex <= 0);
  const history36 = allPoints.filter((p) => p.monthIndex >= -35 && p.monthIndex <= 0);
  const future = allPoints.filter((p) => p.monthIndex >= 1);

  const annualMap = new Map<number, AnnualDemandPoint>();
  for (const pt of history) {
    const existing = annualMap.get(pt.yearNumber) ?? {
      yearNumber: pt.yearNumber,
      yearLabel: `Year ${pt.yearNumber}`,
      A: 0,
      B: 0,
      C: 0,
      totalUnits: 0,
    };
    existing.A += pt.demand.A;
    existing.B += pt.demand.B;
    existing.C += pt.demand.C;
    existing.totalUnits += pt.demand.A + pt.demand.B + pt.demand.C;
    annualMap.set(pt.yearNumber, existing);
  }
  const annualTrends = Array.from(annualMap.values()).sort((a, b) => a.yearNumber - b.yearNumber);

  const sum36: Record<SkuId, number> = { A: 0, B: 0, C: 0 };
  for (const pt of history36) {
    sum36.A += pt.demand.A;
    sum36.B += pt.demand.B;
    sum36.C += pt.demand.C;
  }
  const avg36: Record<SkuId, number> = {
    A: Math.round(sum36.A / history36.length),
    B: Math.round(sum36.B / history36.length),
    C: Number((sum36.C / history36.length).toFixed(2)),
  };

  // Cold-start opening state (1.5-2.0 months of stock buffer + inherited M1 & M2 pipeline)
  const openingOnHandA = Math.round(avg36.A * 1.75);
  const inheritedA = Math.round(avg36.A * 0.9);

  const openingOnHandB = Math.round(avg36.B * 1.75);
  const inheritedB = Math.round(avg36.B * 0.85);

  const openingOnHandC = Math.max(5, Math.round(avg36.C * 2.0));
  const inheritedC1 = Math.max(1, Math.round(avg36.C));
  const inheritedC2 = Math.max(1, Math.round(avg36.C));

  const openingState: Record<SkuId, SkuRuntimeState> = {
    A: {
      onHand: openingOnHandA,
      pipeline: [inheritedA, inheritedA],
      backlog: 0,
      lastDemand: history[history.length - 1].demand.A,
      lastFulfilled: history[history.length - 1].demand.A,
      lastLostSales: 0,
      lastBacklogAdded: 0,
      lastArrived: 0,
    },
    B: {
      onHand: openingOnHandB,
      pipeline: [inheritedB, inheritedB, 0],
      backlog: 0,
      lastDemand: history[history.length - 1].demand.B,
      lastFulfilled: history[history.length - 1].demand.B,
      lastLostSales: 0,
      lastBacklogAdded: 0,
      lastArrived: 0,
    },
    C: {
      onHand: openingOnHandC,
      pipeline: [inheritedC1, inheritedC2, 0, 0],
      backlog: 0,
      lastDemand: history[history.length - 1].demand.C,
      lastFulfilled: history[history.length - 1].demand.C,
      lastLostSales: 0,
      lastBacklogAdded: 0,
      lastArrived: 0,
    },
  };

  return {
    seed,
    history,
    history36,
    annualTrends,
    future,
    avg36,
    openingState,
  };
}

export function cloneSkuState(
  skus: Record<SkuId, SkuRuntimeState>
): Record<SkuId, SkuRuntimeState> {
  return {
    A: { ...skus.A, pipeline: [...skus.A.pipeline] },
    B: { ...skus.B, pipeline: [...skus.B.pipeline] },
    C: { ...skus.C, pipeline: [...skus.C.pipeline] },
  };
}

export function createInitialSimulationState(
  scenario: ScenarioData,
  playerName: string,
  horizon: HorizonMonths,
  openingAirFreight: Record<SkuId, number>
): SimulationState {
  const sanitizedOpeningAir: Record<SkuId, number> = {
    A: Math.max(0, Math.floor(openingAirFreight.A || 0)),
    B: Math.max(0, Math.floor(openingAirFreight.B || 0)),
    C: 0, // Air freight prohibited on SKU C
  };

  const skus = cloneSkuState(scenario.openingState);
  // Opening air freight arrives immediately at the start of Month 1
  skus.A.onHand += sanitizedOpeningAir.A;
  skus.B.onHand += sanitizedOpeningAir.B;

  return {
    seed: scenario.seed,
    playerName: playerName.trim() || 'Team Alpha',
    horizon,
    currentMonth: 1,
    completed: false,
    openingAirFreight: sanitizedOpeningAir,
    skus,
    logs: [],
    cumulative: {
      netProfit: 0,
      grossProfit: 0,
      revenue: 0,
      cogs: 0,
      missedSalesRevenue: 0,
      operatingFrictionCost: 0,
      holdingCost: 0,
      standardOrderCost: 0,
      airFreightCost: 0,
      backlogPenalty: 0,
      goodwillPenalty: 0,
      demandUnits: 0,
      fulfilledUnits: 0,
      fillRatePct: 100,
      annualizedTurns: 0,
      sumAvgInventoryValue: 0,
    },
  };
}

function sanitizeOrderInput(sku: SkuId, input: SkuOrderInput): SkuOrderInput {
  const cfg = SKU_CONFIGS[sku];
  const standardQty = Math.max(0, Math.floor(Number(input?.standardQty) || 0));
  const airQty = cfg.airFreightAllowed ? Math.max(0, Math.floor(Number(input?.airQty) || 0)) : 0;
  return { standardQty, airQty };
}

export function executeMonthTurn(
  state: SimulationState,
  scenario: ScenarioData,
  rawOrders: TurnOrders
): SimulationState {
  if (state.completed || state.currentMonth > state.horizon) {
    return state;
  }

  const turnNumber = state.currentMonth;
  const demandPoint = scenario.future[turnNumber - 1];
  const nextSkus = cloneSkuState(state.skus);

  const bySku = {} as Record<SkuId, SkuTurnLog>;

  let monthDemandUnits = 0;
  let monthFulfilledUnits = 0;
  let monthLostSaleUnits = 0;
  let monthEndingBacklogUnits = 0;
  let monthEndingOnHandUnits = 0;
  let monthEndingInvValue = 0;
  let monthAvgInvValue = 0;

  let monthRevenue = 0;
  let monthCogs = 0;
  let monthGrossProfit = 0;
  let monthHoldingCost = 0;
  let monthStandardOrderCost = 0;
  let monthAirFreightCost = 0;
  let monthBacklogPenalty = 0;
  let monthGoodwillPenalty = 0;
  let monthOperatingFriction = 0;
  let monthMissedSalesRevenue = 0;
  let monthNetProfit = 0;
  let monthOrdersPlacedUnits = 0;

  for (const sku of SKU_IDS) {
    const cfg = SKU_CONFIGS[sku];
    const skuState = nextSkus[sku];
    const order = sanitizeOrderInput(sku, rawOrders[sku]);
    const openingAirOrderApplied = turnNumber === 1 ? state.openingAirFreight[sku] : 0;

    // 1. Incoming shipments scheduled for this month arrive into On-Hand Inventory
    const openingOnHandBeforeArrival = skuState.onHand;
    const arrivedUnits = skuState.pipeline[0] ?? 0;
    const shiftedPipeline = skuState.pipeline.slice(1);
    while (shiftedPipeline.length < cfg.standardLeadTime) {
      shiftedPipeline.push(0);
    }

    const availableStock = openingOnHandBeforeArrival + arrivedUnits;

    // 2. New customer demand + any prior backlog is evaluated against On-Hand Inventory
    const newDemand = demandPoint.demand[sku];
    const priorBacklog = skuState.backlog;
    const totalRequired = newDemand + priorBacklog;
    const fulfilledUnits = Math.min(availableStock, totalRequired);
    const unfulfilledUnits = totalRequired - fulfilledUnits;
    const endingOnHand = availableStock - fulfilledUnits;

    let lostSaleUnits = 0;
    let endingBacklog = 0;
    if (cfg.stockoutMode === 'lost_sale') {
      lostSaleUnits = unfulfilledUnits;
      endingBacklog = 0;
    } else {
      lostSaleUnits = 0;
      endingBacklog = unfulfilledUnits;
    }

    // 3. Calculate Revenue, COGS, Holding, Ordering/Air, Backlog, Goodwill, Missed Sales
    const revenue = fulfilledUnits * cfg.sellingPrice;
    const cogs = fulfilledUnits * cfg.unitCost;
    const grossProfit = revenue - cogs;

    const holdingCost = endingOnHand * cfg.holdingCostPerUnit;
    const standardOrderCost = order.standardQty > 0 ? cfg.standardOrderFee : 0;
    // Pre-game Opening Air Freight order (first air order) is free of air surcharge
    const airFreightCost = order.airQty * cfg.airFreightSurcharge;
    const backlogPenalty = endingBacklog * cfg.backlogPenaltyPerUnit;
    const goodwillPenalty = lostSaleUnits * cfg.goodwillPenaltyPerUnit;

    const operatingFrictionCost =
      holdingCost + standardOrderCost + airFreightCost + backlogPenalty;
    const missedSalesRevenue = lostSaleUnits * cfg.sellingPrice;
    const netProfit = grossProfit - operatingFrictionCost - goodwillPenalty;

    // 4. Newly placed Standard and Air-Freight orders enter the Visual Pipeline Conveyor Belt
    // at their respective lead-time slots:
    // Air freight (LT=1) -> index 0 (arrives start of next month)
    // Standard (LT=k) -> index k-1 (arrives start of month t+k)
    if (order.airQty > 0 && cfg.airFreightAllowed) {
      shiftedPipeline[0] += order.airQty;
    }
    if (order.standardQty > 0) {
      shiftedPipeline[cfg.standardLeadTime - 1] += order.standardQty;
    }

    // Update runtime SKU state
    skuState.onHand = endingOnHand;
    skuState.pipeline = shiftedPipeline;
    skuState.backlog = endingBacklog;
    skuState.lastDemand = newDemand;
    skuState.lastFulfilled = fulfilledUnits;
    skuState.lastLostSales = lostSaleUnits;
    skuState.lastBacklogAdded = Math.max(0, endingBacklog - priorBacklog);
    skuState.lastArrived = arrivedUnits;

    // Build visceral turn event pill
    let event: SkuTurnEvent;
    if (lostSaleUnits > 0) {
      event = {
        kind: 'lost_sale',
        label: `Lost Sale (${lostSaleUnits} u)`,
        rupeeImpact: -(lostSaleUnits * (cfg.baseMargin + cfg.goodwillPenaltyPerUnit)),
      };
    } else if (endingBacklog > 0) {
      event = {
        kind: 'backlog_hit',
        label: `Backlog SLA Hit (${endingBacklog} u)`,
        rupeeImpact: -backlogPenalty,
      };
    } else if (newDemand === 0 && priorBacklog === 0) {
      event = {
        kind: 'zero_demand',
        label: 'Zero Demand Month',
        rupeeImpact: -holdingCost,
      };
    } else if (arrivedUnits > 0 && openingOnHandBeforeArrival < totalRequired) {
      event = {
        kind: 'air_saved',
        label:
          openingAirOrderApplied > 0
            ? 'Opening Air Saved Order'
            : 'Pipeline Saved Order',
        rupeeImpact: grossProfit - airFreightCost,
      };
    } else {
      event = {
        kind: 'fulfilled',
        label: '100% Fulfilled',
        rupeeImpact: netProfit,
      };
    }

    bySku[sku] = {
      sku,
      openingOnHand: openingOnHandBeforeArrival,
      arrivedUnits,
      availableStock,
      newDemand,
      priorBacklog,
      totalRequired,
      fulfilledUnits,
      lostSaleUnits,
      endingBacklog,
      endingOnHand,
      standardOrderPlaced: order.standardQty,
      airOrderPlaced: order.airQty,
      openingAirOrderApplied,
      revenue,
      cogs,
      grossProfit,
      holdingCost,
      standardOrderCost,
      airFreightCost,
      backlogPenalty,
      goodwillPenalty,
      operatingFrictionCost,
      missedSalesRevenue,
      netProfit,
      event,
    };

    monthDemandUnits += totalRequired;
    monthFulfilledUnits += fulfilledUnits;
    monthLostSaleUnits += lostSaleUnits;
    monthEndingBacklogUnits += endingBacklog;
    monthEndingOnHandUnits += endingOnHand;
    monthEndingInvValue += endingOnHand * cfg.unitCost;
    monthAvgInvValue += ((availableStock + endingOnHand) / 2) * cfg.unitCost;

    monthRevenue += revenue;
    monthCogs += cogs;
    monthGrossProfit += grossProfit;
    monthHoldingCost += holdingCost;
    monthStandardOrderCost += standardOrderCost;
    monthAirFreightCost += airFreightCost;
    monthBacklogPenalty += backlogPenalty;
    monthGoodwillPenalty += goodwillPenalty;
    monthOperatingFriction += operatingFrictionCost;
    monthMissedSalesRevenue += missedSalesRevenue;
    monthNetProfit += netProfit;
    monthOrdersPlacedUnits += order.standardQty + order.airQty;
  }

  const cumNetProfit = state.cumulative.netProfit + monthNetProfit;
  const cumGrossProfit = state.cumulative.grossProfit + monthGrossProfit;
  const cumRevenue = state.cumulative.revenue + monthRevenue;
  const cumCogs = state.cumulative.cogs + monthCogs;
  const cumMissedSales = state.cumulative.missedSalesRevenue + monthMissedSalesRevenue;
  const cumFriction = state.cumulative.operatingFrictionCost + monthOperatingFriction;
  const cumHolding = state.cumulative.holdingCost + monthHoldingCost;
  const cumStdOrder = state.cumulative.standardOrderCost + monthStandardOrderCost;
  const cumAir = state.cumulative.airFreightCost + monthAirFreightCost;
  const cumBacklog = state.cumulative.backlogPenalty + monthBacklogPenalty;
  const cumGoodwill = state.cumulative.goodwillPenalty + monthGoodwillPenalty;

  // Fill Rate (%): volume fulfilled on time / total new demand (or total demand evaluated)
  // Using sum(newDemand) vs sum(fulfilled on time) OR sum(fulfilledUnits) / sum(newDemand + lost?):
  // Note: When backlog exists, if SKU B has demand 300, fulfills 100 in M1 (200 backlog) and 200 in M2,
  // counting `newDemand` across turns vs `fulfilled` can exceed 100% if backlog from M1 is fulfilled in M2 unless
  // we measure "on-time fill" = min(availableStock, newDemand) OR cap at total newDemand.
  // Actually, counting total demand evaluated each month = `newDemand` and on-time fulfilled =
  // `min(newDemand, max(0, availableStock - priorBacklog))` OR `fulfilled / totalRequired`:
  // Wait: `fulfilled / totalRequired` penalizes backlog twice if unresolved across 2 months, whereas
  // `on-time fulfillment` = `min(newDemand, max(0, availableStock - priorBacklog))` / `newDemand` is strictly in [0%, 100%]!
  // Let's check: in standard supply chain metrics, Fill Rate = (Demand satisfied immediately from stock on hand) / (Total Customer Demand), which is strictly 0%..100%!
  // Wait: what if `totalRequired` is used in single month? Let's verify:
  // If Month 1 newDemand = 400, available = 150 -> on-time fulfilled = 150, backlog = 250.
  // Month 2 newDemand = 30, available = 500 -> priorBacklog (250) is cleared, and all 30 of Month 2's newDemand is satisfied on-time!
  // Total newDemand = 430, total satisfied on time = 150 + 30 = 180 -> Fill Rate = 180/430 = 41.9%!
  // Wait: what if we compare `fulfilledUnits / totalRequired`? In Month 1: 150/400. In Month 2: 280/280 -> (150+280)/(400+280) = 430/680 = 63.2%.
  // Notice the prompt says: "Fill Rate (%) (volume fulfilled on time / total demand)".
  // "volume fulfilled on time / total demand" literally means on-time fulfilled volume / total new demand! Let's compute both or use `onTimeFulfilled / totalNewDemand` cleanly so it NEVER exceeds 100% and accurately reflects "fulfilled on time"!
  // Let's compute exact `monthNewDemand` and `monthOnTimeFulfilled`:
  let monthNewDemand = 0;
  let monthOnTimeFulfilled = 0;
  for (const sku of SKU_IDS) {
    const log = bySku[sku];
    monthNewDemand += log.newDemand;
    const stockLeftForNewDemand = Math.max(0, log.availableStock - log.priorBacklog);
    monthOnTimeFulfilled += Math.min(log.newDemand, stockLeftForNewDemand);
  }

  const cumDemandUnits = state.cumulative.demandUnits + monthNewDemand;
  const cumFulfilledUnits = state.cumulative.fulfilledUnits + monthOnTimeFulfilled;
  const fillRatePct =
    cumDemandUnits > 0 ? (cumFulfilledUnits / cumDemandUnits) * 100 : 100;

  const sumAvgInventoryValue = state.cumulative.sumAvgInventoryValue + monthAvgInvValue;
  const avgInvAcrossTurns = sumAvgInventoryValue / turnNumber;
  const annualizedCogs = (cumCogs / turnNumber) * 12;
  const annualizedTurns =
    avgInvAcrossTurns > 0 ? annualizedCogs / avgInvAcrossTurns : 0;

  const turnLog: MonthlyTurnLog = {
    turnNumber,
    calendarLabel: demandPoint.fullLabel,
    shortLabel: demandPoint.label,
    bySku,
    totals: {
      demandUnits: monthDemandUnits,
      fulfilledUnits: monthFulfilledUnits,
      lostSaleUnits: monthLostSaleUnits,
      endingBacklogUnits: monthEndingBacklogUnits,
      endingOnHandUnits: monthEndingOnHandUnits,
      endingInventoryValue: monthEndingInvValue,
      averageInventoryValue: monthAvgInvValue,
      revenue: monthRevenue,
      cogs: monthCogs,
      grossProfit: monthGrossProfit,
      holdingCost: monthHoldingCost,
      standardOrderCost: monthStandardOrderCost,
      airFreightCost: monthAirFreightCost,
      backlogPenalty: monthBacklogPenalty,
      goodwillPenalty: monthGoodwillPenalty,
      operatingFrictionCost: monthOperatingFriction,
      missedSalesRevenue: monthMissedSalesRevenue,
      netProfit: monthNetProfit,
      ordersPlacedUnits: monthOrdersPlacedUnits,
    },
    cumulative: {
      netProfit: cumNetProfit,
      missedSalesRevenue: cumMissedSales,
      operatingFrictionCost: cumFriction,
      demandUnits: cumDemandUnits,
      fulfilledUnits: cumFulfilledUnits,
      fillRatePct,
      annualizedTurns,
    },
  };

  const completed = turnNumber >= state.horizon;

  return {
    ...state,
    currentMonth: turnNumber + 1,
    completed,
    skus: nextSkus,
    logs: [...state.logs, turnLog],
    cumulative: {
      netProfit: cumNetProfit,
      grossProfit: cumGrossProfit,
      revenue: cumRevenue,
      cogs: cumCogs,
      missedSalesRevenue: cumMissedSales,
      operatingFrictionCost: cumFriction,
      holdingCost: cumHolding,
      standardOrderCost: cumStdOrder,
      airFreightCost: cumAir,
      backlogPenalty: cumBacklog,
      goodwillPenalty: cumGoodwill,
      demandUnits: cumDemandUnits,
      fulfilledUnits: cumFulfilledUnits,
      fillRatePct,
      annualizedTurns,
      sumAvgInventoryValue,
    },
  };
}
