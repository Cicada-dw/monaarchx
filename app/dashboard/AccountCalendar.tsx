"use client";

import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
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

const formatCompactPnl = (n: number, currency: string) => {
  const compact = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    notation: "compact",
    maximumFractionDigits: 1,
  });
  return n > 0 ? `+ ${compact.format(n)}` : compact.format(n);
};

function DayStat({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: ReactNode;
  sub?: string;
  tone?: "pos" | "neg";
}) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/5 p-3">
      <p className="text-[10px] uppercase tracking-wider text-white/40">
        {label}
      </p>
      <p
        className={`mt-1 text-sm font-bold ${
          tone === "pos"
            ? "text-emerald-400"
            : tone === "neg"
              ? "text-red-400"
              : "text-white"
        }`}
      >
        {value}
      </p>
      {sub && <p className="text-xs text-white/40">{sub}</p>}
    </div>
  );
}

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const HEADER_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const keyOf = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;

const stripe =
  "repeating-linear-gradient(45deg, rgba(255,255,255,0.02) 0px, rgba(255,255,255,0.02) 2px, transparent 2px, transparent 4px)";

export default function AccountCalendar({
  trades,
  currency,
  showHeader = true,
}: {
  trades: Trade[];
  currency: string;
  showHeader?: boolean;
}) {
  const today = new Date();
  const [monthStart, setMonthStart] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1),
  );
  const [mode, setMode] = useState<"pnl" | "trades">("pnl");
  const [showWeekends, setShowWeekends] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [note, setNote] = useState("");

  const perDate = useMemo(() => {
    const map = new Map<
      string,
      { pnl: number; trades: number; wins: number }
    >();

    for (const t of trades) {
      if (t.status !== "Closed" || t.pnl === null) continue;
      const key = t.date.slice(0, 10);
      const row = map.get(key) ?? { pnl: 0, trades: 0, wins: 0 };
      row.pnl += t.pnl;
      row.trades += 1;
      if (t.pnl > 0) row.wins += 1;
      map.set(key, row);
    }

    return map;
  }, [trades]);

  const year = monthStart.getFullYear();
  const month = monthStart.getMonth();
  const monthKey = `${year}-${String(month + 1).padStart(2, "0")}`;

  const monthEntries = [...perDate.entries()].filter(([date]) =>
    date.startsWith(monthKey),
  );

  const totalPnl = monthEntries.reduce((sum, [, row]) => sum + row.pnl, 0);
  const totalTrades = monthEntries.reduce((sum, [, row]) => sum + row.trades, 0);
  const wins = monthEntries.reduce((sum, [, row]) => sum + row.wins, 0);
  const winRate = totalTrades ? (wins / totalTrades) * 100 : 0;

  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const start = new Date(year, month, 1 - offset);
  const totalCells = Math.ceil((offset + daysInMonth) / 7) * 7;
  const cells = Array.from({ length: totalCells }, (_, index) =>
    new Date(start.getFullYear(), start.getMonth(), start.getDate() + index),
  );

  const downloadCsv = () => {
    const rows = [["Date", "P&L", "Trades", "Wins"]];
    monthEntries.forEach(([date, row]) =>
      rows.push([
        date,
        row.pnl.toFixed(2),
        String(row.trades),
        String(row.wins),
      ]),
    );
    rows.push([
      "Total",
      totalPnl.toFixed(2),
      String(totalTrades),
      String(wins),
    ]);

    const csv = rows.map((row) => row.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `trades-${monthKey}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const todayKey = keyOf(today);

  const dayTrades = useMemo(
    () =>
      selected
        ? trades
            .filter(
              (t) =>
                t.date.slice(0, 10) === selected &&
                t.status === "Closed" &&
                t.pnl !== null,
            )
            .sort((a, b) => a.date.localeCompare(b.date))
        : [],
    [trades, selected],
  );

  const dayPnl = dayTrades.reduce((sum, t) => sum + (t.pnl ?? 0), 0);
  const dayWins = dayTrades.filter((t) => (t.pnl ?? 0) > 0).length;
  const dayLosses = dayTrades.filter((t) => (t.pnl ?? 0) < 0).length;
  const dayWinRate = dayTrades.length ? (dayWins / dayTrades.length) * 100 : 0;
  const bestTrade = dayTrades.length
    ? dayTrades.reduce((a, b) => ((b.pnl ?? 0) > (a.pnl ?? 0) ? b : a))
    : null;
  const worstTrade = dayTrades.length
    ? dayTrades.reduce((a, b) => ((b.pnl ?? 0) < (a.pnl ?? 0) ? b : a))
    : null;

  useEffect(() => {
    if (!selected) return;
    setNote(window.localStorage.getItem(`daily-note:${selected}`) ?? "");
  }, [selected]);

  const handleNoteChange = (value: string) => {
    setNote(value);
    if (selected) {
      window.localStorage.setItem(`daily-note:${selected}`, value);
    }
  };

  useEffect(() => {
    if (!selected) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected]);

  return (
    <>
      {showHeader && (
        <div className="mb-4 flex items-center gap-4">
          <h2 className="text-lg font-semibold whitespace-nowrap text-white">
            Calendar
          </h2>
          <div className="h-px flex-1 bg-white/10" />
        </div>
      )}

      <div className="rounded-xl border border-white/10 bg-slate-900/70 p-4 sm:p-6">
        <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div className="flex flex-col items-center gap-2 min-[420px]:flex-row min-[420px]:items-center md:justify-start">
          <button
            type="button"
            onClick={() => setMonthStart(new Date(year, month - 1, 1))}
            aria-label="Previous month"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white transition-colors hover:bg-white/10"
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>

          <h3 className="min-w-[150px] px-2 text-center text-lg font-bold text-white transition-colors hover:text-emerald-400">
            {monthStart.toLocaleDateString("en-US", {
              month: "long",
              year: "numeric",
            })}
          </h3>

          <button
            type="button"
            onClick={() => setMonthStart(new Date(year, month + 1, 1))}
            aria-label="Next month"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white transition-colors hover:bg-white/10"
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() =>
              setMonthStart(new Date(today.getFullYear(), today.getMonth(), 1))
            }
            className="h-8 cursor-pointer rounded-lg border border-white/10 bg-white/5 px-3 text-xs text-white transition-colors hover:bg-white/10"
          >
            Today
          </button>
        </div>

        <div className="flex flex-col items-center gap-3 md:items-end">
          <div className="flex flex-wrap items-center justify-center gap-3">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setMode("pnl")}
                className={`h-8 cursor-pointer rounded-lg border px-3 text-xs transition-colors ${
                  mode === "pnl"
                    ? "border-emerald-500/30 bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30"
                    : "border-white/10 bg-white/5 text-white hover:bg-white/10"
                }`}
              >
                PnL
              </button>
              <button
                type="button"
                onClick={() => setMode("trades")}
                className={`h-8 cursor-pointer rounded-lg border px-3 text-xs transition-colors ${
                  mode === "trades"
                    ? "border-amber-500/30 bg-amber-500/20 text-amber-400 hover:bg-amber-500/30"
                    : "border-white/10 bg-white/5 text-white hover:bg-white/10"
                }`}
              >
                Trades
              </button>
            </div>

            <div className="hidden items-center gap-2 md:flex">
              <span className="text-[10px] font-medium tracking-wider text-white/50 uppercase">
                Weekends
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={showWeekends}
                onClick={() => setShowWeekends((value) => !value)}
                className={`relative inline-flex h-6 w-11 cursor-pointer items-center rounded-full transition-colors ${
                  showWeekends ? "bg-emerald-500" : "bg-white/20"
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition-transform ${
                    showWeekends ? "translate-x-5" : "translate-x-0.5"
                  }`}
                />
              </button>
            </div>

            <button
              type="button"
              onClick={downloadCsv}
              className="flex h-8 cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 text-xs text-white transition-colors hover:bg-white/10"
            >
              <svg
                className="h-4 w-4"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth="1.5"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3"
                />
              </svg>
              Download
            </button>
          </div>
        </div>
      </div>

      <div className="mb-6 flex flex-wrap items-center gap-x-8 gap-y-4">
        <div className="flex flex-col">
          <span className="text-[10px] font-medium tracking-wider text-white/40 uppercase">
            Month
          </span>
          <p className="text-xl leading-tight font-bold text-white">
            {monthStart.toLocaleDateString("en-US", { month: "long" })}
          </p>
        </div>
        <div className="hidden h-8 w-px bg-white/10 md:block" />
        <div className="flex flex-col">
          <span className="text-[10px] font-medium tracking-wider text-white/40 uppercase">
            Monthly P&L
          </span>
          <p
            className={`text-xl leading-tight font-bold ${
              totalPnl >= 0 ? "text-emerald-400" : "text-red-400"
            }`}
          >
            {formatPnl(totalPnl, currency)}
          </p>
        </div>
        <div className="hidden h-8 w-px bg-white/10 md:block" />
        <div className="flex flex-col">
          <span className="text-[10px] font-medium tracking-wider text-white/40 uppercase">
            Trades
          </span>
          <p className="text-xl leading-tight font-bold text-white">
            {totalTrades}
          </p>
        </div>
        <div className="hidden h-8 w-px bg-white/10 md:block" />
        <div className="flex flex-col">
          <span className="text-[10px] font-medium tracking-wider text-white/40 uppercase">
            Win Rate
          </span>
          <p className="text-xl leading-tight font-bold text-white">
            {winRate.toFixed(1)}%
          </p>
        </div>
      </div>

      <div className="mb-1.5 grid grid-cols-7 gap-1 px-0.5 sm:mb-2 sm:gap-2 sm:px-1">
        {HEADER_DAYS.map((day) => (
          <div
            key={day}
            className="py-1.5 text-center text-[9px] font-semibold tracking-wider text-white/50 uppercase sm:text-xs"
          >
            {day}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-0.5 p-1 sm:gap-2 sm:p-2">
        {cells.map((date) => {
          const key = keyOf(date);
          const inMonth =
            date.getMonth() === month && date.getFullYear() === year;
          const row = inMonth ? perDate.get(key) : undefined;
          const weekend = date.getDay() === 0 || date.getDay() === 6;
          const isToday = key === todayKey;

          const tone = !inMonth
            ? "bg-transparent opacity-40"
            : isToday
              ? "border-emerald-400 bg-emerald-400/10"
              : row && row.pnl > 0
                ? "bg-gradient-to-br from-emerald-500/15 to-emerald-500/5"
                : row && row.pnl < 0
                  ? "bg-gradient-to-br from-red-500/15 to-red-500/5"
                  : showWeekends && weekend
                    ? "bg-white/[0.04]"
                    : "bg-white/5";

          return (
            <div
              key={key}
              onClick={() => inMonth && setSelected(key)}
              className={`relative flex min-h-[72px] cursor-pointer flex-col rounded-xl border border-white/10 p-1.5 transition-all hover:bg-white/10 sm:min-h-[100px] sm:p-3 ${tone} ${
                isToday ? "border-2" : ""
              }`}
              style={
                !inMonth
                  ? {
                      backgroundImage:
                        "repeating-linear-gradient(45deg, rgba(255,255,255,0.02) 0px, rgba(255,255,255,0.02) 2px, transparent 2px, transparent 4px)",
                    }
                  : undefined
              }
            >
              <div className="mb-1.5 flex items-center justify-between gap-1 sm:mb-2">
                <span
                  className={`text-xs font-semibold sm:text-sm ${
                    inMonth ? "text-white" : "text-white/40"
                  }`}
                >
                  {date.getDate()}
                </span>
                <span className="hidden text-[10px] font-medium text-white/20 uppercase sm:block">
                  {DAY_NAMES[date.getDay()]}
                </span>
              </div>

              {row && (
                <div className="flex flex-1 flex-col justify-center gap-1">
                  <span
                    className={`w-full truncate text-center text-[13px] font-bold sm:text-sm ${
                      mode === "pnl"
                        ? row.pnl >= 0
                          ? "text-emerald-400"
                          : "text-red-400"
                        : "text-white"
                    }`}
                  >
                    {mode === "pnl"
                      ? formatCompactPnl(row.pnl, currency)
                      : String(row.trades)}
                  </span>
                  {mode === "pnl" && (
                    <div className="flex items-center justify-center gap-1 text-[10px] text-white/40 sm:text-[11px]">
                      <svg
                        className="h-3.5 w-3.5"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2" />
                      </svg>
                      <span>
                        {row.trades} trade{row.trades === 1 ? "" : "s"}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
      </div>

      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setSelected(null)}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-white/10 bg-slate-900 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-6 py-4">
              <div>
                <h3 className="text-lg font-bold text-white">
                  {new Date(`${selected}T00:00:00`).toLocaleDateString("en-US", {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}
                </h3>
                <p className="text-xs text-white/40">
                  {dayTrades.length} trade{dayTrades.length === 1 ? "" : "s"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close"
                className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-sm text-white hover:bg-white/10"
              >
                ✕
              </button>
            </div>

            <div className="overflow-y-auto px-6 py-5">
              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <h4 className="mb-3 text-xs uppercase tracking-wider text-white/50">
                    Day Statistics
                  </h4>
                  <div className="grid grid-cols-2 gap-3">
                    <DayStat
                      label="Daily P&L"
                      value={formatPnl(dayPnl, currency)}
                      tone={
                        dayPnl > 0
                          ? "pos"
                          : dayPnl < 0
                            ? "neg"
                            : undefined
                      }
                    />
                    <DayStat label="Total Trades" value={dayTrades.length} />
                    <DayStat
                      label="Win Rate"
                      value={`${dayWinRate.toFixed(1)}%`}
                    />
                    <DayStat
                      label="Wins / Losses"
                      value={
                        <>
                          {dayWins}W /{" "}
                          <span className={dayLosses > 0 ? "text-red-400" : ""}>
                            {dayLosses}L
                          </span>
                        </>
                      }
                    />
                    <DayStat
                      label="Best Trade"
                      value={
                        bestTrade
                          ? formatPnl(bestTrade.pnl ?? 0, currency)
                          : "—"
                      }
                      sub={bestTrade?.instrument}
                      tone={
                        bestTrade && (bestTrade.pnl ?? 0) >= 0 ? "pos" : "neg"
                      }
                    />
                    <DayStat
                      label="Worst Trade"
                      value={
                        worstTrade
                          ? formatPnl(worstTrade.pnl ?? 0, currency)
                          : "—"
                      }
                      sub={worstTrade?.instrument}
                      tone={
                        worstTrade && (worstTrade.pnl ?? 0) <= 0 ? "neg" : "pos"
                      }
                    />
                  </div>
                </div>

                <div>
                  <h4 className="mb-3 text-xs uppercase tracking-wider text-white/50">
                    Trades
                  </h4>
                  {dayTrades.length === 0 ? (
                    <p className="py-8 text-center text-sm text-white/40">
                      No trades on this date.
                    </p>
                  ) : (
                    <div className="overflow-hidden rounded-lg border border-white/10">
                      {dayTrades.map((trade) => {
                        const positive = (trade.pnl ?? 0) > 0;
                        return (
                          <div
                            key={trade.id}
                            className="flex items-center gap-3 border-b border-white/5 px-3 py-2 text-sm last:border-0"
                          >
                            <span
                              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-xs font-bold ${
                                positive
                                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                                  : "border-red-500/30 bg-red-500/10 text-red-400"
                              }`}
                            >
                              {positive ? "W" : "L"}
                            </span>
                            <div className="min-w-0">
                              <p className="font-medium text-white">
                                {trade.instrument}
                              </p>
                              <p className="text-xs text-white/40">
                                {trade.direction}
                              </p>
                            </div>
                            <span
                              className={`ml-auto shrink-0 font-semibold ${
                                positive ? "text-emerald-400" : "text-red-400"
                              }`}
                            >
                              {formatPnl(trade.pnl ?? 0, currency)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-5">
                <h4 className="mb-2 flex items-center gap-2 text-xs uppercase tracking-wider text-white/50">
                  <svg
                    className="h-3.5 w-3.5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                  </svg>
                  Daily Note
                </h4>
                <textarea
                  value={note}
                  onChange={(event) => handleNoteChange(event.target.value)}
                  placeholder="Add notes about your trading day... (e.g., market conditions, emotions, lessons learned)"
                  rows={4}
                  className="w-full resize-none rounded-lg border border-white/10 bg-slate-950 p-3 text-sm text-white placeholder:text-white/30 outline-none focus:border-emerald-400/50"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}