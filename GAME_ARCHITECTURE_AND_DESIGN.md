# S&OP Arena — 3-SKU Monthly Supply Chain & Demand Planning Simulation

> **Purpose of This Document:** Complete technical, economic, mathematical, and UX specification of the application as currently implemented—designed so you (or an external LLM reviewer) can audit gameplay fairness, economics, bot optimality, UI friction, and opportunities for further improvement.

---

## 1. Tech Stack & Project Structure

- **Frontend:** React 19 + TypeScript + Vite 7 + Tailwind CSS v4 + Lucide React + Recharts
- **Testing:** Vitest (`src/engine/simulation.test.ts`)
- **State Persistence:**
  - In-memory turn-by-turn `SimulationState` with structured `SessionTelemetryExport` JSON export (`schemaVersion: "1.0.0"`, ready for Firebase/Supabase ingestion).
  - Browser `localStorage` (`sop_arena_attempts_v1::<SEED>`) storing runs per Scenario Seed + supporting classroom JSON import/export for Seed-Wise and Overall Leaderboards.

### Key Source Files
| File | Responsibility |
| :--- | :--- |
| `src/engine/prng.ts` | FNV-1a string hash (`hashSeed`), `mulberry32` deterministic PRNG, Box-Muller `normalNoise`, `randInt`, `generateRandomSeedCode`. |
| `src/engine/constants.ts` | SKU personas, economic parameters, lead times, holding/penalty rates, and SKU A seasonal factors (`SKU_A_SEASONAL_FACTORS`). |
| `src/engine/types.ts` | Strongly typed data contracts for Scenario, Runtime State, Turn Logs, Cumulative KPIs, and JSON Telemetry Export. |
| `src/engine/simulation.ts` | Deterministic 84-month scenario generator (`-59..24`), Cold-Start opening buffer/pipeline setup, and `executeMonthTurn`. |
| `src/engine/bot.ts` | Non-clairvoyant `runOptimalBot` benchmark policy (zero future demand sight). |
| `src/engine/scoring.ts` | 100-point weighted scorecard (`computeScorecard`), Archetypes, `generateDiagnosticInsights`, and `localStorage` attempt/leaderboard helpers. |
| `src/engine/leaderboardApi.ts` | Cloud-ready Supabase REST + `localStorage` hybrid leaderboard sync (`publishAttempt`, `fetchLeaderboard`) and URL challenge links (`?seed=...&horizon=...`). |
| `src/utils/formatters.ts` | Indian numbering formatting (`formatINR`, `formatINRCompact`), TSV/CSV/Markdown clipboard serializers, file download helper. |
| `src/utils/shareCardGenerator.ts` | Native HTML5 Canvas generator producing a 1200×628 LinkedIn Achievement Card PNG (with embedded Cumulative Profit You vs. Bot chart) + LinkedIn post composer. |
| `supabase_schema.sql` | Optional one-shot SQL schema for enabling a live global online leaderboard via Supabase (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`). |
| `src/components/ScreenSetup.tsx` | Screen A (Month 0 Briefing): team/seed/horizon controls, full-word rules & scoring guide, 36M explorer, opening buffer & free opening air order. |
| `src/components/HistoricalExplorer.tsx` | 36-Month Demand chart, Jan–Dec YoY comparison, clean numeric 36M copyable table, and **SKU Specs & Model Export** table. |
| `src/components/ScreenGameplay.tsx` | Screen B (Cockpit): fixed sticky top KPI header, pipeline notation guide, 3 clickable SKU cards, inline `step=1` inputs, Excel row paste, turn summary strip. |
| `src/components/SkuPlanningModal.tsx` | Click-a-SKU pop-up modal: `Jan–Dec` rows × Years (`Year 1–3 Hist` + `Year 4/5 Active`), separate pre-filled arrival display vs new order inputs with live `+Draft` arrival projection in destination months. |
| `src/components/ScreenScorecard.tsx` | Screen C (End-of-Game): trophy score, Run Diagnostics ("What You Did Right / Where Margin Was Lost"), Bot comparison, 4 diagnostic charts, full ledger, JSON export. |
| `src/components/LeaderboardModal.tsx` | Seed-Wise Leaderboard (with Optimal Bot ghost row) & Overall Leaderboard across all seeds, plus JSON import/export & Excel copy. |
| `src/components/WalkthroughModal.tsx` | 5-step interactive onboarding walkthrough covering mission, SKU personas, lead times, `M+0/M+1/...` pipeline slots, click-to-order sheet, and scoring math. |
| `src/components/TurnLedgerTable.tsx` | Full turn-by-turn operational & P&L ledger with Excel/Sheets TSV, Markdown, and CSV copy/download. |
| `src/components/CopyTableButton.tsx` | Reusable one-click clipboard copy (TSV for Excel/Sheets, Markdown) and CSV download control. |

---

## 2. Deterministic Demand Generation & Scenario Seeding

Every scenario seed string (e.g., `SC-2026-ALPHA`) spawns three independent `mulberry32` PRNG streams (`${seed}::SKU_A`, `${seed}::SKU_B`, `${seed}::SKU_C`) so changing or sampling one SKU never perturbs another.

- **Timeline:**
  - Internal generator produces `monthIndex` `-59..0` (history) and `1..24` (active simulation).
  - **UI Historical Display:** Strictly shows the **36-month ERP history** (Months `-35..0`, labeled **Year 1, Year 2, Year 3 (Hist)**).
  - **UI Active Horizon:** **Year 4** (`Months 1–12`, Sprint) and **Year 5** (`Months 13–24`, Marathon).
- **Exact Demand Formulas (Zero Spoilers Exposed in UI):**
  - **SKU A (`Smart Energy Meters` — Fast-Moving Consumer Good):**
    `max(0, round((480 * (1 + 0.05 * yearIndex)) * seasonalFactor[monthOfYear] + N(0, 40)))`
    where `seasonalFactor` dips to `0.80` in Feb–Mar and peaks at `1.45–1.60` in Aug–Nov.
  - **SKU B (`Commercial HVAC Compressors` — B2B Project & Service Mover):**
    80% probability of `randInt(15, 45)`; 20% probability of `randInt(280, 520)`.
  - **SKU C (`Heavy Substation Transformers` — Critical Heavy Spare Part):**
    72% probability of `0`; 28% probability of `randInt(4, 11)`.

*(Note: All descriptive hints, spike warnings, average/peak preset buttons, and seasonal weather badges were intentionally removed from the UI so players must analyze the 36-month data themselves.)*

---

## 3. Product Economics, Lead Times & Cold-Start Rules

### SKU Parameters (`src/engine/constants.ts`)
| Attribute | SKU A (`Smart Energy Meters`) | SKU B (`Commercial HVAC Compressors`) | SKU C (`Heavy Substation Transformers`) |
| :--- | :--- | :--- | :--- |
| **Persona** | Fast-Moving Consumer Good | B2B Project & Service Mover | Critical Heavy Spare Part |
| **Unit Cost** | ₹1,000 | ₹4,000 | ₹25,000 |
| **Selling Price** | ₹1,300 | ₹6,200 | ₹40,000 |
| **Base Margin** | ₹300 / unit | ₹2,200 / unit | ₹15,000 / unit |
| **Standard Transport & Lead Time** | `2 months by Truck / Rail` | `3 months by Ocean Freight` | `4 months by Heavy Rail Freight` |
| **Standard Order Fixed Fee** | ₹500 / order | ₹1,500 / order | ₹3,000 / order |
| **Air Freight** | `1 month by Air` (+₹180/u) | `1 month by Air` (+₹900/u) | **Disabled** (*Exceeds Air Cargo Weight Limit*) |
| **Holding Cost** | ₹30 / unit / month | ₹120 / unit / month | ₹625 / unit / month |
| **Stockout Rule** | **Lost Sale** (loses ₹300 margin + ₹50/u goodwill) | **Backlog** (carries over + ₹400/u/mo SLA penalty) | **Contractual Backlog** (carries over + ₹2,500/u/mo SLA penalty) |

### Cold-Start Buffer & Free First Air Freight
- **Opening On-Hand Inventory (~1.5–2.0 Months Buffer):**
  - SKU A: `round(1.75 * avg36.A)` (~1,130 units)
  - SKU B: `round(1.75 * avg36.B)` (~180 units)
  - SKU C: `max(5, round(2.0 * avg36.C))` (~5 units)
- **Inherited Pipeline:** Pre-filled `M+0` (arriving start of Month 1) and `M+1` (arriving start of Month 2) shipments based on historical baseline averages.
- **First Air Order Free:** Any **Opening Air Freight** order placed at Month 0 (arriving Day 1 of Month 1) incurs **₹0 Air Freight Surcharge**. Mid-game Air Freight orders placed in Months 1..24 pay the standard per-unit surcharge.

---

## 4. Pipeline Mechanics & Turn Execution Sequence

### Pipeline Slot Meaning
- **`M+0` (Arriving This Month):** Enters `On-Hand Inventory` immediately at Step 1 when the current month resolves.
- **`M+1` (Arriving Next Month):** 1 month away. In-game **Air Freight** orders placed this turn enter `M+1` (arriving start of next month).
- **`M+2` / `M+3` / `M+4`:** 2, 3, or 4 months away. Standard orders enter slot `M+(LeadTime)` (`M+2` for SKU A, `M+3` for SKU B, `M+4` for SKU C).

### Monthly 5-Step Resolution (`executeMonthTurn`)
1. `arrived = pipeline[0]` (`M+0`) moves into `On-Hand`, and remaining pipeline slots shift left by 1.
2. `totalRequired = newDemand + priorBacklog` is evaluated against `availableStock = openingOnHand + arrived`.
3. `fulfilled = min(availableStock, totalRequired)` generates Revenue and COGS (accrual accounting: unit cost is charged as COGS upon sale so ending inventory is not double-penalized).
4. Costs & Penalties computed:
   - `Holding Cost = endingOnHand * holdingCostPerUnit`
   - `Standard Order Cost = standardQty > 0 ? standardOrderFee : 0`
   - `Air Freight Cost = airQty * airFreightSurcharge` (for turns 1..horizon)
   - `Backlog Penalty = endingBacklog * backlogPenaltyPerUnit`
   - `Goodwill Penalty = lostSaleUnits * goodwillPenaltyPerUnit`
   - `Operating Friction Cost = Holding + Standard Order Fees + Air Freight Cost + Backlog Penalties`
   - `True Net Profit = Gross Profit - Operating Friction Cost - Goodwill Penalty`
5. Newly placed orders enter their shifted pipeline slot (`airQty` → index 0 for next month; `standardQty` → index `standardLeadTime - 1`).

---

## 5. Non-Clairvoyant Optimal Bot (`src/engine/bot.ts`)

The Benchmark Bot receives **zero future demand knowledge**—it uses only the 36–60M historical series plus realized demands up to turn `t - 1` and current pipeline state:

1. **SKU A Policy (Deseasonalized OLS Trend + Seasonal Index + Dynamic Safety Stock):**
   - Computes normalized 12-month seasonal indices from trailing 36 months.
   - Deseasonalizes observed demand and fits an OLS linear trend (`intercept + slope * t`) to forecast `t`, `t+1`, and `t+2`.
   - Sets dynamic safety stock `z * residualSigma` (`z = 1.5` mid-game, tapering to `z = 0.9` in final 3 months).
   - Uses Air Freight (`LT = 1`) only when `M+1` projected stock drops below `0`; places Standard Truck orders (`LT = 2`) whenever `gap >= 25` units and arrival falls within the horizon.
2. **SKU B Policy (Spike-Resilient Newsvendor Base-Stock + Backlog Air Clearance):**
   - Estimates upper-quantile / spike-resilient base-stock target (`320–420` units), tapering cleanly when `remainingMonths <= 4` and stopping standard orders when `remainingMonths < 3`.
   - Triggers 1-month Air Freight immediately when `backlog > 0` (to eliminate recurring ₹400/u/mo SLA penalties) or when near-term cover falls below `95` units with `>= 2` months remaining.
3. **SKU C Policy (Croston + Critical-Ratio Intermittent Buffer):**
   - Computes empirical arrival probability `p` and non-zero order-size quantile (`critical ratio = 2500 / (2500 + 625) = 0.80`), holding a target buffer of `9–12` units plus 4-month expected drain lookahead, tapering near horizon end.

---

## 6. 100-Point Scoring Rubric & Archetypes (`src/engine/scoring.ts`)

- **True Net Profit (40 pts, up to 42 bonus):** 40 pts at `100%` of Bot Net Profit (up to 42 pts if beating Bot by ≥10%); 15 pts at ₹0 break-even; scaled linearly down to 0 pts for heavy losses.
- **Volume Fill Rate (30 pts):** ≥96% = 30 pts; 90% = 20 pts; 80% = 10 pts; <70% = 0 pts (piecewise linear).
- **Operating Friction Cost Efficiency (20 pts):** ≤ Bot friction = 20 pts; scales linearly down to 0 pts at ≥2× Bot friction.
- **Annualized Inventory Turns (10 pts):** `Annualized COGS / Average Inventory Value`. Optimal band `5.5x – 8.5x` = 10 pts; penalized smoothly below `5.5x` or above `8.5x`.
- **Archetypes:**
  - `90–100`: **S&OP Grandmaster**
  - `75–89`: **Disciplined Planner**
  - `55–74`: **Warehouse Hoarder** (if Holding > 50% of Friction) or **Reactive Firefighter**
  - `<55`: **Bullwhip Victim**

---

## 7. User Interaction, Frictionless Ordering & Analytical Exports

### Click-a-SKU Modal (`SkuPlanningModal.tsx`)
- Clicking any SKU card opens a `Jan–Dec` (rows) × `Year 1 (Hist) | Year 2 (Hist) | Year 3 (Hist) | Year 4 (Active) [| Year 5 (Active)]` planning matrix.
- **Separation of Pre-filled Arrivals vs. New Orders:**
  - The current active month row displays `Arriving This Month (M+0 Pre-filled)` separately above the `Order (Std)` and `Air (1m)` inputs (`step=1`, zero forced rounding).
  - Entering an order in the active month immediately renders `+Draft Std` or `+Draft Air` badges inside the **future destination month row** (e.g., ordering SKU A in `Jan` displays `+Draft Std` inside `Mar` and `+Draft Air` inside `Feb`).
  - Completed past months show `Dem | Sold | Arrived | Order Placed` in one unified view.
  - Footer supports one-click `Save & Next SKU` cycling (`A → B → C`).

### Copy/Paste & Modeling Exports
1. **36M Demand Table (Pure Numeric):** Copy-pastes directly into Excel/Sheets/Python (`Month # | Month | Hist Year | Mo (1-12) | SKU A | SKU B | SKU C`).
2. **SKU Specs & Model Export Table:** Exports exact unit costs, margins, lead times, order fees, air surcharges, holding rates, penalties, and opening stock/pipeline for building LP/EOQ/Newsvendor/Croston spreadsheets.
3. **SKU 3-Year Numeric Matrix:** Inside each SKU modal (`Month | Year 1 | Year 2 | Year 3`) for quick seasonal index / percentile calculations.
4. **Overall Turn Ledger & Scorecard Tables:** Tab-separated (`Excel / Sheets`), Markdown, CSV download, plus Excel row paste (`3` or `5` numbers) in the Gameplay cockpit.
5. **Seed-Wise & Overall Leaderboards:** Ranks runs per seed (against the Optimal Bot ghost benchmark) and across all seeds, displaying **True Net Profit**, **Operational Friction Cost**, **Fill Rate %**, and **Turns**, with classroom JSON import/export.

---

## 8. Ideas for Future Quality Audits & Enhancements

When reviewing this spec with another LLM or planning v2 enhancements, consider:
1. **Multi-Player Shared Backend:** Syncing `localStorage` leaderboard + classroom runs to Supabase/Firebase for live multi-device projection during class.
2. **Working Capital / Cash-Flow Constraint Mode:** Optional hard cash budget cap per turn to test working-capital-constrained buying behavior.
3. **Interactive Projected Stock Column in Year 4:** Adding a `Proj. Ending Stock` simulator inside the SKU Planning Modal based on user-entered forecast assumptions (`Forecast` column alongside `Order`).
4. **Supplier Disruption / Lead-Time Uncertainty Toggle:** Optional hard-mode scenario event (e.g., +1 month Ocean delay) for advanced graduate S&OP cohorts.
