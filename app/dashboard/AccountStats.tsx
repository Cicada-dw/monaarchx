"use client";

import { useId, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { breakdown, calculateStats } from "../stats";
import type { Trade } from "../store";

const money = (n: number, currency: string) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(n);

const formatPnl = (n: number, currency: string) => {
  if (n > 0) return `+ ${money(n, currency)}`;
  if (n < 0) return `-${money(Math.abs(n), currency)}`;
  return money(0, currency);
};

const CIRCUMFERENCE = 2 * Math.PI * 54;

const formatDate = (value: string) =>
  new Date(`${value}T00:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

function Ring({
  value,
  max = 3,
  from,
  to,
  children,
}: {
  value: number;
  max?: number;
  from: string;
  to: string;
  children: ReactNode;
}) {
  const id = useId();
  const fraction = Math.min(1, Math.max(0, value / max));

  return (
    <div className="relative" style={{ width: 140, height: 140, padding: 10 }}>
      <svg width="120" height="120" viewBox="0 0 120 120" className="-rotate-90">
        <defs>
          <linearGradient id={id} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={from} stopOpacity={1} />
            <stop offset="100%" stopColor={to} stopOpacity={0.6} />
          </linearGradient>
        </defs>
        <circle
          cx="60"
          cy="60"
          r="54"
          fill="none"
          strokeWidth="12"
          className="stroke-white/10"
        />
        <circle
          cx="60"
          cy="60"
          r="54"
          fill="none"
          stroke={`url(#${id})`}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - fraction)}
          style={{ transition: "stroke-dashoffset 1s ease-out" }}
        />
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        {children}
      </div>
    </div>
  );
}

function WinRateRing({ winRate }: { winRate: number }) {
  const id = useId();
  const redId = useId();
  const fraction = Math.min(1, Math.max(0, winRate / 100));

  return (
    <div className="relative" style={{ width: 140, height: 140, padding: 10 }}>
      <svg width="120" height="120" viewBox="0 0 120 120" className="-rotate-90">
        <defs>
          <linearGradient id={redId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f31260" stopOpacity={1} />
            <stop offset="100%" stopColor="#c20e4d" stopOpacity={0.8} />
          </linearGradient>
          <linearGradient id={id} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#17c964" stopOpacity={1} />
            <stop offset="100%" stopColor="#12a150" stopOpacity={0.8} />
          </linearGradient>
        </defs>
        <circle
          cx="60"
          cy="60"
          r="54"
          fill="none"
          stroke={`url(#${redId})`}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
                    strokeDashoffset={CIRCUMFERENCE * fraction}
                    transform={`rotate(${fraction * 360} 60 60)`}
                  />
        <circle
          cx="60"
          cy="60"
          r="54"
          fill="none"
          stroke={`url(#${id})`}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - fraction)}
        />
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <p className="text-2xl font-bold text-white">{Math.round(winRate)}%</p>
      </div>
    </div>
  );
}

export default function AccountStats({
  trades,
  currency,
  showTitle = true,
}: {
  trades: Trade[];
  currency: string;
  showTitle?: boolean;
}) {
  const stats = calculateStats(trades);
  const [filter, setFilter] = useState<"profitable" | "losing">("profitable");

  const closed = useMemo(
    () =>
      trades
        .filter((t) => t.status === "Closed" && t.pnl !== null)
        .sort((a, b) => a.date.localeCompare(b.date)),
    [trades],
  );

  const wins = closed.filter((t) => (t.pnl ?? 0) > 0);
  const losses = closed.filter((t) => (t.pnl ?? 0) < 0);

  const avgWin = wins.length
    ? wins.reduce((sum, t) => sum + (t.pnl ?? 0), 0) / wins.length
    : null;
  const avgLoss = losses.length
    ? Math.abs(losses.reduce((sum, t) => sum + (t.pnl ?? 0), 0)) / losses.length
    : null;

  const best = closed.length
    ? closed.reduce((a, b) => ((b.pnl ?? 0) > (a.pnl ?? 0) ? b : a))
    : null;
  const worst = closed.length
    ? closed.reduce((a, b) => ((b.pnl ?? 0) < (a.pnl ?? 0) ? b : a))
    : null;

  const recent = closed.slice(-20);

  const lossCount = closed.filter((t) => (t.pnl ?? 0) < 0).length;
  const lossRate = closed.length
    ? Math.round((lossCount / closed.length) * 100)
    : 0;

  const bySymbol = breakdown(trades, "instrument");
  const filteredSymbols = bySymbol.filter((row) =>
    filter === "profitable" ? row.pnl > 0 : row.pnl < 0,
  );
  const maxSymbol = Math.max(1, ...bySymbol.map((row) => Math.abs(row.pnl)));

  const dayData = useMemo(() => {
    if (!closed.length) return [];
    const end = new Date(`${closed[closed.length - 1].date}T00:00:00`);
    const map = new Map<string, number>();
    for (const t of closed) {
      const key = t.date.slice(0, 10);
      map.set(key, (map.get(key) ?? 0) + (t.pnl ?? 0));
    }
    return Array.from({ length: 10 }, (_, index) => {
      const d = new Date(end);
      d.setDate(end.getDate() - index);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
        d.getDate(),
      ).padStart(2, "0")}`;
      return {
        key,
        label: d.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        }),
        pnl: map.get(key) ?? 0,
      };
    });
  }, [closed]);

  const winShare =
    avgWin !== null && avgLoss !== null && avgWin + avgLoss > 0
      ? (avgWin / (avgWin + avgLoss)) * 100
      : 50;

  const rating =
    stats.profitFactor === null
      ? "—"
      : stats.profitFactor > 1.5
        ? "Excellent"
        : stats.profitFactor > 1
          ? "Good"
          : stats.profitFactor === 1
            ? "Break even"
            : "Negative";

  return (
    <div className="space-y-4">
      {showTitle && (
        <div className="mb-2 flex items-center gap-4">
          <h2 className="text-lg font-semibold whitespace-nowrap text-white">
            Statistics
          </h2>
          <div className="h-px flex-1 bg-white/10" />
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        <div className="flex flex-col rounded-xl border border-white/10 bg-slate-900/70 p-6 transition-colors hover:border-white/20 hover:bg-slate-900/90">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h3 className="text-sm font-medium uppercase tracking-wider text-white/60">
              Performance
            </h3>
            <div className="flex shrink-0 items-center gap-2 rounded-lg border border-red-500/20 bg-red-500/5 px-2.5 py-1">
              <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
              <span className="text-xs font-medium text-red-400">
                {lossCount} losses ({lossRate}%)
              </span>
            </div>
          </div>
          <div className="flex flex-1 items-center justify-center">
            <div className="grid min-[480px]:grid-cols-2 gap-6">
              <div className="flex flex-col items-center gap-6 transition-transform duration-200 hover:scale-105">
                <Ring
                  value={stats.profitFactor ?? 0}
                  max={3}
                  from="#f5a524"
                  to="#f5a524"
                >
                  <p className="text-2xl font-bold text-white">
                    {stats.profitFactor === null
                      ? "—"
                      : stats.profitFactor.toFixed(2)}
                  </p>
                  <p className="mt-1 text-xs text-white/50">{rating}</p>
                </Ring>
                <p className="mt-2 text-center text-xs text-white/60">
                  Profit Factor
                </p>
              </div>

              <div className="flex flex-col items-center gap-6 transition-transform duration-200 hover:scale-105">
                <WinRateRing winRate={stats.winRate} />
                <p className="mt-2 text-center text-xs text-white/60">
                  Win Rate
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col rounded-xl border border-white/10 bg-slate-900/70 p-6">
          <h3 className="mb-4 text-sm font-medium uppercase tracking-wider text-white/60">
            Trade Analysis
          </h3>
          <div className="flex flex-1 items-center justify-center">
            <div className="w-full">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500" />
                  <div className="flex flex-col">
                    <span className="text-xs text-white/60">Avg Win</span>
                    <span className="text-sm font-semibold text-white">
                      {avgWin === null ? "—" : formatPnl(avgWin, currency)}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex flex-col">
                    <span className="text-sm font-semibold text-white">
                      {avgLoss === null ? "—" : formatPnl(-avgLoss, currency)}
                    </span>
                    <span className="text-xs text-white/60">Avg Loss</span>
                  </div>
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-red-500" />
                </div>
              </div>

              <div className="relative mb-3 flex h-10 overflow-visible rounded-full">
                <div
                  className="h-full rounded-l-full bg-gradient-to-r from-emerald-500 to-emerald-600"
                  style={{ width: `${winShare}%` }}
                />
                <div
                  className="h-full rounded-r-full bg-gradient-to-r from-red-500 to-red-600"
                  style={{ width: `${100 - winShare}%` }}
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500" />
                  <div className="flex flex-col">
                    <span className="text-xs text-white/60">Best Trade</span>
                    <span className="text-sm font-semibold text-white">
                      {best ? formatPnl(best.pnl ?? 0, currency) : "—"}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex flex-col">
                    <span className="text-sm font-semibold text-white">
                      {worst ? formatPnl(worst.pnl ?? 0, currency) : "—"}
                    </span>
                    <span className="text-xs text-white/60">Worst Trade</span>
                  </div>
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-red-500" />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col rounded-xl border border-white/10 bg-slate-900/70 p-6">
          <h3 className="mb-4 text-sm font-medium uppercase tracking-wider text-white/60">
            Streaks
          </h3>
          <div className="flex flex-1 items-center justify-center">
            {recent.length === 0 ? (
              <p className="text-sm text-slate-500">No closed trades yet</p>
            ) : (
              <div className="grid w-full grid-cols-10 gap-1.5 sm:gap-2">
                {recent.map((t, index) => {
                  const positive = (t.pnl ?? 0) > 0;
                  const result = positive ? "W" : "L";
                  return (
                    <div
                      key={`${t.date}-${t.instrument}-${index}`}
                      className="group relative"
                    >
                      <div
                        className={`flex aspect-square w-full cursor-pointer items-center justify-center rounded-md text-xs font-bold transition-colors sm:rounded-lg sm:text-sm ${
                          positive
                            ? "bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30"
                            : "bg-red-500/20 text-red-400 hover:bg-red-500/30"
                        }`}
                      >
                        {result}
                      </div>
                      <div className="pointer-events-none absolute -top-20 left-1/2 z-20 -translate-x-1/2 opacity-0 transition-opacity group-hover:opacity-100">
                        <div
                          className={`rounded-lg border px-3 py-2 whitespace-nowrap backdrop-blur-sm ${
                            positive
                              ? "border-emerald-500/30 bg-emerald-500/20"
                              : "border-red-500/30 bg-red-500/20"
                          }`}
                        >
                          <p
                            className={`mb-1 text-xs font-semibold ${
                              positive ? "text-emerald-400" : "text-red-400"
                            }`}
                          >
                            {t.instrument}
                          </p>
                          <p
                            className={`text-sm font-bold ${
                              positive ? "text-emerald-400" : "text-red-400"
                            }`}
                          >
                            {formatPnl(t.pnl ?? 0, currency)}
                          </p>
                          <p className="mt-1 text-xs text-white/70 opacity-60">
                            {formatDate(t.date)}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="flex flex-col rounded-xl border border-white/10 bg-slate-900/70 p-6">
          <h3 className="mb-4 text-xs uppercase tracking-wider text-white/60">
            Performance by Day
          </h3>
          <div className="flex flex-1 flex-col">
            <div className="relative mb-2 min-h-0 flex-1">
              <div className="absolute top-1/2 right-0 left-0 z-10 h-px bg-white/30" />
              <div className="mx-auto flex h-full gap-0.5">
                {dayData.map((d) => {
                  const positive = d.pnl >= 0;
                  return (
                    <div
                      key={d.key}
                      className="group relative flex h-full flex-1 flex-col"
                    >
                      <div className="absolute inset-0 rounded transition-colors group-hover:bg-white/5" />
                      {d.pnl !== 0 && (
                        <div
                          className={`absolute left-0 right-0 z-10 cursor-pointer transition-all duration-300 hover:opacity-80 ${
                            positive
                              ? "bottom-1/2 rounded-t bg-gradient-to-t from-emerald-600 to-emerald-500"
                              : "top-1/2 rounded-b bg-gradient-to-b from-red-500 to-red-600"
                          }`}
                          style={{ height: "50%", minHeight: "2px" }}
                        />
                      )}
                      <div className="pointer-events-none absolute top-1/2 left-1/2 z-20 -translate-x-1/2 -translate-y-1/2 opacity-0 transition-opacity group-hover:opacity-100">
                        <div className="rounded border border-white/20 bg-slate-900/90 px-2 py-1 whitespace-nowrap backdrop-blur">
                          <p
                            className={`text-xs font-semibold ${
                              d.pnl >= 0 ? "text-emerald-400" : "text-red-400"
                            }`}
                          >
                            {formatPnl(d.pnl, currency)}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="mx-auto flex gap-0.5">
              {dayData.map((d, index) => (
                              <div key={d.key} className="flex-1 text-center">
                                  <span className="text-[10px] text-white/40">{d.label}</span>
                              </div>
                            ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col rounded-xl border border-white/10 bg-slate-900/70 p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h3 className="text-xs uppercase tracking-wider text-white/60">
              Performance by Symbol
            </h3>
            <div className="relative">
              <select
                value={filter}
                onChange={(event) =>
                  setFilter(event.target.value as "profitable" | "losing")
                }
                className="cursor-pointer appearance-none rounded-lg border border-white/10 bg-white/5 py-1.5 pr-7 pl-3 text-xs text-white transition-colors hover:bg-white/10"
              >
                <option value="profitable" className="bg-slate-900">
                  Profitable
                </option>
                <option value="losing" className="bg-slate-900">
                  Losers
                </option>
              </select>
              <svg
                className="pointer-events-none absolute top-1/2 right-2 h-3 w-3 -translate-y-1/2 text-white/60"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </div>
          </div>

          <div className="flex-1 space-y-3">
            {filteredSymbols.length === 0 && (
              <p className="py-6 text-center text-sm text-slate-500">
                No symbols for this filter.
              </p>
            )}

            {filteredSymbols.map((row) => (
              <div key={row.label}>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="min-w-[60px] text-sm font-semibold text-white">
                      {row.label}
                    </span>
                    <span className="text-xs text-white/40">
                      {row.trades} trade{row.trades === 1 ? "" : "s"}
                    </span>
                  </div>
                  <span
                    className={`text-sm font-bold ${
                      row.pnl >= 0 ? "text-emerald-400" : "text-red-400"
                    }`}
                  >
                    {formatPnl(row.pnl, currency)}
                  </span>
                </div>
                <div className="relative h-6 rounded-lg bg-white/5">
                  <div
                    className={`h-full rounded-lg transition-all duration-500 ${
                      row.pnl >= 0
                        ? "bg-gradient-to-r from-emerald-500 to-emerald-600"
                        : "bg-gradient-to-r from-red-500 to-red-600"
                    }`}
                    style={{
                      width: `${Math.max(
                        0,
                        (Math.abs(row.pnl) / maxSymbol) * 100,
                      )}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}