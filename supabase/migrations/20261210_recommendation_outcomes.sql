alter table public.ai_decisions
  add column if not exists outcome text,
  add column if not exists measured_at date,
  add column if not exists baseline_trades integer,
  add column if not exists baseline_win_rate numeric(5, 2),
  add column if not exists baseline_pnl numeric,
  add column if not exists followup_trades integer,
  add column if not exists followup_win_rate numeric(5, 2),
  add column if not exists followup_pnl numeric,
  add column if not exists summary text;

alter table public.ai_decisions
  drop constraint if exists ai_decisions_outcome_check;

alter table public.ai_decisions
  add constraint ai_decisions_outcome_check
  check (
    outcome is null
    or outcome in ('improved', 'declined', 'no_change', 'insufficient_data')
  );