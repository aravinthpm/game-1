import { describe, expect, it } from 'vitest';
import { getTurnCalendarInfo, runOptimalBot } from './bot';
import { computeScorecard } from './scoring';
import {
  createInitialSimulationState,
  executeMonthTurn,
  generateScenario,
} from './simulation';

describe('Supply Chain Simulation Engine', () => {
  it('generates identical deterministic historical and future demand for the same seed', () => {
    const s1 = generateScenario('SC-2026-ALPHA');
    const s2 = generateScenario('SC-2026-ALPHA');
    const s3 = generateScenario('SC-2026-BETA');

    expect(s1.history).toEqual(s2.history);
    expect(s1.future).toEqual(s2.future);
    expect(s1.history.length).toBe(60);
    expect(s1.history36.length).toBe(36);
    expect(s1.future.length).toBe(24);
    expect(s1.future).not.toEqual(s3.future);
  });

  it('enforces exact lead times and blocks air freight on SKU C', () => {
    const scenario = generateScenario('SC-2026-ALPHA');
    let state = createInitialSimulationState(scenario, 'Tester', 12, {
      A: 50,
      B: 20,
      C: 99, // must be sanitized to 0
    });

    expect(state.openingAirFreight.C).toBe(0);
    expect(state.skus.A.onHand).toBe(scenario.openingState.A.onHand + 50);

    // Month 1: verify pre-game opening air order has ₹0 air surcharge when no in-game air order is placed
    const m1FreeAir = executeMonthTurn(state, scenario, {
      A: { standardQty: 0, airQty: 0 },
      B: { standardQty: 0, airQty: 0 },
      C: { standardQty: 0, airQty: 0 },
    });
    expect(m1FreeAir.logs[0].totals.airFreightCost).toBe(0);

    // Month 1: place standard orders on A (LT 2), B (LT 3), C (LT 4) and air on A, B (LT 1)
    state = executeMonthTurn(state, scenario, {
      A: { standardQty: 300, airQty: 100 },
      B: { standardQty: 200, airQty: 50 },
      C: { standardQty: 6, airQty: 5 }, // airQty must be ignored
    });

    // After M1: air arrives at start of M2 -> pipeline[0]
    expect(state.skus.A.pipeline[0]).toBe(scenario.openingState.A.pipeline[1] + 100);
    // A std (LT=2) placed in M1 -> arrives start of M3 -> pipeline[1]
    expect(state.skus.A.pipeline[1]).toBe(300);

    // B std (LT=3) placed in M1 -> arrives start of M4 -> pipeline[2]
    expect(state.skus.B.pipeline[2]).toBe(200);
    expect(state.skus.B.pipeline[0]).toBe(scenario.openingState.B.pipeline[1] + 50);

    // C std (LT=4) placed in M1 -> arrives start of M5 -> pipeline[3]; C air ignored
    expect(state.skus.C.pipeline[3]).toBe(6);
    expect(state.skus.C.pipeline[0]).toBe(scenario.openingState.C.pipeline[1]);
  });

  it('reconciles monthly P&L logs and cumulative totals identically', () => {
    const scenario = generateScenario('SC-2026-ALPHA');
    let state = createInitialSimulationState(scenario, 'Audit Team', 12, {
      A: 100,
      B: 50,
      C: 0,
    });

    for (let m = 1; m <= 12; m++) {
      state = executeMonthTurn(state, scenario, {
        A: { standardQty: 500, airQty: m === 8 ? 100 : 0 },
        B: { standardQty: 100, airQty: 0 },
        C: { standardQty: m % 4 === 1 ? 6 : 0, airQty: 0 },
      });
    }

    expect(state.completed).toBe(true);
    expect(state.logs.length).toBe(12);

    const sumNet = state.logs.reduce((acc, l) => acc + l.totals.netProfit, 0);
    const sumFriction = state.logs.reduce(
      (acc, l) => acc + l.totals.operatingFrictionCost,
      0
    );
    const sumGross = state.logs.reduce((acc, l) => acc + l.totals.grossProfit, 0);
    const sumGoodwill = state.logs.reduce((acc, l) => acc + l.totals.goodwillPenalty, 0);

    expect(sumNet).toBe(state.cumulative.netProfit);
    expect(sumFriction).toBe(state.cumulative.operatingFrictionCost);
    expect(sumGross - sumFriction - sumGoodwill).toBe(state.cumulative.netProfit);
  });

  it('runs the non-clairvoyant Optimal Bot benchmark across 12M and 24M horizons', () => {
    const scenario = generateScenario('SC-2026-ALPHA');
    const bot12 = runOptimalBot(scenario, 12);
    const bot24 = runOptimalBot(scenario, 24);

    expect(bot12.completed).toBe(true);
    expect(bot12.logs.length).toBe(12);
    expect(bot12.cumulative.netProfit).toBeGreaterThan(0);
    expect(bot12.cumulative.fillRatePct).toBeGreaterThan(80);
    expect(bot12.cumulative.annualizedTurns).toBeGreaterThan(2);

    expect(bot24.completed).toBe(true);
    expect(bot24.logs.length).toBe(24);
    expect(bot24.cumulative.netProfit).toBeGreaterThan(bot12.cumulative.netProfit);

    const selfScore = computeScorecard(bot12, bot12);
    expect(selfScore.compositeScore).toBeGreaterThanOrEqual(85);
    expect(selfScore.compositeScore).toBeLessThanOrEqual(100);
  });

  it('produces realistic balanced KPIs for Optimal Bot across multiple seeds', () => {
    for (const seed of ['SC-2026-ALPHA', 'SC-2026-DELTA', 'SC-2026-SIGMA']) {
      const sc = generateScenario(seed);
      const bot = runOptimalBot(sc, 12);
      // Verify healthy fill rate, positive net profit, and realistic turns
      expect(bot.cumulative.netProfit).toBeGreaterThan(1500000);
      expect(bot.cumulative.fillRatePct).toBeGreaterThanOrEqual(85);
      expect(bot.cumulative.annualizedTurns).toBeGreaterThanOrEqual(3.5);
      expect(bot.cumulative.annualizedTurns).toBeLessThanOrEqual(11);
    }
  });
});

describe('calendar labels', () => {
  it('labels the 36-month history Y1-Y3 and played months Y4-Y5', () => {
    const scenario = generateScenario('SC-TEST-LABELS');

    const histYears = new Set(
      scenario.history36.map((p) => p.label.split(' ')[1])
    );
    expect([...histYears].sort()).toEqual(['Y1', 'Y2', 'Y3']);

    // Played months must agree with the header clock (getTurnCalendarInfo).
    for (const turn of [1, 12, 13, 24]) {
      expect(scenario.future[turn - 1].label).toBe(getTurnCalendarInfo(turn).label);
    }
  });
});
