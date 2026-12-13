# S&OP Arena — 3 SKU Game

A cozy, Stardew-Valley-styled supply chain & demand planning simulation. Read 36
months of demand history, set an opening buffer, then run replenishment across 3
SKUs for 12 or 24 months and get scored against an optimal bot.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # engine tests
npm run build      # production build into dist/

# Served from a subfolder instead of its own domain:
BASE_PATH=/games/3-sku/ npm run build
```

## Online leaderboard & reviews

Scores and reviews always save in the browser. To share one global leaderboard
across players — and collect reviews in one place — point the app at a free
Supabase project:

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste in all of [`supabase_schema.sql`](supabase_schema.sql)
   and run it. This creates `sop_leaderboard` and `sop_reviews` with row-level
   security: anyone may submit, anyone may read the leaderboard, and reviews are
   readable only by you (from the Supabase dashboard).
3. In **Project Settings → API Keys**, copy the *Project URL* and the public key —
   labelled either *anon public* (`eyJ...`) or *Publishable key*
   (`sb_publishable_...`). Both work. Never ship the *service_role* / secret key.
4. `cp .env.example .env` and fill in:

   ```
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-public-key
   ```

5. Restart the dev server. The leaderboard header should now read
   **Global Cloud Sync** instead of *Local + JSON Sync*.
6. Set the same two variables in your host (Vercel / Netlify) for the deployed site.

The anon / publishable key is safe to ship in a frontend build — it only grants
what the row-level security policies above allow: submit a run, read the
leaderboard, submit a review. Reviews are not publicly readable, and nothing can
be deleted or edited through the API, so the leaderboard cannot be wiped.

## Where things live

| Area | File |
|---|---|
| Simulation engine | [`src/engine/simulation.ts`](src/engine/simulation.ts) |
| Scoring & archetypes | [`src/engine/scoring.ts`](src/engine/scoring.ts) |
| Optimal bot benchmark | [`src/engine/bot.ts`](src/engine/bot.ts) |
| Leaderboard + review API | [`src/engine/leaderboardApi.ts`](src/engine/leaderboardApi.ts) |
| Review form | [`src/components/ReviewForm.tsx`](src/components/ReviewForm.tsx) |
| "Explore More" game menu | [`src/components/ExploreMoreMenu.tsx`](src/components/ExploreMoreMenu.tsx) |
| Theme (colors, fonts) | [`src/index.css`](src/index.css) |

Design notes: [`GAME_ARCHITECTURE_AND_DESIGN.md`](GAME_ARCHITECTURE_AND_DESIGN.md).

To add another title to the **Explore More** menu, append an entry to the `GAMES`
array in `src/components/ExploreMoreMenu.tsx`.
