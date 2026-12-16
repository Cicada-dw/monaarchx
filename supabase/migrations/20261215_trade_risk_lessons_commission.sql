-- Trade risk amount, entry time, closing lesson, and account daily commission.
--
-- Run in Supabase Dashboard -> SQL Editor (once). Safe to re-run.

alter table public.trades
  add column if not exists risk_amount numeric(18, 2),
  add column if not exists entry_time time,
  add column if not exists lessons text;

alter table public.accounts
  add column if not exists daily_commission numeric(18, 2) not null default 0,
  add column if not exists last_commission_date date;

-- Existing accounts have not been charged a commission yet by this app.
update public.accounts
  set last_commission_date = current_date
  where last_commission_date is null;