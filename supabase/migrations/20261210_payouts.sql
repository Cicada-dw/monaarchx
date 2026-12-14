-- Payouts: withdrawals from personal accounts and payouts from funded accounts.
-- Only status = 'Paid' should reduce the account balance; requests/approvals do not.

create table if not exists public.payouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid not null references accounts(id) on delete cascade,
  account_name text not null,
  account_type text not null,
  amount numeric(14,2) not null check (amount > 0),
  currency text not null default 'USD',
  date_requested date not null,
  date_received date,
  status text not null check (status in ('Pending', 'Approved', 'Rejected', 'Paid')),
  reference text,
  created_at timestamptz not null default now()
);

create index if not exists payouts_user_date_idx
  on public.payouts (user_id, date_requested desc);

alter table public.payouts enable row level security;

drop policy if exists "payouts_select_own" on public.payouts;
create policy "payouts_select_own"
  on public.payouts for select
  using (auth.uid() = user_id);

drop policy if exists "payouts_insert_own" on public.payouts;
create policy "payouts_insert_own"
  on public.payouts for insert
  with check (auth.uid() = user_id);

drop policy if exists "payouts_update_own" on public.payouts;
create policy "payouts_update_own"
  on public.payouts for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "payouts_delete_own" on public.payouts;
create policy "payouts_delete_own"
  on public.payouts for delete
  using (auth.uid() = user_id);