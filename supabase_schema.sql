-- Optional Global Online Leaderboard Schema for Supabase
-- Run this SQL once in your Supabase SQL Editor, then set:
--   VITE_SUPABASE_URL=https://your-project.supabase.co
--   VITE_SUPABASE_ANON_KEY=your-anon-key
-- in your .env or Vercel/Netlify environment variables.

create table if not exists public.sop_leaderboard (
  id text primary key,
  created_at timestamptz not null default now(),
  player_name text not null,
  seed text not null,
  horizon integer not null check (horizon in (12, 24)),
  composite_score integer not null check (composite_score >= 0 and composite_score <= 100),
  net_profit bigint not null,
  bot_net_profit bigint not null,
  fill_rate_pct numeric(5,2) not null,
  operating_friction_cost bigint not null,
  annualized_turns numeric(5,2) not null,
  archetype text not null
);

create index if not exists idx_sop_leaderboard_seed_score
  on public.sop_leaderboard (seed, composite_score desc, net_profit desc);

create index if not exists idx_sop_leaderboard_overall
  on public.sop_leaderboard (composite_score desc, net_profit desc);

alter table public.sop_leaderboard enable row level security;

create policy "Anyone can read leaderboard"
  on public.sop_leaderboard for select
  using (true);

create policy "Anyone can submit leaderboard run"
  on public.sop_leaderboard for insert
  with check (true);

-- Player reviews collected on the scorecard screen.
create table if not exists public.sop_reviews (
  id text primary key,
  created_at timestamptz not null default now(),
  player_name text not null,
  rating integer not null check (rating between 1 and 5),
  comment text not null default '',
  seed text not null,
  horizon integer not null check (horizon in (12, 24)),
  composite_score integer not null check (composite_score >= 0 and composite_score <= 100)
);

create index if not exists idx_sop_reviews_created
  on public.sop_reviews (created_at desc);

alter table public.sop_reviews enable row level security;

-- Players may submit a review; only the project owner (service role / SQL
-- editor) reads them back, so no public select policy is granted.
create policy "Anyone can submit a review"
  on public.sop_reviews for insert
  with check (true);
