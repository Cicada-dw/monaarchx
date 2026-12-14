"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import AppShell from "../AppShell";
import { getMarket, tradesForMarket, type Market, type Trade } from "../store";
import {
  breakdown,
  calculateStats,
  tradingBehaviour,
} from "../stats";
import {
  fetchDecisions,
  fetchTrades,
  type DecisionRecord,
  type RecommendationOutcome,
} from "../lib/supabaseData";

type Tab =
  | "Performance Review"
  | "Mistake Detection"
  | "Recommendations"
  | "Progress Tracking";

const tabs: Tab[] = [
  "Performance Review",
  "Mistake Detection",
  "Recommendations",
  "Progress Tracking",
];

type InsightTone = "good" | "bad" | "warn" | "info";

type Insight = {
  tone: InsightTone;
  title: string;
  body: string;
};

const outcomeLabels: Record<RecommendationOutcome, string> = {
  improved: "Improved",
  declined: "Declined",
  no_change: "No change",
  insufficient_data: "Insufficient data",
};

const outcomeColors: Record<RecommendationOutcome, string> = {
  improved: "text-emerald-400",
  declined: "text-red-400",
  no_change: "text-slate-300",
  insufficient_data: "text-amber-400",
};

const insightStyles: Record<InsightTone, string> = {
  good: "border-emerald-400/20 bg-emerald-400/5",
  bad: "border-red-400/20 bg-red-400/5",
  warn: "border-amber-400/20 bg-amber-400/5",
  info: "border-blue-400/20 bg-blue-400/5",
};

const insightLabels: Record<InsightTone, string> = {
  good: "Positive",
  bad: "Action needed",
  warn: "Watch",
  info: "Note",
};

function money(amount: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
  }).format(amount);
}

function signedMoney(amount: number, currency = "USD") {
  return `${amount >= 0 ? "+" : "-"}${money(Math.abs(amount), currency)}`;
}

export default function InsightsPage() {
  const [market, setMarket] = useState<Market | null | undefined>(undefined);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [decisions, setDecisions] = useState<DecisionRecord[]>([]);
  const [tab, setTab] = useState<Tab>("Performance Review");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    async function load() {
      setError("");
      try {
        const currentMarket = getMarket();
        if (!active) return;
        setMarket(currentMarket);

        if (!currentMarket) {
          setTrades([]);
          setDecisions([]);
          setLoading(false);
          return;
        }

        const [rows, loaded] = await Promise.all([
          fetchTrades(),
          fetchDecisions(currentMarket),
        ]);
        if (!active) return;
        setTrades(rows);
        setDecisions(Object.values(loaded));
      } catch (error) {
        console.error("Failed to load insights", error);
        if (active) setError("Could not load your insights. Check your connection and try again.");
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const marketTrades = useMemo(() => {
    if (!market) return [];
    return tradesForMarket(trades, market);
  }, [trades, market]);

  const stats = useMemo(() => calculateStats(marketTrades), [marketTrades]);
  const behaviour = useMemo(
    () => tradingBehaviour(marketTrades),
    [marketTrades],
  );

  const closed = useMemo(
    () =>
      marketTrades.filter((trade) => trade.status === "Closed" && trade.pnl !== null),
    [marketTrades],
  );

  const compliant = useMemo(
    () => closed.filter((trade) => trade.compliant),
    [closed],
  );

  const complianceRate = closed.length
    ? (compliant.length / closed.length) * 100
    : 0;

  const nonCompliant = useMemo(
    () => closed.filter((trade) => !trade.compliant),
    [closed],
  );

  const setupBreakdown = useMemo(
    () => breakdown(marketTrades, "setup"),
    [marketTrades],
  );

  const instrumentBreakdown = useMemo(
    () => breakdown(marketTrades, "instrument"),
    [marketTrades],
  );

  const noReasonCount = useMemo(
    () => marketTrades.filter((trade) => !trade.explanation?.trim()).length,
    [marketTrades],
  );

  const insights = useMemo<Insight[]>(() => {
    if (closed.length === 0) {
      return [
        {
          tone: "info",
          title: "No closed trades yet",
          body: "Closed trades will appear here once you record exits.",
        },
      ];
    }

    const items: Insight[] = [];

    if (complianceRate < 70) {
      items.push({
        tone: "bad",
        title: "Compliance needs attention",
        body: `${complianceRate.toFixed(0)}% of closed trades followed the model. ${nonCompliant.length} broke it.`,
      });
    } else {
      items.push({
        tone: "good",
        title: "Model discipline is solid",
        body: `${complianceRate.toFixed(0)}% of closed trades followed the model.`,
      });
    }

    const topSetup = setupBreakdown[0];
    if (topSetup && topSetup.trades >= 2) {
      items.push({
        tone: topSetup.pnl >= 0 ? "good" : "warn",
        title: `Top setup: ${topSetup.label}`,
        body: `${topSetup.trades} trades · ${topSetup.winRate.toFixed(0)}% win · ${signedMoney(topSetup.pnl)}`,
      });
    }

    if (behaviour.revengeCount > 0) {
      items.push({
        tone: "warn",
        title: `${behaviour.revengeCount} revenge trade${
          behaviour.revengeCount === 1 ? "" : "s"
        }`,
        body: "A new trade after a loss on the same day.",
      });
    }

    if (noReasonCount > 0) {
      items.push({
        tone: "info",
        title: `${noReasonCount} trade${
          noReasonCount === 1 ? "" : "s"
        } missing a reason`,
        body: "Recording why you took a trade makes patterns easier to spot.",
      });
    }

    return items.slice(0, 4);
  }, [
    closed.length,
    complianceRate,
    nonCompliant.length,
    setupBreakdown,
    behaviour.revengeCount,
    noReasonCount,
  ]);

  const sortedDecisions = useMemo(
    () =>
      [...decisions].sort((a, b) => (b.decidedAt ?? "").localeCompare(a.decidedAt ?? "")),
    [decisions],
  );

  const outcomeCounts = useMemo(() => {
    const counts: Record<RecommendationOutcome, number> = {
      improved: 0,
      declined: 0,
      no_change: 0,
      insufficient_data: 0,
    };
    for (const decision of decisions) {
      if (decision.outcome && decision.outcome in counts) {
        counts[decision.outcome] += 1;
      }
    }
    return counts;
  }, [decisions]);

  if (loading || market === undefined) {
    return (
      <AppShell title="AI Insights">
        <p className="mt-4 text-slate-400">Loading insights...</p>
      </AppShell>
    );
  }

  if (!market) {
    return (
      <AppShell title="AI Insights">
        <Link href="/select-market" className="mt-4 text-blue-400 underline">
          Choose a market first
        </Link>
      </AppShell>
    );
  }

  return (
    <AppShell title="AI Insights">
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <p className="text-slate-400">
          What your journal says about your behaviour, mistakes and the
          recommendations you accepted.
        </p>
        <div className="text-right">
          <p className="text-sm font-medium text-slate-300">
            {stats.closedTrades} closed trades
          </p>
          <p className="text-xs text-slate-500">{market} market</p>
        </div>
      </div>

      {error && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-400/20 bg-red-400/5 p-4">
          <p className="text-sm text-red-300">{error}</p>
          <button
            type="button"
            onClick={() => setReloadKey((value) => value + 1)}
            className="min-h-10 rounded-lg border border-red-400/30 px-3 text-sm font-medium text-red-200 transition-colors hover:bg-red-400/10"
          >
            Retry
          </button>
        </div>
      )}

      {marketTrades.length === 0 && !error && (
        <div className="mt-4 rounded-xl border border-dashed border-slate-700 p-6">
          <p className="text-sm font-medium text-slate-300">
            No trades in {market} yet
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Add a trade or import data to see your AI insights.
          </p>
          <Link
            href="/trades"
            className="mt-3 inline-flex text-sm text-blue-400 underline"
          >
            Go to trades
          </Link>
        </div>
      )}

      <div className="mt-6 flex flex-wrap gap-2">
        {tabs.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setTab(item)}
            className={`min-h-10 rounded-lg border px-3 text-sm ${
              tab === item
                ? "border-blue-400/40 bg-blue-400/10 text-blue-300"
                : "border-slate-700 text-slate-400 hover:bg-slate-800"
            }`}
          >
            {item}
          </button>
        ))}
      </div>

      <div className="mt-6 animate-fade-up" key={tab}>
        {tab === "Performance Review" && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                <p className="text-xs text-slate-500">Win rate</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">
                  {stats.winRate.toFixed(1)}%
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                <p className="text-xs text-slate-500">Net P&L</p>
                <p
                  className={`mt-1 text-2xl font-semibold tabular-nums ${
                    stats.netPnl >= 0 ? "text-emerald-400" : "text-red-400"
                  }`}
                >
                  {signedMoney(stats.netPnl)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                <p className="text-xs text-slate-500">Profit factor</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">
                  {stats.profitFactor ? stats.profitFactor.toFixed(2) : "—"}
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                <p className="text-xs text-slate-500">Compliance</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">
                  {complianceRate.toFixed(1)}%
                </p>
              </div>
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {insights.map((insight) => (
                <div
                  key={insight.title}
                  className={`rounded-xl border p-4 ${insightStyles[insight.tone]}`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      {insightLabels[insight.tone]}
                    </p>
                  </div>
                  <p className="mt-2 text-sm font-semibold text-white">
                    {insight.title}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    {insight.body}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-6 grid gap-4 lg:grid-cols-2">
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                <h2 className="text-base font-semibold">Compliance split</h2>
                <div className="mt-3 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Followed the model</span>
                    <span className="tabular-nums">{compliant.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Broke the model</span>
                    <span className="tabular-nums">
                      {nonCompliant.length}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Open trades</span>
                    <span className="tabular-nums">
                      {marketTrades.length - closed.length}
                    </span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                <h2 className="text-base font-semibold">Trading behaviour</h2>
                <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded-lg bg-slate-950/40 p-3">
                    <p className="text-xs text-slate-500">Revenge trades</p>
                    <p className="mt-1 text-xl font-semibold tabular-nums">
                      {behaviour.revengeCount}
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-950/40 p-3">
                    <p className="text-xs text-slate-500">Most trades in a day</p>
                    <p className="mt-1 text-xl font-semibold tabular-nums">
                      {behaviour.maxPerDay}
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-950/40 p-3">
                    <p className="text-xs text-slate-500">Trades per active day</p>
                    <p className="mt-1 text-xl font-semibold tabular-nums">
                      {behaviour.avgPerDay.toFixed(1)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-950/40 p-3">
                    <p className="text-xs text-slate-500">Active days</p>
                    <p className="mt-1 text-xl font-semibold tabular-nums">
                      {behaviour.tradingDays}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {compliant.length > 0 && (
              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                <div className="rounded-xl border border-emerald-400/20 bg-emerald-400/5 p-4">
                  <p className="text-xs text-emerald-400">When you follow the model</p>
                  <p className="mt-1 text-2xl font-semibold tabular-nums">
                    {(
                      (compliant.reduce((sum, t) => sum + (t.pnl ?? 0), 0) / compliant.length)
                    ).toFixed(2)}{" "}
                    avg per trade
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    {compliant.length} compliant trades
                  </p>
                </div>
                {nonCompliant.length > 0 && (
                  <div className="rounded-xl border border-red-400/20 bg-red-400/5 p-4">
                    <p className="text-xs text-red-400">When you break the model</p>
                    <p className="mt-1 text-2xl font-semibold tabular-nums">
                      {(
                        nonCompliant.reduce((sum, t) => sum + (t.pnl ?? 0), 0) /
                        nonCompliant.length
                      ).toFixed(2)}{" "}
                      avg per trade
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      {nonCompliant.length} non-compliant trades
                    </p>
                  </div>
                )}
              </div>
            )}

            {(setupBreakdown.length > 0 || instrumentBreakdown.length > 0) && (
              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-semibold">Top setups</h2>
                    <span className="text-[11px] text-slate-500">
                      By net P&L
                    </span>
                  </div>
                  <div className="mt-3 space-y-2">
                    {setupBreakdown.slice(0, 5).map((row) => (
                      <div
                        key={row.label}
                        className="flex items-center justify-between gap-3 rounded-lg bg-slate-950/40 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm">{row.label}</p>
                          <p className="text-xs text-slate-500">
                            {row.trades} trades · {row.winRate.toFixed(0)}% win
                          </p>
                        </div>
                        <p
                          className={`shrink-0 text-sm font-semibold tabular-nums ${
                            row.pnl >= 0
                              ? "text-emerald-400"
                              : "text-red-400"
                          }`}
                        >
                          {signedMoney(row.pnl)}
                        </p>
                      </div>
                    ))}
                    {setupBreakdown.length === 0 && (
                      <p className="text-sm text-slate-500">
                        No setup data yet.
                      </p>
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-semibold">Top instruments</h2>
                    <span className="text-[11px] text-slate-500">
                      By net P&L
                    </span>
                  </div>
                  <div className="mt-3 space-y-2">
                    {instrumentBreakdown.slice(0, 5).map((row) => (
                      <div
                        key={row.label}
                        className="flex items-center justify-between gap-3 rounded-lg bg-slate-950/40 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm">{row.label}</p>
                          <p className="text-xs text-slate-500">
                            {row.trades} trades · {row.winRate.toFixed(0)}% win
                          </p>
                        </div>
                        <p
                          className={`shrink-0 text-sm font-semibold tabular-nums ${
                            row.pnl >= 0
                              ? "text-emerald-400"
                              : "text-red-400"
                          }`}
                        >
                          {signedMoney(row.pnl)}
                        </p>
                      </div>
                    ))}
                    {instrumentBreakdown.length === 0 && (
                      <p className="text-sm text-slate-500">
                        No instrument data yet.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {tab === "Mistake Detection" && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                <p className="text-xs text-slate-500">Non-compliant trades</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">
                  {nonCompliant.length}
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                <p className="text-xs text-slate-500">Revenge trades</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">
                  {behaviour.revengeCount}
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                <p className="text-xs text-slate-500">Trades over the daily max</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">
                  {Math.max(0, behaviour.maxPerDay - 3)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                <p className="text-xs text-slate-500">Trades with no reason recorded</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">
                  {marketTrades.filter((trade) => !trade.explanation).length}
                </p>
              </div>
            </div>

            <div className="mt-6 animate-fade-up" key={tab}>
              <h2 className="text-base font-semibold">Trades that broke the model</h2>
              {nonCompliant.length === 0 && (
                <p className="mt-2 text-sm text-slate-500">
                  No non-compliant closed trades. Every closed trade was recorded
                  as following your model.
                </p>
              )}
              {nonCompliant.length > 0 && (
                <div className="mt-3 overflow-x-auto rounded-xl border border-slate-800">
                  <table className="w-full min-w-[640px] text-left text-sm">
                    <thead className="bg-slate-900/60 text-xs uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Date</th>
                        <th className="px-4 py-3">Instrument</th>
                        <th className="px-4 py-3">Direction</th>
                        <th className="px-4 py-3">Setup</th>
                        <th className="px-4 py-3">P&L</th>
                        <th className="px-4 py-3">Mistakes / notes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800">
                      {nonCompliant.map((trade) => (
                        <tr key={trade.id} className="bg-slate-900/40">
                          <td className="px-4 py-3 text-slate-400">{trade.date}</td>
                          <td className="px-4 py-3 font-medium">
                            {trade.instrument}
                          </td>
                          <td className="px-4 py-3">{trade.direction}</td>
                          <td className="px-4 py-3 text-slate-400">
                            {trade.setup?.trim() || "—"}
                          </td>
                          <td
                            className={`px-4 py-3 tabular-nums ${
                              (trade.pnl ?? 0) >= 0
                                ? "text-emerald-400"
                                : "text-red-400"
                            }`}
                          >
                            {signedMoney(trade.pnl ?? 0)}
                          </td>
                          <td className="px-4 py-3 text-slate-400">
                            {trade.mistakes?.trim() ||
                              trade.explanation?.trim() ||
                              "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}

        {tab === "Recommendations" && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-slate-400">
                Recommendations accepted or dismissed by you, with their outcome
                and measured results.
              </p>
              <Link
                href="/trading-plan"
                className="text-sm text-blue-400 underline"
              >
                Open AI Improvements
              </Link>
            </div>

            {sortedDecisions.length === 0 && (
              <p className="mt-4 rounded-xl border border-dashed border-slate-700 p-8 text-center text-sm text-slate-500">
                No AI recommendations recorded yet. Generate suggestions from the
                Trading Plan page.
              </p>
            )}

            <div className="mt-4 space-y-3">
              {sortedDecisions.map((decision) => (
                <div
                  key={decision.id}
                  className="rounded-xl border border-slate-800 bg-slate-900/60 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold">{decision.title}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {new Date(decision.decidedAt).toLocaleDateString("en-US", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <span
                        className={`rounded-full px-2 py-1 text-xs ${
                          decision.status === "accepted"
                            ? "bg-emerald-400/10 text-emerald-400"
                            : "bg-slate-800 text-slate-400"
                        }`}
                      >
                        {decision.status === "accepted" ? "Accepted" : "Rejected"}
                      </span>
                      {decision.outcome && (
                        <span
                          className={`rounded-full bg-slate-800 px-2 py-1 text-xs ${outcomeColors[decision.outcome]}`}
                        >
                          {outcomeLabels[decision.outcome]}
                        </span>
                      )}
                    </div>
                  </div>

                  {decision.summary && (
                    <p className="mt-3 text-sm text-slate-400">{decision.summary}</p>
                  )}

                  {(decision.baseline || decision.followup) && (
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      {decision.baseline && (
                        <div className="rounded-lg bg-slate-950/40 p-3 text-xs">
                          <p className="text-slate-500">Before</p>
                          <p className="mt-1 tabular-nums">
                            {decision.baseline.trades} trades ·{" "}
                            {decision.baseline.winRate.toFixed(1)}% win ·{" "}
                            {signedMoney(decision.baseline.pnl)}
                          </p>
                        </div>
                      )}
                      {decision.followup && (
                        <div className="rounded-lg bg-slate-950/40 p-3 text-xs">
                          <p className="text-slate-500">After</p>
                          <p className="mt-1 tabular-nums">
                            {decision.followup.trades} trades ·{" "}
                            {decision.followup.winRate.toFixed(1)}% win ·{" "}
                            {signedMoney(decision.followup.pnl)}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}

        {tab === "Progress Tracking" && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {(
                [
                  ["Improved", outcomeCounts.improved, "text-emerald-400"],
                  ["Declined", outcomeCounts.declined, "text-red-400"],
                  ["No change", outcomeCounts.no_change, "text-slate-300"],
                  [
                    "Insufficient data",
                    outcomeCounts.insufficient_data,
                    "text-amber-400",
                  ],
                ] as const
              ).map(([label, count, color]) => (
                <div
                  key={label}
                  className="rounded-xl border border-slate-800 bg-slate-900/60 p-4"
                >
                  <p className="text-xs text-slate-500">{label}</p>
                  <p className={`mt-1 text-2xl font-semibold tabular-nums ${color}`}>
                    {count}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-6 animate-fade-up" key={tab}>
              <h2 className="text-base font-semibold">Measured recommendations</h2>
              {sortedDecisions.filter(
                (decision) => decision.outcome !== null && decision.outcome !== undefined,
              ).length === 0 && (
                <p className="mt-2 text-sm text-slate-500">
                  No recommendation has been measured yet. Complete enough trades
                  after accepting a recommendation to see results.
                </p>
              )}

              <div className="mt-3 space-y-3">
                {sortedDecisions
                  .filter(
                    (decision) =>
                      decision.status === "accepted" &&
                      decision.outcome !== null &&
                      decision.outcome !== undefined,
                  )
                  .map((decision) => (
                    <div
                      key={decision.id}
                      className="rounded-xl border border-slate-800 bg-slate-900/60 p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold">{decision.title}</p>
                          <p className="mt-1 text-xs text-slate-500">
                            {decision.measuredAt
                              ? `Measured ${new Date(
                                  decision.measuredAt,
                                ).toLocaleDateString("en-US", {
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric",
                                })}`
                              : decision.outcome
                              ? outcomeLabels[decision.outcome]
                              : "Not measured yet"}
                          </p>
                        </div>
                        {decision.outcome && (
                          <span
                            className={`rounded-full bg-slate-800 px-2 py-1 text-xs ${outcomeColors[decision.outcome]}`}
                          >
                            {outcomeLabels[decision.outcome]}
                          </span>
                        )}
                      </div>

                      {decision.baseline && decision.followup && (
                        <div className="mt-3 grid gap-2 sm:grid-cols-2">
                          <div className="rounded-lg bg-slate-950/40 p-3 text-xs">
                            <p className="text-slate-500">Before</p>
                            <p className="mt-1 tabular-nums">
                              {decision.baseline.trades} trades ·{" "}
                              {decision.baseline.winRate.toFixed(1)}% win ·{" "}
                              {signedMoney(decision.baseline.pnl)}
                            </p>
                          </div>
                          <div className="rounded-lg bg-slate-950/40 p-3 text-xs">
                            <p className="text-slate-500">After</p>
                            <p className="mt-1 tabular-nums">
                              {decision.followup.trades} trades ·{" "}
                              {decision.followup.winRate.toFixed(1)}% win ·{" "}
                              {signedMoney(decision.followup.pnl)}
                            </p>
                          </div>
                        </div>
                      )}

                      {decision.summary && (
                        <p className="mt-3 text-sm text-slate-400">
                          {decision.summary}
                        </p>
                      )}
                    </div>
                  ))}
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}