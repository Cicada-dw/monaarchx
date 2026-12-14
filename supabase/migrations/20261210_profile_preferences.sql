-- Profile preferences: currency, time zone and notification flags.
--
-- Run in Supabase Dashboard → SQL Editor (once). Safe to re-run.

alter table public.profiles
  add column if not exists currency text not null default 'USD',
  add column if not exists timezone text not null default 'UTC',
  add column if not exists notify_insights boolean not null default true,
  add column if not exists notify_trade_alerts boolean not null default true;