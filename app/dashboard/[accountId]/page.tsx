"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AppShell from "../../AppShell";
import {
  getMarket,
  tradesForMarket,
  type Account,
  type JournalEntry,
  type Market,
  type Trade,
} from "../../store";
import { calculateStats, equityCurve, maxDrawdown } from "../../stats";
import EquityChart from "../EquityChart";
import { WinLossChart, MonthlyChart } from "../DashboardCharts";
import InsightsPanel from "../InsightsPanel";
import { fetchAccounts, fetchTrades, fetchJournal } from "../../lib/supabaseData";

function StatCard({
  label,
  value,
  hint,
  color = "text-white",
}: {
  label: string;
  value: string;
  hint?: string;
  color?: string;
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
      <p className="text-sm text-slate-400">{label}</p>
      <p className={`mt-2 text-2xl font-semibold ${color}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

function AccountDashboardInner() {
  const params = useParams();
  const accountId = Array.isArray(params.accountId)
    ? params.accountId[0]
    : params.accountId;

  const [market, setMarket] = useState<Market | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [journal, setJournal] = useState<JournalEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        setMarket(getMarket());
        setJournal(await fetchJournal());
        const [accs, trds] = await Promise.all([
          fetchAccounts(),
          fetchTrades(),
        ]);
        setAccounts(accs);
        setTrades(trds);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const account = accounts.find((a) => a.id === accountId);

  const selectedTrades = useMemo(
    () =>
      tradesForMarket(trades, market).filter((t) => t.accountId === accountId),
    [trades, accountId, market],
  );

  const selectedJournal = useMemo(() => {
    const ids = new Set(selectedTrades.map((t) => t.id));
    return journal.filter((e) => e.tradeId && ids.has(e.tradeId));
  }, [journal, selectedTrades]);

  if (loading) {
    return (
      <AppShell title="Dashboard">
        <p className="mt-4 text-slate-400">Loading account dashboard...</p>
      </AppShell>
    );
  }

  if (!account) {
    return (
      <AppShell title="Dashboard">
        <p className="mt-4 text-slate-400">
          This account doesn't exist or was deleted.
        </p>
        <Link
          href="/dashboard"
          className="mt-4 inline-block rounded-lg bg-blue-400 px-4 py-2 text-sm font-medium text-black"
        >
          ← Back to Accounts
        </Link>
      </AppShell>
    );
  }

  const money = (n: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: account.currency || "USD",
    }).format(n);

  const startingBalance = account.initial;
  const s = calculateStats(selectedTrades);
  const curve = equityCurve(selectedTrades, startingBalance);
  const drawdown = maxDrawdown(selectedTrades, startingBalance);
  const recentTrades = [...selectedTrades]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);

  const pnl = account.balance - account.initial;
  const pnlPct = account.initial ? (pnl / account.initial) * 100 : 0;
  const up = pnl >= 0;

  return (
    <AppShell title={account.name}>
      <Link
        href="/dashboard"
        className="mt-2 inline-block text-sm text-slate-400 hover:text-white"
      >
        ← All Accounts
      </Link>

      <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-slate-400">
        <span className="rounded-full bg-blue-400/10 px-2 py-1 text-xs font-medium text-blue-400">
          {account.type}
        </span>
        <span>
          {account.broker} · {account.number}
        </span>
        <span>{account.currency}</span>
        {market && <span>· {market}</span>}
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <p className="text-xs text-slate-400">Balance</p>
          <p className="mt-1 text-xl font-semibold">{money(account.balance)}</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <p className="text-xs text-slate-400">Equity</p>
          <p className="mt-1 text-xl font-semibold">{money(account.equity)}</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <p className="text-xs text-slate-400">P&L</p>
          <p
            className={`mt-1 text-xl font-semibold ${up ? "text-emerald-400" : "text-red-400"}`}
          >
            {up ? "+" : ""}
            {money(pnl)} ({pnlPct.toFixed(2)}%)
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Total Trades"
          value={String(s.totalTrades)}
          hint={`${s.closedTrades} closed`}
        />
        <StatCard
          label="Win Rate"
          value={`${s.winRate.toFixed(1)}%`}
          hint="Closed trades only"
        />
        <StatCard
          label="Net P&L"
          value={`${s.netPnl >= 0 ? "+" : ""}${money(s.netPnl)}`}
          color={s.netPnl >= 0 ? "text-emerald-400" : "text-red-400"}
        />
        <StatCard
          label="Profit Factor"
          value={s.profitFactor === null ? "—" : s.profitFactor.toFixed(2)}
          hint="Gross profit ÷ gross loss"
        />
        <StatCard
          label="Avg Risk-to-Reward"
          value={s.avgRR === null ? "—" : `1 : ${s.avgRR.toFixed(2)}`}
          hint="Planned, from your SL and TP"
        />
        <StatCard
          label="Max Drawdown"
          value={`${drawdown.toFixed(1)}%`}
          hint="Largest peak-to-trough drop"
          color="text-red-400"
        />
      </div>

      <div className="mt-6">
        <EquityChart data={curve} />
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <WinLossChart trades={selectedTrades} />
        <MonthlyChart trades={selectedTrades} />
      </div>

      <InsightsPanel trades={selectedTrades} journal={selectedJournal} />

      <div className="mt-6 rounded-xl border border-slate-800 bg-slate-900 p-5">
        <h2 className="text-sm font-medium text-slate-300">Recent Trades</h2>
        {recentTrades.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">
            No trades for this account in the selected market yet.
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            {recentTrades.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between rounded-lg bg-slate-950 px-3 py-2 text-sm"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`rounded px-2 py-0.5 text-xs font-medium ${t.direction === "BUY" ? "bg-emerald-400/10 text-emerald-400" : "bg-red-400/10 text-red-400"}`}
                  >
                    {t.direction}
                  </span>
                  <span className="font-medium">{t.instrument}</span>
                  <span className="text-slate-500">{t.date}</span>
                </div>
                <span
                  className={`font-medium ${t.pnl === null ? "text-slate-500" : t.pnl >= 0 ? "text-emerald-400" : "text-red-400"}`}
                >
                  {t.pnl === null
                    ? "Open"
                    : `${t.pnl >= 0 ? "+" : ""}${money(t.pnl)}`}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}

export default function AccountDashboardPage() {
  return (
    <Suspense
      fallback={
        <AppShell title="Dashboard">
          <p className="mt-4 text-slate-400">Loading account dashboard...</p>
        </AppShell>
      }
    >
      <AccountDashboardInner />
    </Suspense>
  );
}
