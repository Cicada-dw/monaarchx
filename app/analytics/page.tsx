"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AppShell from "../AppShell";
import {
  accountsForMarket,
  getMarket,
  getTradingPlan,
  tradesForMarket,
  type Market,
  type Trade,
} from "../store";
import {
  calculateStats,
  maxDrawdown,
  averageWinLoss,
  expectancy,
  breakdown,
  tradingBehaviour,
  type BreakdownKey,
} from "../stats";
import { fetchAccounts, fetchTrades, fetchPlans } from "../lib/supabaseData";

const money = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    n,
  );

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

function BreakdownTable({
  title,
  rows,
}: {
  title: string;
  rows: ReturnType<typeof breakdown>;
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
      <h2 className="text-sm font-medium text-slate-300">{title}</h2>

      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">No closed trades yet.</p>
      ) : (
        <table className="mt-3 w-full text-sm">
          <thead className="text-xs uppercase text-slate-500">
            <tr>
              <th className="pb-2 text-left">Group</th>
              <th className="pb-2 text-right">Trades</th>
              <th className="pb-2 text-right">Win %</th>
              <th className="pb-2 text-right">P&L</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {rows.map((row) => (
              <tr key={row.label}>
                <td className="py-2">{row.label}</td>
                <td className="py-2 text-right text-slate-400">{row.trades}</td>
                <td className="py-2 text-right text-slate-400">
                  {row.winRate.toFixed(0)}%
                </td>
                <td
                  className={`py-2 text-right font-medium ${
                    row.pnl >= 0 ? "text-emerald-400" : "text-red-400"
                  }`}
                >
                  {row.pnl >= 0 ? "+" : ""}
                  {money(row.pnl)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default function AnalyticsPage() {
  const [market, setMarket] = useState<Market | null | undefined>(undefined);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [startingBalance, setStartingBalance] = useState(0);
  const [maxTradesLimit, setMaxTradesLimit] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const currentMarket = getMarket();

        if (!active) return;

        setMarket(currentMarket);

        // Do not request a plan until a market is selected.
        if (!currentMarket) {
          setTrades([]);
          setStartingBalance(0);
          setMaxTradesLimit(0);
          return;
        }

        const [accs, trds, plans] = await Promise.all([
          fetchAccounts(),
          fetchTrades(),
          fetchPlans(currentMarket),
        ]);

        if (!active) return;

        setTrades(trds);

        setStartingBalance(
          accountsForMarket(accs, currentMarket).reduce(
            (sum, account) => sum + account.initial,
            0,
          ),
        );

        // There may be no saved cloud plan yet.
        const latestPlan = plans[plans.length - 1];

        const limit = Number(
          latestPlan?.maxTradesPerDay?.match(/\d+/)?.[0] ?? 0,
        );

        setMaxTradesLimit(limit);
      } catch (error) {
        if (!active) return;

        console.error("Failed to load analytics data", error);

        window.alert(
          error instanceof Error
            ? `Could not load analytics: ${error.message}`
            : "Could not load analytics. Please refresh and try again.",
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, []);

  if (market === undefined || loading) {
    return (
      <AppShell title="Analytics">
        <p className="mt-4 text-slate-400">Loading analytics...</p>
      </AppShell>
    );
  }

  if (!market) {
    return (
      <AppShell title="Analytics">
        <Link
          href="/select-market"
          className="mt-4 inline-block text-blue-400 underline"
        >
          Choose a market to view analytics
        </Link>
      </AppShell>
    );
  }

  const marketTrades = tradesForMarket(trades, market);

  const s = calculateStats(marketTrades);
  const { avgWin, avgLoss } = averageWinLoss(marketTrades);
  const exp = expectancy(marketTrades);
  const dd = maxDrawdown(marketTrades, startingBalance);

  const behaviour = tradingBehaviour(marketTrades);
  const overtrading =
    maxTradesLimit > 0 && behaviour.maxPerDay > maxTradesLimit;
  const complianceRate =
    marketTrades.length > 0
      ? ((marketTrades.length - behaviour.broken) / marketTrades.length) * 100
      : null;

  const sections: { title: string; key: BreakdownKey }[] = [
    { title: "Performance by Pair", key: "instrument" },
    { title: "Performance by Session", key: "session" },
    { title: "Performance by Timeframe", key: "timeframe" },
    { title: "Performance by Setup", key: "setup" },
    { title: "Performance by Day", key: "day" },
    { title: "Buy vs Sell", key: "direction" },
  ];

  return (
    <AppShell title="Analytics">
      <p className="mt-2 text-slate-400">
              {market} performance — where your edge comes from, and where it leaks.
            </p>

            <div className="mt-4 flex flex-col gap-3 rounded-xl border border-blue-500/30 bg-blue-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-sm font-semibold text-blue-200">
                  AI Trading Coach
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Account-specific weaknesses, strategy and behavior review, plus
                  progress tracking. Rule-based v1 while the live model is pending.
                </p>
              </div>
              <Link
                href="/analytics/ai-coach"
                className="shrink-0 rounded-lg border border-blue-400/40 bg-blue-500/10 px-3 py-2 text-center text-xs font-medium text-blue-100 hover:bg-blue-500/20"
              >
                Open AI Trading Coach →
              </Link>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Win Rate"
          value={`${s.winRate.toFixed(1)}%`}
          hint="Closed trades only"
        />
        <StatCard
          label="Profit Factor"
          value={s.profitFactor === null ? "—" : s.profitFactor.toFixed(2)}
          hint="Gross profit ÷ gross loss"
        />
        <StatCard
          label="Expectancy"
          value={exp === null ? "—" : money(exp)}
          hint="Average P&L per closed trade"
          color={
            exp === null
              ? "text-white"
              : exp >= 0
                ? "text-emerald-400"
                : "text-red-400"
          }
        />
        <StatCard
          label="Avg Risk-to-Reward"
          value={s.avgRR === null ? "—" : `1 : ${s.avgRR.toFixed(2)}`}
          hint="Planned, from your SL and TP"
        />
        <StatCard
          label="Average Win"
          value={avgWin === null ? "—" : money(avgWin)}
          color="text-emerald-400"
        />
        <StatCard
          label="Average Loss"
          value={avgLoss === null ? "—" : money(avgLoss)}
          color="text-red-400"
        />
        <StatCard
          label="Max Drawdown"
          value={`${dd.toFixed(1)}%`}
          hint="Largest peak-to-trough drop"
          color="text-red-400"
        />
        <StatCard
          label="Net P&L"
          value={`${s.netPnl >= 0 ? "+" : ""}${money(s.netPnl)}`}
          color={s.netPnl >= 0 ? "text-emerald-400" : "text-red-400"}
        />
      </div>

      <div className="mt-8">
        <h2 className="text-lg font-semibold">Trading Behaviour</h2>
        <p className="mt-1 text-sm text-slate-500">
          Patterns that leak money. Based on your closed {market} trades and
          plan rules.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Avg Trades / Day"
            value={behaviour.tradingDays ? behaviour.avgPerDay.toFixed(1) : "—"}
            hint={
              maxTradesLimit > 0
                ? `Plan limit: ${maxTradesLimit} per day`
                : "Set a limit in your Trading Plan"
            }
          />
          <StatCard
            label="Busiest Day"
            value={behaviour.tradingDays ? String(behaviour.maxPerDay) : "—"}
            hint={overtrading ? "Overtrading detected" : "Within your plan"}
            color={overtrading ? "text-red-400" : "text-white"}
          />
          <StatCard
            label="Trades After a Loss"
            value={String(behaviour.revengeCount)}
            hint="Same-day re-entry — possible revenge trading"
            color={behaviour.revengeCount > 0 ? "text-amber-400" : "text-white"}
          />
          <StatCard
            label="Plan Compliance"
            value={
              complianceRate === null ? "—" : `${complianceRate.toFixed(0)}%`
            }
            hint={`${behaviour.broken} trade(s) broke the plan`}
            color={
              complianceRate === null
                ? "text-white"
                : complianceRate >= 80
                  ? "text-emerald-400"
                  : "text-red-400"
            }
          />
        </div>
      </div>

      <div className="mt-8">
        <h2 className="text-lg font-semibold">Strategy Breakdowns</h2>
        <p className="mt-1 text-sm text-slate-500">
          Closed {market} trades only. Fill in session, timeframe and setup when
          recording trades for this to be useful.
        </p>

        <div className="mt-4 grid gap-4 xl:grid-cols-2">
          {sections.map((section) => (
            <BreakdownTable
              key={section.key}
              title={section.title}
              rows={breakdown(marketTrades, section.key)}
            />
          ))}
        </div>
      </div>
    </AppShell>
  );
}
