-- Trade journal: psychological state, mistakes and explanation per trade.
--
-- Run in Supabase Dashboard → SQL Editor (once). Safe to re-run.

alter table public.trades
  add column if not exists psychology text,
  add column if not exists mistakes text,
  add column if not exists explanation text;