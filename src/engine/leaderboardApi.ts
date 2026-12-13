import {
  loadAllAttempts,
  loadSeedAttempts,
  saveSeedAttempt,
  type AttemptRecord,
} from './scoring';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export function isCloudLeaderboardEnabled(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

/**
 * Saves an attempt locally and, if Supabase env vars are configured,
 * also publishes it to the global online leaderboard table (`sop_leaderboard`).
 */
export async function publishAttempt(record: AttemptRecord): Promise<AttemptRecord[]> {
  const localUpdated = saveSeedAttempt(record);

  if (isCloudLeaderboardEnabled()) {
    try {
      await fetch(`${SUPABASE_URL}/rest/v1/sop_leaderboard`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_ANON_KEY!,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({
          id: record.id,
          created_at: record.timestamp,
          player_name: record.playerName,
          seed: record.seed,
          horizon: record.horizon,
          composite_score: record.compositeScore,
          net_profit: Math.round(record.netProfit),
          bot_net_profit: Math.round(record.botNetProfit),
          fill_rate_pct: Number(record.fillRatePct.toFixed(2)),
          operating_friction_cost: Math.round(record.operatingFrictionCost),
          annualized_turns: Number(record.annualizedTurns.toFixed(2)),
          archetype: record.archetype,
        }),
      });
    } catch {
      // Fail softly to local storage if offline
    }
  }

  return localUpdated;
}

/**
 * Fetches leaderboard runs (merges global Supabase rows with localStorage if configured).
 */
export async function fetchLeaderboard(seed?: string): Promise<{
  records: AttemptRecord[];
  source: 'cloud' | 'local';
}> {
  const local = seed ? loadSeedAttempts(seed) : loadAllAttempts();

  if (!isCloudLeaderboardEnabled()) {
    return { records: local, source: 'local' };
  }

  try {
    const query = seed
      ? `seed=eq.${encodeURIComponent(seed.trim().toUpperCase())}&order=composite_score.desc,net_profit.desc&limit=100`
      : `order=composite_score.desc,net_profit.desc&limit=200`;

    const res = await fetch(`${SUPABASE_URL}/rest/v1/sop_leaderboard?${query}`, {
      headers: {
        apikey: SUPABASE_ANON_KEY!,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
    });
    if (!res.ok) {
      return { records: local, source: 'local' };
    }
    const rows = (await res.json()) as Array<{
      id: string;
      created_at: string;
      player_name: string;
      seed: string;
      horizon: 12 | 24;
      composite_score: number;
      net_profit: number;
      bot_net_profit: number;
      fill_rate_pct: number;
      operating_friction_cost: number;
      annualized_turns: number;
      archetype: AttemptRecord['archetype'];
    }>;

    const mapped: AttemptRecord[] = rows.map((r) => ({
      id: r.id,
      timestamp: r.created_at,
      playerName: r.player_name,
      seed: r.seed,
      horizon: r.horizon,
      compositeScore: r.composite_score,
      netProfit: r.net_profit,
      botNetProfit: r.bot_net_profit,
      fillRatePct: r.fill_rate_pct,
      operatingFrictionCost: r.operating_friction_cost,
      annualizedTurns: r.annualized_turns,
      archetype: r.archetype,
    }));

    // Merge local entries that may not have uploaded yet
    const byId = new Map<string, AttemptRecord>();
    for (const item of [...mapped, ...local]) {
      byId.set(item.id, item);
    }
    // Deliberately NOT written to localStorage: that store is this device's own
    // attempt history, shown as "Previous Attempts on this seed".
    return { records: Array.from(byId.values()), source: 'cloud' };
  } catch {
    return { records: local, source: 'local' };
  }
}

export function buildSeedChallengeUrl(seed: string, horizon: 12 | 24): string {
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('seed', seed.trim().toUpperCase());
    url.searchParams.set('horizon', String(horizon));
    return url.toString();
  } catch {
    return `?seed=${encodeURIComponent(seed)}&horizon=${horizon}`;
  }
}

export interface ReviewRecord {
  id: string;
  timestamp: string;
  playerName: string;
  rating: number;
  comment: string;
  seed: string;
  horizon: 12 | 24;
  compositeScore: number;
}

const REVIEW_STORAGE_KEY = 'sop_arena_reviews_v1';

function saveReviewLocally(review: ReviewRecord): void {
  try {
    const raw = localStorage.getItem(REVIEW_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    const existing: ReviewRecord[] = Array.isArray(parsed) ? parsed : [];
    localStorage.setItem(
      REVIEW_STORAGE_KEY,
      JSON.stringify([review, ...existing].slice(0, 50))
    );
  } catch {
    // Ignore storage quota / private-mode errors
  }
}

/**
 * Stores a player review. Always kept locally; also published to the
 * `sop_reviews` table when Supabase env vars are configured.
 * Returns whether it reached the online database.
 */
export async function submitReview(review: ReviewRecord): Promise<{ saved: boolean; online: boolean }> {
  saveReviewLocally(review);

  if (!isCloudLeaderboardEnabled()) {
    return { saved: true, online: false };
  }

  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/sop_reviews`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY!,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({
        id: review.id,
        created_at: review.timestamp,
        player_name: review.playerName,
        rating: review.rating,
        comment: review.comment,
        seed: review.seed,
        horizon: review.horizon,
        composite_score: review.compositeScore,
      }),
    });
    return { saved: true, online: res.ok };
  } catch {
    return { saved: true, online: false };
  }
}
