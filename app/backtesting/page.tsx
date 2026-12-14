"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import AppShell from "../AppShell";
import type { Trade } from "../store";
import {
  deleteBacktestTrade,
  fetchBacktestSessions,
  fetchBacktestTrades,
  fetchTrades,
  updateBacktestSessionReview,
} from "../lib/supabaseData";
import {
  calculateBacktestStats,
  calculateLiveStats,
  compareModels,
  type LiveStats,
} from "./stats";
import BacktestSessionForm from "./BacktestSessionForm";
import BacktestTradeForm from "./BacktestTradeForm";
import type { BacktestSession, BacktestTrade } from "./types";

function r(value: number | null) {
  return value == null ? "—" : `${value > 0 ? "+" : ""}${value.toFixed(2)} R`;
}

function pct(value: number) {
  return `${value.toFixed(1)}%`;
}

function ratio(value: number | null) {
  return value == null ? "—" : value.toFixed(2);
}

function outcomeClasses(outcome: string) {
  switch (outcome) {
    case "Win":
      return "border-emerald-500/30 bg-emerald-500/10 text-emerald-300";
    case "Loss":
      return "border-red-500/30 bg-red-500/10 text-red-300";
    default:
      return "border-slate-600 bg-slate-800 text-slate-300";
  }
}

function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3.5">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 text-lg font-semibold tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

type DiagnosisTone = "good" | "warning" | "bad" | "info";

type Diagnosis = {
  title: string;
  detail: string;
  tone: DiagnosisTone;
};

const DIAGNOSIS_STYLES: Record<DiagnosisTone, string> = {
  good: "border-emerald-400/20 bg-emerald-400/5",
  warning: "border-amber-400/20 bg-amber-400/5",
  bad: "border-red-400/20 bg-red-400/5",
  info: "border-slate-700 bg-slate-900/40",
};

function diagnoseBacktestLive({
  backtest,
  live,
  backtestTrades,
  liveTrades,
  sameInstrument,
}: {
  backtest: ReturnType<typeof calculateBacktestStats>;
  live: LiveStats;
  backtestTrades: number;
  liveTrades: number;
  sameInstrument: boolean;
}): Diagnosis[] {
  const items: Diagnosis[] = [];
  let hasGap = false;

  if (backtestTrades < 30) {
    items.push({
      title: "Small backtest sample",
      detail: `${backtestTrades} closed trade${
        backtestTrades === 1 ? "" : "s"
      } is a small sample. Treat the backtest as provisional until it has more observations.`,
      tone: "warning",
    });
  }

  if (liveTrades === 0) {
    items.push({
      title: "No live sample",
      detail: "There are no closed live trades to compare with yet. Record live trades first; a backtest without a live sample cannot explain execution differences.",
      tone: "bad",
    });
  } else {
    const winGap = backtest.winRate - live.winRate;

    if (Math.abs(winGap) >= 10) {
      hasGap = true;
      items.push({
        title: winGap > 0 ? "Live win rate is lower" : "Live win rate is higher",
        detail: `Backtest win rate is ${pct(
          backtest.winRate,
        )}; live is ${pct(live.winRate)}. That is a ${Math.abs(
          winGap,
        ).toFixed(1)}-point gap. Check whether the same setups, entries and exit rules are being used live.`,
        tone: winGap > 0 ? "warning" : "good",
      });
    }

    const rGap = (backtest.expectancy ?? 0) - (live.avgR ?? 0);

    if (rGap <= -0.25) {
      hasGap = true;
      items.push({
        title: "Average R gap",
        detail: `Backtest expectancy is ${r(
          backtest.expectancy,
        )}; live average R is ${r(live.avgR)}. A negative gap means live trades are finishing farther from their intended risk/reward, or costs are larger than modelled.`,
        tone: "bad",
      });
    }

    if (backtest.modelFollowedRate < 100) {
      const broken = Math.round(
        backtestTrades * (1 - backtest.modelFollowedRate / 100),
      );
      items.push({
        title: "Model execution",
        detail: `${broken} of ${backtestTrades} backtest trades did not follow the model. If live execution is worse, compare these trades with live entries for the same rule breaks.`,
        tone: "warning",
      });
    }

    if (!sameInstrument) {
      items.push({
        title: "Instrument mix",
        detail: "The live sample includes instruments other than this backtest. Compare the same instrument before treating the difference as a model issue.",
        tone: "warning",
      });
    }
  }

  if (!hasGap) {
    items.unshift({
      title: "No large gap detected",
      detail: "The headline metrics are close. Look at trade-level setup quality, costs and execution rather than assuming the model is the problem.",
      tone: "good",
    });
  }

  items.push(
    {
      title: "Costs and slippage",
      detail:
        "Backtests often omit spread, commission, swap and slippage. Live results usually include them, so part of any gap can be execution cost rather than decision quality.",
      tone: "info",
    },
    {
      title: "Overfitting and sample size",
      detail:
        "A high backtest win rate can come from a small or curve-fit sample. Treat results as provisional until the sample is larger and tested out of sample.",
      tone: "info",
    },
  );

  return items;
}

export default function BacktestingPage() {
  const [sessions, setSessions] = useState<BacktestSession[]>([]);
  const [tradesBySession, setTradesBySession] = useState<
    Record<string, BacktestTrade[]>
  >({});
  const [liveTrades, setLiveTrades] = useState<Trade[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showSessionForm, setShowSessionForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [schemaMissing, setSchemaMissing] = useState(false);
  const [error, setError] = useState("");
  const [savingReview, setSavingReview] = useState(false);
  const [review, setReview] = useState({
    worked: "",
    failed: "",
    best: "",
    patterns: "",
    improvements: "",
  });

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const [sessionRows, live] = await Promise.all([
          fetchBacktestSessions(),
          fetchTrades(),
        ]);
        if (!active) return;

        setSessions(sessionRows);
        setLiveTrades(live);
        setSchemaMissing(false);

        const entries = await Promise.all(
          sessionRows.map(async (session) => [
            session.id,
            await fetchBacktestTrades(session.id),
          ] as const),
        );

        if (!active) return;
        setTradesBySession(Object.fromEntries(entries));
        if (sessionRows[0]) setSelectedId(sessionRows[0].id);
      } catch (problem) {
        if (active) {
          const message =
            problem instanceof Error ? problem.message : "Could not load data.";
          const missing = /does not exist|42P01|PGRST205|schema cache/i.test(
            message,
          );
          setSchemaMissing(missing);
          setError(
            missing
              ? "Backtesting tables are not available yet. Run supabase/migrations/20261211_backtesting.sql in the Supabase SQL editor for the same project, then reload."
              : message,
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, []);

  const selected = sessions.find((session) => session.id === selectedId) ?? null;

  useEffect(() => {
    if (!selected) {
      setReview({
        worked: "",
        failed: "",
        best: "",
        patterns: "",
        improvements: "",
      });
      return;
    }

    setReview({
      worked: selected.reviewWorked ?? "",
      failed: selected.reviewFailed ?? "",
      best: selected.reviewBest ?? "",
      patterns: selected.reviewPatterns ?? "",
      improvements: selected.reviewImprovements ?? "",
    });
    // Only reload when the selected session changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const trades = selectedId ? tradesBySession[selectedId] ?? [] : [];
  const liveForSession = useMemo(() => {
    if (!selected) return liveTrades;
    const matching = liveTrades.filter(
      (trade) =>
        trade.instrument.toUpperCase() === selected.instrument.toUpperCase(),
    );
    return matching.length ? matching : liveTrades;
  }, [liveTrades, selected]);

  const stats = useMemo(
    () => calculateBacktestStats(trades),
    [trades],
  );
  const liveStats = useMemo(
    () => calculateLiveStats(liveForSession),
    [liveForSession],
  );

  const equity = useMemo(() => {
    let balance = 0;
    const points = [{ label: "Start", value: 0 }];

    for (const trade of [...trades].sort((a, b) =>
      a.tradedAt.localeCompare(b.tradedAt),
    )) {
      balance += trade.pnlR;
      points.push({ label: trade.tradedAt, value: balance });
    }

    return points;
  }, [trades]);

  const sameInstrumentLive = useMemo(() => {
    if (!selected) return false;
    return liveTrades.some(
      (trade) =>
        trade.instrument.toUpperCase() === selected.instrument.toUpperCase(),
    );
  }, [liveTrades, selected]);

  const diagnoses = useMemo(
    () =>
      diagnoseBacktestLive({
        backtest: stats,
        live: liveStats,
        backtestTrades: stats.totalTrades,
        liveTrades: liveStats.totalTrades,
        sameInstrument: sameInstrumentLive,
      }),
    [stats, liveStats, sameInstrumentLive],
  );
  const models = useMemo(
    () => compareModels(sessions, tradesBySession),
    [sessions, tradesBySession],
  );

  const sessionStats = (sessionId: string) =>
    calculateBacktestStats(tradesBySession[sessionId] ?? []);

  function handleSessionCreated(session: BacktestSession) {
    setError("");
    setSessions((prev) => [session, ...prev]);
    setTradesBySession((prev) => ({ ...prev, [session.id]: [] }));
    setSelectedId(session.id);
    setShowSessionForm(false);
  }

  function handleTradeSaved(trade: BacktestTrade) {
    setError("");
    setTradesBySession((prev) => ({
      ...prev,
      [trade.sessionId]: [...(prev[trade.sessionId] ?? []), trade],
    }));
  }

  async function handleDeleteTrade(trade: BacktestTrade) {
    if (!window.confirm("Delete this backtest trade?")) return;

    try {
      await deleteBacktestTrade(trade.id);
      setTradesBySession((prev) => ({
        ...prev,
        [trade.sessionId]: (prev[trade.sessionId] ?? []).filter(
          (item) => item.id !== trade.id,
        ),
      }));
    } catch (problem) {
      setError(
        problem instanceof Error ? problem.message : "Could not delete trade.",
      );
    }
  }

  async function handleSaveReview() {
    if (!selected) return;

    setSavingReview(true);
    setError("");

    try {
      const updated = await updateBacktestSessionReview(selected.id, {
        worked: review.worked || null,
        failed: review.failed || null,
        best: review.best || null,
        patterns: review.patterns || null,
        improvements: review.improvements || null,
      });

      setSessions((prev) =>
        prev.map((session) => (session.id === updated.id ? updated : session)),
      );
    } catch (problem) {
      setError(
        problem instanceof Error ? problem.message : "Could not save review.",
      );
    } finally {
      setSavingReview(false);
    }
  }

  if (loading) {
    return (
      <AppShell title="Backtesting">
        <p className="mt-4 text-slate-400">Loading backtesting...</p>
      </AppShell>
    );
  }

  return (
    <AppShell title="Backtesting">
      <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-slate-400">
            Test your model on historical data, then compare it with live
            execution instead of blending the two together.
          </p>
          <p className="mt-2 text-xs leading-relaxed text-slate-500">
            Backtest results are measured in R. Live results use account currency.
            Compare win rate, profit factor, R:R and compliance; do not compare
            raw P&L directly.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowSessionForm(true)}
          disabled={schemaMissing}
          className="min-h-11 rounded-lg bg-blue-400 px-4 text-sm font-medium text-black hover:bg-blue-300 disabled:cursor-not-allowed disabled:opacity-50"
        >
          + New session
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-3 rounded-lg border border-red-400/30 bg-red-400/10 px-3 py-2 text-sm text-red-300">
          {error}
        </p>
      )}

      {sessions.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-slate-700 p-10 text-center">
          <p className="text-base font-semibold">No backtesting sessions yet</p>
          <p className="mt-1 text-sm text-slate-500">
            Create a session for a strategy, instrument and date range, then
            record the historical trades.
          </p>
          <button
            type="button"
            onClick={() => setShowSessionForm(true)}
            disabled={schemaMissing}
            className="mt-4 min-h-11 rounded-lg bg-blue-400 px-4 text-sm font-medium text-black hover:bg-blue-300 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Create your first session
          </button>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
          <aside className="space-y-4">
            <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-3">
              <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Sessions
              </h2>
              <div className="mt-2 space-y-2">
                {sessions.map((session) => {
                  const sessionNumbers = sessionStats(session.id);
                  const active = session.id === selectedId;

                  return (
                    <button
                      key={session.id}
                      type="button"
                      onClick={() => setSelectedId(session.id)}
                      className={`w-full rounded-lg border p-3 text-left transition-colors ${
                        active
                          ? "border-blue-400/40 bg-blue-400/10"
                          : "border-slate-800 bg-slate-900/30 hover:border-slate-700"
                      }`}
                    >
                      <p className="truncate text-sm font-semibold">
                        {session.name}
                      </p>
                      <p className="mt-1 truncate text-xs text-slate-400">
                        {session.strategy} · {session.instrument} ·{" "}
                        {session.timeframe}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {sessionNumbers.totalTrades} trades ·{" "}
                        {pct(sessionNumbers.winRate)} win ·{" "}
                        {r(sessionNumbers.expectancy)}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-4">
              <h2 className="text-sm font-semibold">Model comparison</h2>
              <p className="mt-1 text-xs text-slate-500">
                All backtest trades grouped by model.
              </p>

              {models.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">
                  Add trades to compare models.
                </p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[420px] text-left text-xs">
                    <thead className="text-slate-500">
                      <tr>
                        <th className="py-1.5 font-medium">Model</th>
                        <th className="py-1.5 text-right font-medium">Trades</th>
                        <th className="py-1.5 text-right font-medium">Win</th>
                        <th className="py-1.5 text-right font-medium">PF</th>
                        <th className="py-1.5 text-right font-medium">Avg R</th>
                      </tr>
                    </thead>
                    <tbody>
                      {models.map((model) => (
                        <tr
                          key={model.model}
                          className="border-t border-slate-800/70"
                        >
                          <td className="py-2 text-slate-300">{model.model}</td>
                          <td className="py-2 text-right tabular-nums">
                            {model.totalTrades}
                          </td>
                          <td className="py-2 text-right tabular-nums">
                            {pct(model.winRate)}
                          </td>
                          <td className="py-2 text-right tabular-nums">
                            {ratio(model.profitFactor)}
                          </td>
                          <td className="py-2 text-right tabular-nums">
                            {r(model.expectancy)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </aside>

          <main className="min-w-0 space-y-4">
            <section className="rounded-xl border border-slate-800 bg-slate-900/40 p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-wider text-slate-500">
                    {selected?.strategy} · {selected?.timeframe}
                  </p>
                  <h2 className="mt-1 text-xl font-semibold">
                    {selected?.name}
                  </h2>
                  <p className="mt-1 text-xs text-slate-400">
                    {selected?.instrument} · {selected?.model} ·{" "}
                    {selected?.startDate || "—"} to {selected?.endDate || "—"}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-500">Trades</p>
                  <p className="text-lg font-semibold tabular-nums">
                    {stats.totalTrades}
                    <span className="ml-1 text-xs font-normal text-slate-500">
                      / {selected?.plannedTrades ?? 0} planned
                    </span>
                  </p>
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <Stat
                  label="Win rate"
                  value={pct(stats.winRate)}
                  hint={`${stats.wins} wins / ${stats.losses} losses`}
                />
                <Stat
                  label="Profit factor"
                  value={ratio(stats.profitFactor)}
                  hint="Gross wins / gross losses"
                />
                <Stat
                  label="Average R:R"
                  value={ratio(stats.avgRR)}
                  hint="Planned reward / risk"
                />
                <Stat
                  label="Expectancy"
                  value={r(stats.expectancy)}
                  hint="Average R per trade"
                />
                <Stat
                  label="Max drawdown"
                  value={r(-stats.maxDrawdownR)}
                  hint="Worst peak-to-trough"
                />
                <Stat
                  label="Longest win streak"
                  value={String(stats.longestWinStreak)}
                  hint="Consecutive winning trades"
                />
                <Stat
                  label="Longest loss streak"
                  value={String(stats.longestLossStreak)}
                  hint="Consecutive losing trades"
                />
                <Stat
                  label="Model followed"
                  value={pct(stats.modelFollowedRate)}
                  hint="Trades that followed the model"
                />
              </div>
            </section>

            <div className="grid gap-4 xl:grid-cols-[1.1fr_1fr]">
              <section className="rounded-xl border border-slate-800 bg-slate-900/40 p-4 sm:p-5">
                <h2 className="text-base font-semibold">Equity curve (R)</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Cumulative realized R in trade order.
                </p>

                {equity.length < 2 ? (
                  <p className="mt-4 text-sm text-slate-500">
                    Add at least two trades to see the equity curve.
                  </p>
                ) : (
                  <div className="mt-3 h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={equity}
                        margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="#1e293b"
                        />
                        <XAxis
                          dataKey="label"
                          tick={{ fill: "#94a3b8", fontSize: 11 }}
                          interval="preserveStartEnd"
                          minTickGap={24}
                        />
                        <YAxis
                          tick={{ fill: "#94a3b8", fontSize: 11 }}
                          tickFormatter={(value) => `${value}R`}
                          width={48}
                        />
                        <Tooltip
                          contentStyle={{
                            background: "#0f172a",
                            border: "1px solid #334155",
                            borderRadius: "0.5rem",
                            color: "#fff",
                          }}
                          formatter={(value) => [`${Number(value).toFixed(2)}R`, "Equity"]}
                        />
                        <Area
                          type="monotone"
                          dataKey="value"
                          stroke="#60a5fa"
                          fill="#3b82f6"
                          fillOpacity={0.2}
                          strokeWidth={2}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </section>

              <section className="rounded-xl border border-slate-800 bg-slate-900/40 p-4 sm:p-5">
                <h2 className="text-base font-semibold">
                  What explains the difference?
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Signals from this session against the live sample. These are
                  things to investigate, not proof of cause.
                </p>

                <div className="mt-3 space-y-2">
                  {diagnoses.map((item) => (
                    <div
                      key={item.title}
                      className={`rounded-lg border p-3 ${DIAGNOSIS_STYLES[item.tone]}`}
                    >
                      <p className="text-sm font-medium text-white">
                        {item.title}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-400">
                        {item.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            <section className="rounded-xl border border-slate-800 bg-slate-900/40 p-4 sm:p-5">
              <h2 className="text-base font-semibold">Backtesting vs live</h2>
              <p className="mt-1 text-xs text-slate-500">
                Same metrics from all live trades, without combining the two
                datasets.
              </p>

              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[620px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-800 text-xs uppercase tracking-wide text-slate-500">
                      <th className="py-2 font-medium">Metric</th>
                      <th className="py-2 text-right font-medium">Backtest</th>
                      <th className="py-2 text-right font-medium">Live</th>
                      <th className="py-2 text-right font-medium">Difference</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      {
                        label: "Closed trades",
                        backtest: String(stats.totalTrades),
                        live: String(liveStats.totalTrades),
                      },
                      {
                        label: "Win rate",
                        backtest: pct(stats.winRate),
                        live: pct(liveStats.winRate),
                      },
                      {
                        label: "Profit factor",
                        backtest: ratio(stats.profitFactor),
                        live: ratio(liveStats.profitFactor),
                      },
                      {
                        label: "Average R:R",
                        backtest: ratio(stats.avgRR),
                        live: ratio(liveStats.avgRR),
                      },
                      {
                        label: "Average R per trade",
                        backtest: r(stats.expectancy),
                        live: r(liveStats.avgR),
                      },
                      {
                        label: "Model compliance",
                        backtest: pct(stats.modelFollowedRate),
                        live: pct(liveStats.compliance),
                      },
                    ].map((row) => (
                      <tr
                        key={row.label}
                        className="border-b border-slate-800/70 last:border-0"
                      >
                        <td className="py-2.5 text-slate-300">{row.label}</td>
                        <td className="py-2.5 text-right tabular-nums">
                          {row.backtest}
                        </td>
                        <td className="py-2.5 text-right tabular-nums text-slate-400">
                          {row.live}
                        </td>
                        <td className="py-2.5 text-right tabular-nums text-slate-500">
                          {row.backtest === row.live ? "—" : "differs"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-slate-500">
                Live sample: {liveStats.totalTrades} closed trade
                {liveStats.totalTrades === 1 ? "" : "s"}{" "}
                {liveForSession.length !== liveTrades.length
                  ? "for this instrument"
                  : "across all instruments"}. Difference is shown qualitatively
                because live P&L is currency based and backtest P&L is R based.
                A lower live win rate or profit factor is the signal to
                investigate execution, setup selection or market conditions — not
                proof of causation.
              </p>
            </section>

            <section className="rounded-xl border border-slate-800 bg-slate-900/40 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold">Trades</h2>
                <span className="text-xs text-slate-500">
                  {stats.wins} wins · {stats.losses} losses ·{" "}
                  {stats.breakeven} break-even
                </span>
              </div>

              {trades.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">
                  No trades recorded for this session yet.
                </p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[1050px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-800 text-xs uppercase tracking-wide text-slate-500">
                        <th className="py-2 font-medium">Date</th>
                        <th className="py-2 font-medium">Dir</th>
                        <th className="py-2 font-medium">Instrument</th>
                        <th className="py-2 text-right font-medium">Entry</th>
                        <th className="py-2 text-right font-medium">SL</th>
                        <th className="py-2 text-right font-medium">TP</th>
                        <th className="py-2 text-right font-medium">Exit</th>
                        <th className="py-2 text-right font-medium">R:R</th>
                        <th className="py-2 text-right font-medium">R</th>
                        <th className="py-2 font-medium">Result</th>
                        <th className="py-2 font-medium">Model</th>
                        <th className="py-2 font-medium">Reason</th>
                        <th className="py-2 font-medium">Screenshots</th>
                        <th className="py-2" />
                      </tr>
                    </thead>
                    <tbody>
                      {trades.map((trade) => (
                        <tr
                          key={trade.id}
                          className="border-b border-slate-800/70 last:border-0"
                        >
                          <td className="py-2.5 text-slate-300">
                            {trade.tradedAt}
                          </td>
                          <td className="py-2.5">
                            <span
                              className={`rounded-md px-2 py-1 text-xs ${
                                trade.direction === "Buy"
                                  ? "bg-emerald-500/10 text-emerald-300"
                                  : "bg-red-500/10 text-red-300"
                              }`}
                            >
                              {trade.direction}
                            </span>
                          </td>
                          <td className="py-2.5 text-slate-300">
                            {trade.instrument}
                          </td>
                          <td className="py-2.5 text-right tabular-nums">
                            {trade.entryPrice}
                          </td>
                          <td className="py-2.5 text-right tabular-nums text-slate-400">
                            {trade.stopLoss}
                          </td>
                          <td className="py-2.5 text-right tabular-nums text-slate-400">
                            {trade.takeProfit}
                          </td>
                          <td className="py-2.5 text-right tabular-nums">
                            {trade.exitPrice}
                          </td>
                          <td className="py-2.5 text-right tabular-nums">
                            {ratio(trade.riskReward)}
                          </td>
                          <td
                            className={`py-2.5 text-right tabular-nums ${
                              trade.pnlR > 0
                                ? "text-emerald-400"
                                : trade.pnlR < 0
                                  ? "text-red-400"
                                  : "text-slate-300"
                            }`}
                          >
                            {r(trade.pnlR)}
                          </td>
                          <td className="py-2.5">
                            <span
                              className={`rounded-md border px-2 py-1 text-xs ${outcomeClasses(
                                trade.outcome,
                              )}`}
                            >
                              {trade.outcome}
                            </span>
                          </td>
                          <td className="py-2.5 text-xs">
                            {trade.modelFollowed ? (
                              <span className="text-emerald-400">Yes</span>
                            ) : (
                              <span className="text-amber-400">No</span>
                            )}
                          </td>
                          <td className="max-w-[220px] py-2.5 text-xs text-slate-400">
                            <p className="line-clamp-3">{trade.reason ?? "—"}</p>
                          </td>
                          <td className="py-2.5">
                            {trade.entryScreenshot || trade.exitScreenshot ? (
                              <div className="flex gap-1">
                                {trade.entryScreenshot && (
                                  <a
                                    href={trade.entryScreenshot}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="h-10 w-14 overflow-hidden rounded border border-slate-700 bg-slate-800"
                                  >
                                    <img
                                      src={trade.entryScreenshot}
                                      alt="Entry"
                                      className="h-full w-full object-cover"
                                    />
                                  </a>
                                )}
                                {trade.exitScreenshot && (
                                  <a
                                    href={trade.exitScreenshot}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="h-10 w-14 overflow-hidden rounded border border-slate-700 bg-slate-800"
                                  >
                                    <img
                                      src={trade.exitScreenshot}
                                      alt="Exit"
                                      className="h-full w-full object-cover"
                                    />
                                  </a>
                                )}
                              </div>
                            ) : (
                              <span className="text-xs text-slate-600">—</span>
                            )}
                          </td>
                          <td className="py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeleteTrade(trade)}
                              className="rounded-md border border-slate-700 px-2 py-1 text-xs text-slate-400 hover:border-red-400/40 hover:text-red-300"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="rounded-xl border border-slate-800 bg-slate-900/40 p-4 sm:p-5">
              <h2 className="text-base font-semibold">Record a trade</h2>
              <div className="mt-3">
                <BacktestTradeForm
                  key={selected?.id}
                  sessionId={selected?.id ?? ""}
                  defaultInstrument={selected?.instrument ?? "GBPUSD"}
                  onSaved={handleTradeSaved}
                />
              </div>
            </section>

            <section className="rounded-xl border border-slate-800 bg-slate-900/40 p-4 sm:p-5">
              <h2 className="text-base font-semibold">Session review</h2>
              <p className="mt-1 text-xs text-slate-500">
                What worked, what did not, which setups performed best, patterns
                and what to improve.
              </p>

              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="block text-sm text-slate-300">
                  What worked?
                  <textarea
                    value={review.worked}
                    onChange={(event) =>
                      setReview((prev) => ({
                        ...prev,
                        worked: event.target.value,
                      }))
                    }
                    rows={3}
                    className="mt-1 block w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-blue-400"
                  />
                </label>

                <label className="block text-sm text-slate-300">
                  What did not work?
                  <textarea
                    value={review.failed}
                    onChange={(event) =>
                      setReview((prev) => ({
                        ...prev,
                        failed: event.target.value,
                      }))
                    }
                    rows={3}
                    className="mt-1 block w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-blue-400"
                  />
                </label>

                <label className="block text-sm text-slate-300">
                  Best setups
                  <textarea
                    value={review.best}
                    onChange={(event) =>
                      setReview((prev) => ({
                        ...prev,
                        best: event.target.value,
                      }))
                    }
                    rows={3}
                    className="mt-1 block w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-blue-400"
                  />
                </label>

                <label className="block text-sm text-slate-300">
                  Patterns noticed
                  <textarea
                    value={review.patterns}
                    onChange={(event) =>
                      setReview((prev) => ({
                        ...prev,
                        patterns: event.target.value,
                      }))
                    }
                    rows={3}
                    className="mt-1 block w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-blue-400"
                  />
                </label>

                <label className="block text-sm text-slate-300 sm:col-span-2">
                  What needs improvement?
                  <textarea
                    value={review.improvements}
                    onChange={(event) =>
                      setReview((prev) => ({
                        ...prev,
                        improvements: event.target.value,
                      }))
                    }
                    rows={3}
                    className="mt-1 block w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-blue-400"
                  />
                </label>
              </div>

              <div className="mt-3 flex items-center justify-between gap-3">
                <p className="text-xs text-slate-500">
                  {selected?.notes ?? "No session notes."}
                </p>
                <button
                  type="button"
                  onClick={() => void handleSaveReview()}
                  disabled={savingReview}
                  className="min-h-11 rounded-lg bg-blue-400 px-4 text-sm font-medium text-black hover:bg-blue-300 disabled:opacity-60"
                >
                  {savingReview ? "Saving..." : "Save review"}
                </button>
              </div>
            </section>
          </main>
        </div>
      )}

      {showSessionForm && (
        <BacktestSessionForm
          onClose={() => setShowSessionForm(false)}
          onCreated={handleSessionCreated}
        />
      )}
    </AppShell>
  );
}