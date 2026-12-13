import type { SkuId } from './constants';

export type HorizonMonths = 12 | 24;

export interface MonthlyDemandPoint {
  /** -59..0 for history, 1..24 for active horizon */
  monthIndex: number;
  /** 1..5 for history, 6..7 for active horizon */
  yearNumber: number;
  /** 0..11 */
  monthOfYear: number;
  /** e.g., "Jan Y3", "Dec Y5", "Apr Y6" */
  label: string;
  /** e.g., "Jan Year 6" */
  fullLabel: string;
  demand: Record<SkuId, number>;
}

export interface AnnualDemandPoint {
  yearNumber: number;
  yearLabel: string;
  A: number;
  B: number;
  C: number;
  totalUnits: number;
}

export interface ScenarioData {
  seed: string;
  /** Months -59..0 (60 months = 5 years) */
  history: MonthlyDemandPoint[];
  /** Months -35..0 (36 months, displayed as Years 1-3) */
  history36: MonthlyDemandPoint[];
  /** Years 1..5 */
  annualTrends: AnnualDemandPoint[];
  /** Months 1..24 (24 months, displayed as Years 4-5) */
  future: MonthlyDemandPoint[];
  /** 36-month historical averages per SKU */
  avg36: Record<SkuId, number>;
  /** Initial opening state at Month 0 before any opening air-freight adjustment */
  openingState: Record<SkuId, SkuRuntimeState>;
}

export interface SkuRuntimeState {
  onHand: number;
  /**
   * Pipeline buckets indexed by arrival offset:
   * pipeline[0] = arriving at start of next month (M+1)
   * pipeline[1] = arriving in 2 months (M+2)
   * pipeline[2] = arriving in 3 months (M+3)
   * pipeline[3] = arriving in 4 months (M+4)
   */
  pipeline: number[];
  backlog: number;
  lastDemand: number;
  lastFulfilled: number;
  lastLostSales: number;
  lastBacklogAdded: number;
  lastArrived: number;
}

export interface SkuOrderInput {
  standardQty: number;
  airQty: number;
}

export type TurnOrders = Record<SkuId, SkuOrderInput>;

export type SkuEventKind =
  | 'fulfilled'
  | 'air_saved'
  | 'lost_sale'
  | 'backlog_hit'
  | 'zero_demand';

export interface SkuTurnEvent {
  kind: SkuEventKind;
  label: string;
  rupeeImpact: number;
}

export interface SkuTurnLog {
  sku: SkuId;
  openingOnHand: number;
  arrivedUnits: number;
  availableStock: number;
  newDemand: number;
  priorBacklog: number;
  totalRequired: number;
  fulfilledUnits: number;
  lostSaleUnits: number;
  endingBacklog: number;
  endingOnHand: number;
  standardOrderPlaced: number;
  airOrderPlaced: number;
  openingAirOrderApplied: number;
  revenue: number;
  cogs: number;
  grossProfit: number;
  holdingCost: number;
  standardOrderCost: number;
  airFreightCost: number;
  backlogPenalty: number;
  goodwillPenalty: number;
  operatingFrictionCost: number;
  missedSalesRevenue: number;
  netProfit: number;
  event: SkuTurnEvent;
}

export interface MonthlyTurnLog {
  turnNumber: number; // 1..24
  calendarLabel: string; // e.g., "Jan Year 6"
  shortLabel: string; // e.g., "Jan Y6"
  bySku: Record<SkuId, SkuTurnLog>;
  totals: {
    demandUnits: number;
    fulfilledUnits: number;
    lostSaleUnits: number;
    endingBacklogUnits: number;
    endingOnHandUnits: number;
    endingInventoryValue: number;
    averageInventoryValue: number;
    revenue: number;
    cogs: number;
    grossProfit: number;
    holdingCost: number;
    standardOrderCost: number;
    airFreightCost: number;
    backlogPenalty: number;
    goodwillPenalty: number;
    operatingFrictionCost: number;
    missedSalesRevenue: number;
    netProfit: number;
    ordersPlacedUnits: number;
  };
  cumulative: {
    netProfit: number;
    missedSalesRevenue: number;
    operatingFrictionCost: number;
    demandUnits: number;
    fulfilledUnits: number;
    fillRatePct: number;
    annualizedTurns: number;
  };
}

export interface SimulationState {
  seed: string;
  playerName: string;
  horizon: HorizonMonths;
  currentMonth: number; // 1..horizon while playing, horizon+1 when completed
  completed: boolean;
  openingAirFreight: Record<SkuId, number>;
  skus: Record<SkuId, SkuRuntimeState>;
  logs: MonthlyTurnLog[];
  cumulative: {
    netProfit: number;
    grossProfit: number;
    revenue: number;
    cogs: number;
    missedSalesRevenue: number;
    operatingFrictionCost: number;
    holdingCost: number;
    standardOrderCost: number;
    airFreightCost: number;
    backlogPenalty: number;
    goodwillPenalty: number;
    demandUnits: number;
    fulfilledUnits: number;
    fillRatePct: number;
    annualizedTurns: number;
    sumAvgInventoryValue: number;
  };
}

export interface SessionTelemetryExport {
  schemaVersion: '1.0.0';
  exportedAt: string;
  playerName: string;
  scenarioSeed: string;
  horizonMonths: HorizonMonths;
  openingAirFreight: Record<SkuId, number>;
  openingState: Record<SkuId, SkuRuntimeState>;
  monthlyLogs: MonthlyTurnLog[];
  finalSummary: SimulationState['cumulative'];
  botComparison: {
    botSummary: SimulationState['cumulative'];
    compositeScore: number;
    archetype: string;
  };
}
