import { useMemo, useRef, useState } from 'react';
import { ScreenGameplay } from './components/ScreenGameplay';
import { ScreenScorecard } from './components/ScreenScorecard';
import { ScreenSetup } from './components/ScreenSetup';
import { runOptimalBot } from './engine/bot';
import type { SkuId } from './engine/constants';
import { publishAttempt } from './engine/leaderboardApi';
import { generateRandomSeedCode } from './engine/prng';
import {
  computeScorecard,
  loadSeedAttempts,
  type AttemptRecord,
} from './engine/scoring';
import {
  createInitialSimulationState,
  executeMonthTurn,
  generateScenario,
} from './engine/simulation';
import type { HorizonMonths, SimulationState, TurnOrders } from './engine/types';

type ScreenMode = 'setup' | 'gameplay' | 'scorecard';

function getInitialQueryParams(): { seed: string; horizon: HorizonMonths } {
  try {
    const params = new URLSearchParams(window.location.search);
    const seedParam = params.get('seed')?.trim().toUpperCase();
    const horizonParam = params.get('horizon');
    return {
      seed: seedParam || 'SC-2026-ALPHA',
      horizon: horizonParam === '24' ? 24 : 12,
    };
  } catch {
    return { seed: 'SC-2026-ALPHA', horizon: 12 };
  }
}

export function App() {
  const initialParams = useMemo(() => getInitialQueryParams(), []);

  const [screen, setScreen] = useState<ScreenMode>('setup');
  const [playerName, setPlayerName] = useState<string>('Team Alpha');
  const [seed, setSeed] = useState<string>(initialParams.seed);
  const [horizon, setHorizon] = useState<HorizonMonths>(initialParams.horizon);
  const [openingAir, setOpeningAir] = useState<Record<SkuId, number>>({
    A: 0,
    B: 0,
    C: 0,
  });

  const [simState, setSimState] = useState<SimulationState | null>(null);
  const [botState, setBotState] = useState<SimulationState | null>(null);
  const [attempts, setAttempts] = useState<AttemptRecord[]>(() =>
    loadSeedAttempts(initialParams.seed)
  );

  const scenario = useMemo(() => generateScenario(seed), [seed]);

  /** Month already submitted, so a double-click cannot replay the turn. */
  const submittedMonthRef = useRef(0);

  const handleSeedChange = (newSeed: string) => {
    setSeed(newSeed);
    setOpeningAir({ A: 0, B: 0, C: 0 });
    setAttempts(loadSeedAttempts(newSeed));
  };

  const handleRandomizeSeed = () => {
    const fresh = generateRandomSeedCode();
    handleSeedChange(fresh);
  };

  const handleOpeningAirChange = (sku: SkuId, qty: number) => {
    setOpeningAir((prev) => ({
      ...prev,
      [sku]: sku === 'C' ? 0 : Math.max(0, Math.floor(qty)),
    }));
  };

  const handleStartGame = () => {
    submittedMonthRef.current = 0;
    const initial = createInitialSimulationState(
      scenario,
      playerName,
      horizon,
      openingAir
    );
    setSimState(initial);
    setBotState(null);
    setScreen('gameplay');
  };

  const handleSubmitTurn = (orders: TurnOrders) => {
    if (!simState || simState.completed) return;
    if (submittedMonthRef.current === simState.currentMonth) return;
    submittedMonthRef.current = simState.currentMonth;
    const nextState = executeMonthTurn(simState, scenario, orders);
    setSimState(nextState);

    if (nextState.completed) {
      const computedBot = runOptimalBot(scenario, nextState.horizon);
      setBotState(computedBot);

      const score = computeScorecard(nextState, computedBot);
      const record: AttemptRecord = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toISOString(),
        playerName: nextState.playerName,
        seed: nextState.seed,
        horizon: nextState.horizon,
        compositeScore: score.compositeScore,
        netProfit: nextState.cumulative.netProfit,
        botNetProfit: computedBot.cumulative.netProfit,
        fillRatePct: nextState.cumulative.fillRatePct,
        operatingFrictionCost: nextState.cumulative.operatingFrictionCost,
        annualizedTurns: nextState.cumulative.annualizedTurns,
        archetype: score.archetype,
      };
      // Update synchronously from localStorage, and fire-and-forget cloud sync if configured
      setAttempts([record, ...loadSeedAttempts(nextState.seed)]);
      void publishAttempt(record).then((updated) => {
        setAttempts(updated);
      });
      setScreen('scorecard');
    }
  };

  const handleReplaySameSeed = () => {
    setOpeningAir({ A: 0, B: 0, C: 0 });
    setSimState(null);
    setBotState(null);
    setAttempts(loadSeedAttempts(seed));
    setScreen('setup');
  };

  const handleNewScenarioSeed = () => {
    const fresh = generateRandomSeedCode();
    handleSeedChange(fresh);
    setSimState(null);
    setBotState(null);
    setScreen('setup');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {screen === 'setup' && (
        <ScreenSetup
          playerName={playerName}
          onPlayerNameChange={setPlayerName}
          seed={seed}
          onSeedChange={handleSeedChange}
          onRandomizeSeed={handleRandomizeSeed}
          horizon={horizon}
          onHorizonChange={setHorizon}
          scenario={scenario}
          openingAir={openingAir}
          onOpeningAirChange={handleOpeningAirChange}
          attempts={attempts}
          onStartGame={handleStartGame}
        />
      )}

      {screen === 'gameplay' && simState && (
        <ScreenGameplay
          state={simState}
          scenario={scenario}
          onSubmitTurn={handleSubmitTurn}
          onResetToSetup={() => setScreen('setup')}
        />
      )}

      {screen === 'scorecard' && simState && botState && (
        <ScreenScorecard
          playerState={simState}
          botState={botState}
          scenario={scenario}
          attempts={attempts}
          onReplaySameSeed={handleReplaySameSeed}
          onNewScenarioSeed={handleNewScenarioSeed}
        />
      )}
    </div>
  );
}

export default App;
