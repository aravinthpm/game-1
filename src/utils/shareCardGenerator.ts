import type { ScoreBreakdown } from '../engine/scoring';
import type { SimulationState } from '../engine/types';
import { formatINRCompact } from './formatters';

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Renders a crisp 1200x628 LinkedIn-ready Achievement Card PNG as a data URL.
 */
export function generateLinkedInAchievementPng(
  playerState: SimulationState,
  botState: SimulationState,
  score: ScoreBreakdown
): string {
  const width = 1200;
  const height = 628;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // 1. Background gradient (Executive Deep Navy -> Indigo)
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#020617');
  bg.addColorStop(0.6, '#0f172a');
  bg.addColorStop(1, '#1e1b4b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle grid pattern
  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 1;
  for (let gx = 0; gx < width; gx += 40) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, height);
    ctx.stroke();
  }
  for (let gy = 0; gy < height; gy += 40) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
    ctx.stroke();
  }

  // Glow accent
  const glow = ctx.createRadialGradient(980, 120, 10, 980, 120, 380);
  glow.addColorStop(0, 'rgba(16, 185, 129, 0.22)');
  glow.addColorStop(1, 'rgba(16, 185, 129, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  const beatBot = playerState.cumulative.netProfit >= botState.cumulative.netProfit;

  // 2. Top Header Pills
  roundRect(ctx, 56, 44, 340, 34, 17);
  ctx.fillStyle = 'rgba(99, 102, 241, 0.24)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(129, 140, 248, 0.5)';
  ctx.stroke();
  ctx.fillStyle = '#c7d2fe';
  ctx.font = 'bold 14px Inter, system-ui, sans-serif';
  ctx.fillText('S&OP ARENA • DEMAND PLANNING SIM', 76, 66);

  // Seed & Horizon Pill
  const seedText = `SEED: ${playerState.seed} • ${playerState.horizon} MONTHS`;
  roundRect(ctx, 412, 44, 300, 34, 17);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fill();
  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 13px monospace';
  ctx.fillText(seedText, 430, 66);

  // Beat Bot Status Pill (top right)
  roundRect(ctx, 855, 44, 289, 36, 18);
  ctx.fillStyle = beatBot ? 'rgba(16, 185, 129, 0.25)' : 'rgba(245, 158, 11, 0.22)';
  ctx.fill();
  ctx.strokeStyle = beatBot ? '#34d399' : '#fbbf24';
  ctx.stroke();
  ctx.fillStyle = beatBot ? '#6ee7b7' : '#fde68a';
  ctx.font = 'bold 14px Inter, system-ui, sans-serif';
  ctx.fillText(
    beatBot ? '🏆 OUTPERFORMED OPTIMAL BOT' : '⚡ CHALLENGED OPTIMAL BOT',
    876,
    67
  );

  // 3. Player Name + Archetype
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 42px Inter, system-ui, sans-serif';
  ctx.fillText(playerState.playerName.slice(0, 28), 56, 140);

  ctx.fillStyle = '#34d399';
  ctx.font = 'bold 22px Inter, system-ui, sans-serif';
  ctx.fillText(`Archetype: ${score.archetype}`, 56, 178);

  // 4. Score Badge Box (Left)
  roundRect(ctx, 56, 212, 235, 172, 20);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.stroke();

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 13px Inter, system-ui, sans-serif';
  ctx.fillText('COMPOSITE SCORE', 82, 244);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 72px Inter, system-ui, sans-serif';
  ctx.fillText(`${score.compositeScore}`, 80, 326);

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 24px Inter, system-ui, sans-serif';
  ctx.fillText('/ 100', 184, 326);

  const delta = playerState.cumulative.netProfit - botState.cumulative.netProfit;
  ctx.fillStyle = delta >= 0 ? '#34d399' : '#fca5a5';
  ctx.font = 'bold 14px Inter, system-ui, sans-serif';
  ctx.fillText(
    `${delta >= 0 ? '+' : ''}${formatINRCompact(delta)} vs. Bot`,
    82,
    364
  );

  // 5. 4 Executive Metric Tiles (Center)
  const metrics = [
    {
      label: 'TRUE NET PROFIT',
      val: formatINRCompact(playerState.cumulative.netProfit),
      color: '#34d399',
    },
    {
      label: 'FILL RATE',
      val: `${playerState.cumulative.fillRatePct.toFixed(1)}%`,
      color: '#60a5fa',
    },
    {
      label: 'FRICTION COST',
      val: formatINRCompact(playerState.cumulative.operatingFrictionCost),
      color: '#fbbf24',
    },
    {
      label: 'INVENTORY TURNS',
      val: `${playerState.cumulative.annualizedTurns.toFixed(2)}x`,
      color: '#a78bfa',
    },
  ];

  metrics.forEach((m, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const mx = 315 + col * 212;
    const my = 212 + row * 90;
    roundRect(ctx, mx, my, 198, 80, 16);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 11px Inter, system-ui, sans-serif';
    ctx.fillText(m.label, mx + 16, my + 26);

    ctx.fillStyle = m.color;
    ctx.font = '800 26px Inter, system-ui, sans-serif';
    ctx.fillText(m.val, mx + 16, my + 60);
  });

  // 6. Embedded Mini Cumulative Profit Chart (Right)
  const cx = 755;
  const cy = 212;
  const cw = 390;
  const ch = 262;
  roundRect(ctx, cx, cy, cw, ch, 20);
  ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.stroke();

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 14px Inter, system-ui, sans-serif';
  ctx.fillText('Cumulative Profit: You vs. Optimal Bot', cx + 20, cy + 30);

  // Legend
  ctx.fillStyle = '#34d399';
  ctx.fillRect(cx + 20, cy + 44, 16, 4);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 11px Inter, system-ui, sans-serif';
  ctx.fillText('You', cx + 42, cy + 50);

  ctx.fillStyle = '#818cf8';
  ctx.fillRect(cx + 90, cy + 44, 16, 4);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('Optimal Bot', cx + 112, cy + 50);

  const pSeries = playerState.logs.map((l) => l.cumulative.netProfit);
  const bSeries = botState.logs.map((l) => l.cumulative.netProfit);
  const allVals = [...pSeries, ...bSeries, 0];
  const minV = Math.min(...allVals);
  const maxV = Math.max(...allVals, 1);
  const span = Math.max(1, maxV - minV);

  const plotX = cx + 22;
  const plotY = cy + 70;
  const plotW = cw - 44;
  const plotH = ch - 94;

  const toX = (i: number) =>
    plotX + (i / Math.max(1, pSeries.length - 1)) * plotW;
  const toY = (v: number) => plotY + plotH - ((v - minV) / span) * plotH;

  // Baseline grid
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  for (let k = 0; k <= 3; k++) {
    const gy = plotY + (k / 3) * plotH;
    ctx.beginPath();
    ctx.moveTo(plotX, gy);
    ctx.lineTo(plotX + plotW, gy);
    ctx.stroke();
  }

  // Bot dashed line
  if (bSeries.length > 1) {
    ctx.save();
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = '#818cf8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    bSeries.forEach((v, i) => {
      if (i === 0) ctx.moveTo(toX(i), toY(v));
      else ctx.lineTo(toX(i), toY(v));
    });
    ctx.stroke();
    ctx.restore();
  }

  // Player solid line + soft area
  if (pSeries.length > 1) {
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    pSeries.forEach((v, i) => {
      if (i === 0) ctx.moveTo(toX(i), toY(v));
      else ctx.lineTo(toX(i), toY(v));
    });
    ctx.stroke();
  }

  // 7. Bottom Call-to-Action Footer
  roundRect(ctx, 56, 502, 1088, 76, 18);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px Inter, system-ui, sans-serif';
  ctx.fillText(
    `Can you beat ${score.compositeScore}/100 on Seed ${playerState.seed}?`,
    80,
    538
  );

  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 14px Inter, system-ui, sans-serif';
  ctx.fillText(
    '3-SKU Demand Planning Simulation • Seasonal Runners, Lumpy B2B & Heavy Spares • Zero Future Sight',
    80,
    562
  );

  return canvas.toDataURL('image/png');
}

export function generateLinkedInPostText(
  playerState: SimulationState,
  botState: SimulationState,
  score: ScoreBreakdown,
  challengeUrl: string
): string {
  const beatBot = playerState.cumulative.netProfit >= botState.cumulative.netProfit;
  const delta = playerState.cumulative.netProfit - botState.cumulative.netProfit;
  const headline = beatBot
    ? `🏆 I just beat the Optimal Bot in the S&OP Arena Demand Planning Simulation!`
    : `📊 Just completed the ${playerState.horizon}-Month S&OP Arena Demand Planning Challenge!`;

  return [
    headline,
    ``,
    `• Composite Score: ${score.compositeScore}/100 (${score.archetype})`,
    `• True Net Profit: ${formatINRCompact(playerState.cumulative.netProfit)} (${delta >= 0 ? '+' : ''}${formatINRCompact(delta)} vs. Optimal Bot)`,
    `• Customer Fill Rate: ${playerState.cumulative.fillRatePct.toFixed(1)}%`,
    `• Operating Friction: ${formatINRCompact(playerState.cumulative.operatingFrictionCost)} | Turns: ${playerState.cumulative.annualizedTurns.toFixed(2)}x`,
    ``,
    `Managed 3 SKUs with different lead times (2m Truck, 3m Ocean, 4m Heavy Rail) using only 36 months of historical demand—zero future sight.`,
    ``,
    `Think you can beat my score on exact Seed "${playerState.seed}"? Try it here:`,
    challengeUrl,
    ``,
    `#SupplyChain #DemandPlanning #SOP #InventoryManagement #OperationsResearch`,
  ].join('\n');
}
