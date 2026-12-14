-- Backtesting journal: sessions and closed backtest trades.
-- Backtest PnL is stored in R (risk multiples), so results stay comparable
-- across instruments and account sizes.

create table if not exists public.backtest_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  strategy text not null default 'General',
  instrument text not null default 'GBPUSD',
  timeframe text not null default '4H',
  start_date date,
  end_date date,
  model text not null default 'Monaarchx Model 1',
  planned_trades integer not null default 0,
  notes text,
  review_worked text,
  review_failed text,
  review_best text,
  review_patterns text,
  review_improvements text,
  created_at timestamptz not null default now()
);

create table if not exists public.backtest_trades (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null references public.backtest_sessions(id) on delete cascade,
  instrument text not null default 'GBPUSD',
  direction text not null check (direction in ('Buy', 'Sell')),
  entry_price numeric not null check (entry_price > 0),
  stop_loss numeric not null check (stop_loss > 0),
  take_profit numeric not null check (take_profit > 0),
  exit_price numeric not null check (exit_price > 0),
  risk_reward numeric not null,
  pnl_r numeric not null,
  outcome text not null check (outcome in ('Win', 'Loss', 'Break Even')),
  reason text,
  model_followed boolean not null default true,
  entry_screenshot text,
  exit_screenshot text,
  traded_at date not null default current_date,
  created_at timestamptz not null default now()
);

create index if not exists backtest_sessions_user_idx
  on public.backtest_sessions (user_id, created_at desc);

create index if not exists backtest_trades_session_idx
  on public.backtest_trades (session_id, traded_at);

alter table public.backtest_sessions enable row level security;
alter table public.backtest_trades enable row level security;

drop policy if exists "backtest_sessions_select_own" on public.backtest_sessions;
create policy "backtest_sessions_select_own"
  on public.backtest_sessions for select
  using (auth.uid() = user_id);

drop policy if exists "backtest_sessions_insert_own" on public.backtest_sessions;
create policy "backtest_sessions_insert_own"
  on public.backtest_sessions for insert
  with check (auth.uid() = user_id);

drop policy if exists "backtest_sessions_update_own" on public.backtest_sessions;
create policy "backtest_sessions_update_own"
  on public.backtest_sessions for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "backtest_sessions_delete_own" on public.backtest_sessions;
create policy "backtest_sessions_delete_own"
  on public.backtest_sessions for delete
  using (auth.uid() = user_id);

drop policy if exists "backtest_trades_select_own" on public.backtest_trades;
create policy "backtest_trades_select_own"
  on public.backtest_trades for select
  using (auth.uid() = user_id);

drop policy if exists "backtest_trades_insert_own" on public.backtest_trades;
create policy "backtest_trades_insert_own"
  on public.backtest_trades for insert
  with check (auth.uid() = user_id);

drop policy if exists "backtest_trades_delete_own" on public.backtest_trades;
create policy "backtest_trades_delete_own"
  on public.backtest_trades for delete
  using (auth.uid() = user_id);