-- Payout type and notes for the payout ledger.
alter table public.payouts
  add column if not exists payout_type text;

alter table public.payouts
  add column if not exists notes text;