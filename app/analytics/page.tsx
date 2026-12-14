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
  type TradingPlan,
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

function firstNumber(value: string): number | null {
  const match = value.match(/\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : null;
}

function parseSessions(value: string): string[] {
  return value
    .split(/[,;]/)
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

function sessionAllowed(
  session: string | undefined,
  sessions: string[],
): boolean {
  const value = (session ?? "").toLowerCase().trim();
  if (!value) return false;
  return sessions.some((token) => value.includes(token) || token.includes(value));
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
  const [plan, setPlan] = useState<TradingPlan | null>(null);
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
          setPlan(null);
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

        setPlan(latestPlan ?? null);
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

  const closedTrades = marketTrades.filter((trade) => trade.status === "Closed");
  const followedTrades = closedTrades.filter((trade) => trade.compliant);
  const brokenTrades = closedTrades.filter((trade) => !trade.compliant);
  const closedComplianceRate =
    closedTrades.length > 0
      ? (followedTrades.length / closedTrades.length) * 100
      : null;

  function groupResult(group: Trade[]) {
    const wins = group.filter((trade) => (trade.pnl ?? 0) > 0).length;
    return {
      trades: group.length,
      winRate: group.length > 0 ? (wins / group.length) * 100 : 0,
      pnl: group.reduce((sum, trade) => sum + (trade.pnl ?? 0), 0),
    };
  }

  const followedResult = groupResult(followedTrades);
  const brokenResult = groupResult(brokenTrades);

  const planSessions = parseSessions(plan?.tradingSessions ?? "");
  const planRisk = firstNumber(plan?.riskPerTrade ?? "");

  const tradeBreaches = closedTrades.flatMap((trade) => {
    const reasons: string[] = [];

    if (planSessions.length > 0 && !sessionAllowed(trade.session, planSessions)) {
      reasons.push("outside planned sessions");
    }
    if (planRisk !== null && trade.riskPct > planRisk + 0.01) {
      reasons.push(`risk ${trade.riskPct}% above ${planRisk}% plan`);
    }

    return reasons.length ? [{ trade, reasons }] : [];
  });

  const breachedIds = new Set(tradeBreaches.map((entry) => entry.trade.id));
  const rulesConfigured = planSessions.length > 0 || planRisk !== null;

  const ruleCompliance =
    closedTrades.length > 0 && rulesConfigured
      ? ((closedTrades.length - breachedIds.size) / closedTrades.length) * 100
      : null;

  const tradesByDate = new Map<string, number>();
  for (const trade of closedTrades) {
    tradesByDate.set(trade.date, (tradesByDate.get(trade.date) ?? 0) + 1);
  }

  const overtradingDays =
    maxTradesLimit > 0
      ? [...tradesByDate.values()].filter((count) => count > maxTradesLimit)
          .length
      : 0;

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
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Model Compliance Score</h2>
            <p className="mt-1 text-sm text-slate-500">
              How often your closed trades followed the model in your Trading
              Plan.
            </p>
          </div>
          <div className="text-right">
            <p
              className={`text-3xl font-semibold ${
                closedComplianceRate === null
                  ? "text-white"
                  : closedComplianceRate >= 80
                    ? "text-emerald-400"
                    : "text-red-400"
              }`}
            >
              {closedComplianceRate === null
                ? "—"
                : `${closedComplianceRate.toFixed(0)}%`}
            </p>
            <p className="text-xs text-slate-500">
              {followedTrades.length} followed · {brokenTrades.length} broke the plan
            </p>
          </div>
        </div>

        {closedTrades.length === 0 ? (
          <p className="mt-4 rounded-xl border border-slate-800 bg-slate-900 p-5 text-sm text-slate-400">
            Close some trades to score your model compliance.
          </p>
        ) : (
          <>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-emerald-400/20 bg-emerald-400/5 p-5">
                <p className="text-sm text-emerald-300">Followed the model</p>
                <p className="mt-2 text-2xl font-semibold">
                  {followedResult.trades} trades
                </p>
                <p className="mt-1 text-sm text-slate-400">
                  Win rate {followedResult.winRate.toFixed(0)}% · Net P&L{" "}
                  {money(followedResult.pnl)}
                </p>
              </div>
              <div className="rounded-xl border border-red-400/20 bg-red-400/5 p-5">
                <p className="text-sm text-red-300">Broke the model</p>
                <p className="mt-2 text-2xl font-semibold">
                  {brokenResult.trades} trades
                </p>
                <p className="mt-1 text-sm text-slate-400">
                  Win rate {brokenResult.winRate.toFixed(0)}% · Net P&L{" "}
                  {money(brokenResult.pnl)}
                </p>
              </div>
            </div>

            {brokenTrades.length > 0 && (
              <div className="mt-4 rounded-xl border border-slate-800 bg-slate-900 p-5">
                <h3 className="text-sm font-medium text-slate-300">
                  Trades that broke the model
                </h3>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[760px] text-sm">
                    <thead className="text-xs uppercase text-slate-500">
                      <tr>
                        <th className="pb-2 text-left">Trade</th>
                        <th className="pb-2 text-left">Date</th>
                        <th className="pb-2 text-right">P&L</th>
                        <th className="pb-2 text-left">Why it broke</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {brokenTrades
                        .slice()
                        .reverse()
                        .slice(0, 10)
                        .map((trade) => (
                          <tr key={trade.id}>
                            <td className="py-2 text-slate-300">
                              {trade.instrument} {trade.direction}
                            </td>
                            <td className="py-2 text-slate-400">{trade.date}</td>
                            <td
                              className={`py-2 text-right font-medium ${
                                (trade.pnl ?? 0) >= 0
                                  ? "text-emerald-400"
                                  : "text-red-400"
                              }`}
                            >
                              {trade.pnl === null
                                ? "—"
                                : `${trade.pnl >= 0 ? "+" : ""}${money(trade.pnl)}`}
                            </td>
                            <td className="py-2 text-slate-400">
                              {trade.mistakes ||
                                trade.explanation ||
                                "No reason recorded"}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
                {brokenTrades.length > 10 && (
                  <p className="mt-2 text-xs text-slate-500">
                    Showing the 10 most recent of {brokenTrades.length}.
                  </p>
                )}
              </div>
            )}

            <p className="mt-3 text-xs text-slate-500">
              Use this with the sample size in mind: a small run of losses is a
              signal to review execution, not proof the model is wrong.
            </p>
          </>
        )}
      </div>

      <div className="mt-8">
        <h2 className="text-lg font-semibold">Strategy vs Rules</h2>
        <p className="mt-1 text-sm text-slate-500">
          Strategy compliance comes from the Followed/Broken flag. Rule
          compliance is derived from your plan&apos;s sessions and risk limit.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <StatCard
            label="Strategy Compliance"
            value={
              closedComplianceRate === null
                ? "—"
                : `${closedComplianceRate.toFixed(0)}%`
            }
            hint={`${followedTrades.length} of ${closedTrades.length} closed trades marked followed`}
            color={
              closedComplianceRate === null
                ? "text-white"
                : closedComplianceRate >= 80
                  ? "text-emerald-400"
                  : "text-red-400"
            }
          />
          <StatCard
            label="Rule Compliance"
            value={
              ruleCompliance === null
                ? "—"
                : `${ruleCompliance.toFixed(0)}%`
            }
            hint={
              rulesConfigured
                ? `${breachedIds.size} trade(s) outside sessions or over plan risk`
                : "Set sessions or risk per trade in your Trading Plan"
            }
            color={
              ruleCompliance === null
                ? "text-white"
                : ruleCompliance >= 80
                  ? "text-emerald-400"
                  : "text-red-400"
            }
          />
        </div>

        {tradeBreaches.length > 0 && (
          <div className="mt-4 rounded-xl border border-slate-800 bg-slate-900 p-5">
            <h3 className="text-sm font-medium text-slate-300">
              Recent rule breaks
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              {tradeBreaches
                .slice()
                .sort((a, b) => b.trade.date.localeCompare(a.trade.date))
                .slice(0, 5)
                .map((entry) => (
                  <li key={entry.trade.id} className="text-slate-400">
                    <span className="text-slate-200">
                      {entry.trade.instrument} {entry.trade.direction}
                    </span>{" "}
                    · {entry.trade.date} · {entry.reasons.join("; ")}
                  </li>
                ))}
            </ul>
          </div>
        )}

        {maxTradesLimit > 0 && (
          <p className="mt-3 text-xs text-slate-500">
            Overtrading days (more than {maxTradesLimit} trades):{" "}
            {overtradingDays}
          </p>
        )}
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
