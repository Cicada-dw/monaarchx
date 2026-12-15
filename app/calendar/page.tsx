"use client";

import Link from "next/link";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import AppShell from "../AppShell";
import {
  accountsForMarket,
  getMarket,
  journalForMarket,
  tradesForMarket,
  type Account,
  type JournalEntry,
  type Market,
  type Trade,
} from "../store";
import { fetchAccounts, fetchTrades, fetchJournal } from "../lib/supabaseData";

const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const STRIPE =
  "repeating-linear-gradient(45deg, rgba(255,255,255,0.02) 0px, rgba(255,255,255,0.02) 2px, transparent 2px, transparent 4px)";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

type CalendarMonth = {
  year: number;
  month: number;
};

type DayData = {
  pnl: number;
  entered: Trade[];
  closed: Trade[];
  journal: JournalEntry[];
};

function dateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function monthCells(year: number, month: number): Date[] {
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  const start = new Date(year, month, 1 - offset);
  const totalCells = Math.ceil((offset + daysInMonth) / 7) * 7;

  return Array.from({ length: totalCells }, (_, index) =>
    new Date(start.getFullYear(), start.getMonth(), start.getDate() + index),
  );
}

function money(amount: number, currency: string, compact = false) {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
      notation: compact ? "compact" : "standard",
      minimumFractionDigits: compact ? 0 : 2,
      maximumFractionDigits: compact ? 1 : 2,
      signDisplay: "exceptZero",
    }).format(amount);
  } catch {
    const value = new Intl.NumberFormat("en-US", {
      notation: compact ? "compact" : "standard",
      maximumFractionDigits: compact ? 1 : 2,
      signDisplay: "exceptZero",
    }).format(amount);

    return compact ? value : `${value} (currency unknown)`;
  }
}

function resultColor(amount: number) {
  if (amount > 0) return "text-emerald-400";
  if (amount < 0) return "text-red-400";
  return "text-slate-300";
}

function DayStat({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500 sm:text-[11px]">
        {label}
      </p>
      <p className="mt-0.5 text-base font-semibold text-white sm:text-lg">
        {value}
      </p>
    </div>
  );
}

function TradeRow({
  trade,
  currency,
}: {
  trade: Trade;
  currency: string;
}) {
  const closed = trade.status === "Closed";
  const meta = [trade.setup, trade.session, trade.timeframe]
    .filter(Boolean)
    .join(" · ");

  return (
    <li className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[15px] font-semibold text-white">
              {trade.instrument}
            </p>
            <span
              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                trade.direction === "BUY"
                  ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
                  : "border-red-400/30 bg-red-400/10 text-red-300"
              }`}
            >
              {trade.direction}
            </span>
            <span
              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                closed
                  ? "border-slate-700 bg-slate-800/60 text-slate-300"
                  : "border-amber-400/30 bg-amber-400/10 text-amber-300"
              }`}
            >
              {trade.status}
            </span>
          </div>

          <p className="mt-1 truncate text-[13px] text-slate-400">
            {trade.accountName}
          </p>
          {meta && (
            <p className="mt-1 truncate text-xs text-slate-500">{meta}</p>
          )}
        </div>

        <div className="shrink-0 text-right">
          {closed && trade.pnl !== null ? (
            <>
              <p className="text-[11px] uppercase tracking-wider text-slate-500">
                P&L
              </p>
              <p
                className={`mt-0.5 text-base font-semibold tabular-nums ${resultColor(
                  trade.pnl,
                )}`}
              >
                {money(trade.pnl, currency)}
              </p>
            </>
          ) : (
            <p className="text-xs font-medium text-amber-300">Open</p>
          )}
        </div>
      </div>
    </li>
  );
}

function TradeSection({
  title,
  trades,
  currency,
}: {
  title: string;
  trades: Trade[];
  currency: string;
}) {
  if (trades.length === 0) return null;

  return (
    <section className="mt-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-blue-400">
          {title}
        </h3>
        <span className="rounded-full border border-slate-700 bg-slate-800/60 px-2 py-0.5 text-[11px] font-medium text-slate-300">
          {trades.length}
        </span>
      </div>

      <ul className="mt-2 space-y-2">
        {trades.map((trade) => (
          <TradeRow key={trade.id} trade={trade} currency={currency} />
        ))}
      </ul>
    </section>
  );
}

export default function CalendarPage() {
  const [market, setMarket] = useState<Market | null | undefined>(undefined);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [journal, setJournal] = useState<JournalEntry[]>([]);

  const [view, setView] = useState<CalendarMonth | null>(null);
  const [todayKey, setTodayKey] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [preferredCurrency, setPreferredCurrency] = useState("");
  const [dataLoaded, setDataLoaded] = useState(false);
  const [mode, setMode] = useState<"pnl" | "trades">("pnl");
  const [showWeekends, setShowWeekends] = useState(true);

  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const now = new Date();

    setView({
      year: now.getFullYear(),
      month: now.getMonth(),
    });
    setTodayKey(dateKey(now));

    setMarket(getMarket());

    async function loadRemote() {
      try {
        const [accs, trds, jrnl] = await Promise.all([
          fetchAccounts(),
          fetchTrades(),
          fetchJournal(),
        ]);
        setAccounts(accs);
        setTrades(trds);
        setJournal(jrnl);
      } catch (error) {
        console.error("Failed to load calendar data", error);
      } finally {
        setDataLoaded(true);
      }
    }

    loadRemote();
  }, []);

  useEffect(() => {
    if (!selected) return;

    const dialog = dialogRef.current;
    if (!dialog) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    if (!dialog.open) {
      dialog.showModal();
    }

    return () => {
      document.body.style.overflow = previousOverflow;

      if (dialog.open) {
        dialog.close();
      }
    };
  }, [selected]);

  const accountCurrencies = useMemo(() => {
    const map = new Map<string, string>();

    accounts.forEach((account) => {
      map.set(account.id, (account.currency || "USD").toUpperCase());
    });

    return map;
  }, [accounts]);

  const marketTrades = useMemo(
    () => tradesForMarket(trades, market ?? null),
    [trades, market],
  );

  const marketJournal = useMemo(
    () => journalForMarket(journal, market ?? null),
    [journal, market],
  );

  const currencies = useMemo(() => {
    const values = new Set<string>();

    accountsForMarket(accounts, market ?? null).forEach((account) => {
      values.add((account.currency || "USD").toUpperCase());
    });

    marketTrades.forEach((trade) => {
      values.add(accountCurrencies.get(trade.accountId) ?? "UNKNOWN");
    });

    return [...values].sort();
  }, [accounts, market, marketTrades, accountCurrencies]);

  const currency = currencies.includes(preferredCurrency)
    ? preferredCurrency
    : (currencies[0] ?? "USD");

  const currencyTrades = useMemo(
    () =>
      marketTrades.filter(
        (trade) =>
          (accountCurrencies.get(trade.accountId) ?? "UNKNOWN") === currency,
      ),
    [marketTrades, accountCurrencies, currency],
  );

  const dayMap = useMemo(() => {
    const map = new Map<string, DayData>();

    function ensure(key: string): DayData {
      const existing = map.get(key);
      if (existing) return existing;

      const day: DayData = {
        pnl: 0,
        entered: [],
        closed: [],
        journal: [],
      };

      map.set(key, day);
      return day;
    }

    currencyTrades.forEach((trade) => {
      ensure(trade.date.slice(0, 10)).entered.push(trade);

      if (trade.status === "Closed" && trade.pnl !== null) {
        const closedKey = (trade.exitDate || trade.date).slice(0, 10);
        const day = ensure(closedKey);

        day.closed.push(trade);
        day.pnl += trade.pnl;
      }
    });

    marketJournal.forEach((entry) => {
      ensure(entry.date.slice(0, 10)).journal.push(entry);
    });

    return map;
  }, [currencyTrades, marketJournal]);

  const cells = useMemo(
    () => (view ? monthCells(view.year, view.month) : []),
    [view],
  );

  const summary = useMemo(() => {
      if (!view) {
        return {
          pnl: 0,
          winningDays: 0,
          losingDays: 0,
          entries: 0,
          journalCount: 0,
          closed: 0,
          wins: 0,
        };
      }

      let pnl = 0;
      let winningDays = 0;
      let losingDays = 0;
      let entries = 0;
      let journalCount = 0;
      let closed = 0;
      let wins = 0;

      cells.forEach((cell) => {
        if (
          cell.getFullYear() !== view.year ||
          cell.getMonth() !== view.month
        ) {
          return;
        }

        const day = dayMap.get(dateKey(cell));
        if (!day) return;

      pnl += day.pnl;
      entries += day.entered.length;
      journalCount += day.journal.length;

      if (day.pnl > 0) winningDays += 1;
      if (day.pnl < 0) losingDays += 1;

      day.closed.forEach((trade) => {
        if (trade.pnl === null) return;
        closed += 1;
        if (trade.pnl > 0) wins += 1;
      });
    });

    return { pnl, winningDays, losingDays, entries, journalCount, closed, wins };
  }, [cells, dayMap, view]);

  const winRate = summary.closed ? (summary.wins / summary.closed) * 100 : 0;

  function changeMonth(amount: number) {
    setSelected(null);

    setView((previous) => {
      if (!previous) return previous;

      const next = new Date(previous.year, previous.month + amount, 1);

      return {
        year: next.getFullYear(),
        month: next.getMonth(),
      };
    });
  }

  function goToday() {
    const now = new Date();

    setTodayKey(dateKey(now));
    setSelected(null);
    setView({
      year: now.getFullYear(),
      month: now.getMonth(),
    });
  }

  if (!view || market === undefined || !dataLoaded) {
    return (
      <AppShell title="Calendar">
        <p className="mt-4 text-slate-400">Loading calendar...</p>
      </AppShell>
    );
  }

  if (!market) {
    return (
      <AppShell title="Calendar">
        <Link
          href="/select-market"
          className="mt-4 inline-block text-blue-400 underline"
        >
          Choose a market to view your calendar
        </Link>
      </AppShell>
    );
  }

  const selectedData = selected ? dayMap.get(selected) : undefined;

  const selectedTitle = selected
      ? new Date(`${selected}T12:00:00`).toLocaleDateString("en-US", {
          weekday: "long",
          month: "long",
          day: "numeric",
          year: "numeric",
        })
      : "";

    const closedTrades = selectedData
        ? Array.from(
            new Map(
              selectedData.closed.map((trade) => [trade.id, trade] as const),
            ).values(),
          )
        : [];

      const enteredTrades = selectedData
        ? selectedData.entered.filter(
            (trade) =>
              trade.status !== "Closed" &&
              !closedTrades.some((closed) => closed.id === trade.id),
          )
        : [];

      const dayWinRate =
        closedTrades.length > 0
          ? `${Math.round(
              (closedTrades.filter((trade) => (trade.pnl ?? 0) > 0).length /
                closedTrades.length) *
                100,
            )}%`
          : "—";

  const summaryItems = [
        {
          label: "Month",
          value: MONTH_NAMES[view.month],
          color: "text-white",
        },
        {
          label: "Monthly P&L",
          value: money(summary.pnl, currency),
          color: resultColor(summary.pnl),
        },
    { label: "Trades", value: String(summary.entries), color: "text-white" },
    { label: "Win Rate", value: `${winRate.toFixed(1)}%`, color: "text-white" },
    {
      label: "Winning days",
      value: String(summary.winningDays),
      color: "text-emerald-400",
    },
    {
      label: "Losing days",
      value: String(summary.losingDays),
      color: "text-red-400",
    },
    {
      label: "Journal entries",
      value: String(summary.journalCount),
      color: "text-white",
    },
  ];

    const downloadCsv = () => {
      const rows: (string | number)[][] = [
        ["Date", "P&L", "Trades", "Journal entries"],
      ];

      cells.forEach((cell) => {
        if (
          cell.getFullYear() !== view.year ||
          cell.getMonth() !== view.month
        ) {
          return;
        }

        const day = dayMap.get(dateKey(cell));
        rows.push([
          dateKey(cell),
          day ? day.pnl.toFixed(2) : "0.00",
          day ? day.entered.length : 0,
                  day ? day.journal.length : 0,
        ]);
      });

      rows.push([
        "Total",
        summary.pnl.toFixed(2),
        summary.entries,
        summary.journalCount,
      ]);

      const csv = rows.map((row) => row.join(",")).join("\n");
      const blob = new Blob([csv], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `calendar-${view.year}-${String(view.month + 1).padStart(2, "0")}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    };

    return (
        <AppShell title="Calendar">
          <div className="mt-2 h-px bg-white/10" />

          {currencies.length > 1 && (
            <label className="mt-4 block text-sm text-slate-400">
              Account currency
              <select
                value={currency}
                onChange={(event) => {
                  setSelected(null);
                  setPreferredCurrency(event.target.value);
                }}
                className="mt-1 block min-h-11 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-base text-white sm:w-48 sm:text-sm"
              >
                {currencies.map((item) => (
                  <option key={item} value={item}>
                    {item === "UNKNOWN" ? "Unknown currency" : item}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="glass-card mt-4 rounded-xl p-4 sm:p-6">
            <div className="flex flex-col items-stretch justify-between gap-4 md:flex-row md:items-center">
              <div className="flex flex-col items-center justify-center gap-2 min-[420px]:flex-row min-[420px]:items-center md:mr-auto md:justify-start">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => changeMonth(-1)}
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
                    {MONTH_NAMES[view.month]} {view.year}
                  </h3>

                  <button
                    type="button"
                    onClick={() => changeMonth(1)}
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
                    onClick={goToday}
                    className="h-8 cursor-pointer rounded-lg border border-white/10 bg-white/5 px-3 text-xs text-white transition-colors hover:bg-white/10"
                  >
                    Today
                  </button>
                </div>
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
                  <Link
                    href="/calendar/economic"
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
                        d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
                      />
                    </svg>
                    Economic
                  </Link>
                </div>
              </div>
            </div>
          </div>

          <div className="glass-panel mt-4 rounded-xl border border-white/10 bg-white/5 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
              {summaryItems.map((item, index) => (
                <Fragment key={item.label}>
                  {index > 0 && (
                    <div className="hidden h-8 w-px bg-white/10 md:block" />
                  )}
                  <div className="flex flex-col">
                    <span className="text-[10px] font-medium tracking-wider text-white/40 uppercase">
                      {item.label}
                    </span>
                    <p className={`text-xl leading-tight font-bold ${item.color}`}>
                      {item.value}
                    </p>
                  </div>
                </Fragment>
              ))}
            </div>
          </div>

                  <div className="mt-4 overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
                                    <div className="mb-1.5 grid grid-cols-7 gap-1 px-0.5 sm:mb-2 sm:gap-2 sm:px-1">
                                      {WEEK_DAYS.map((day) => (
                                        <div
                                          key={day}
                                          className="py-1.5 text-center text-[9px] font-semibold tracking-wider text-white/50 uppercase sm:text-xs"
                                        >
                                          {day}
                                        </div>
                                      ))}
                                    </div>

                                    <div className="grid grid-cols-7 gap-0.5 p-1 sm:gap-2 sm:p-2">
                                    {cells.map((cell) => {
                                      const key = dateKey(cell);
                                      const day = dayMap.get(key);
                                      const inMonth =
                                        cell.getFullYear() === view.year &&
                                        cell.getMonth() === view.month;
                                      const isToday = key === todayKey;
                                      const weekend = cell.getDay() === 0 || cell.getDay() === 6;
                                      const weekendHidden = !showWeekends && weekend;

                                      const activityCount = day
                                        ? new Set([
                                            ...day.entered.map((trade) => trade.id),
                                            ...day.closed.map((trade) => trade.id),
                                          ]).size
                                        : 0;

                                      const tone = !inMonth
                                        ? "bg-transparent opacity-40"
                                        : isToday
                                          ? "bg-blue-400/10 ring-1 ring-inset ring-blue-400/60"
                                          : day && day.pnl > 0
                                            ? "bg-gradient-to-br from-emerald-500/15 to-emerald-500/5"
                                            : day && day.pnl < 0
                                              ? "bg-gradient-to-br from-red-500/15 to-red-500/5"
                                              : showWeekends && weekend
                                                ? "bg-white/[0.04]"
                                                : "bg-white/5";

                                      return (
                                        <button
                                          key={key}
                                          type="button"
                                          onClick={() => setSelected(key)}
                                          aria-current={isToday ? "date" : undefined}
                                          aria-label={`${key}: ${
                                            day?.closed.length ? `P&L ${money(day.pnl, currency)}. ` : ""
                                          }${activityCount} trades, ${day?.journal.length ?? 0} journal entries`}
                                          title={
                                            day?.closed.length
                                              ? `${key}: ${money(day.pnl, currency)}`
                                              : key
                                          }
                                          className={`relative flex min-h-[72px] min-w-0 cursor-pointer flex-col rounded-xl border border-white/10 p-1.5 text-left transition-all hover:bg-white/10 sm:min-h-[100px] sm:p-3 ${tone} ${
                                            isToday ? "border-2 border-blue-400" : ""
                                          } focus-visible:relative focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-blue-400`}
                                          style={!inMonth ? { backgroundImage: STRIPE } : undefined}
                                        >
                                          <div className="mb-1.5 flex items-center justify-between gap-1 sm:mb-2">
                                            <div className="flex min-w-0 items-center gap-1">
                                              <span
                                                className={`text-xs font-semibold sm:text-sm ${
                                                  inMonth ? "text-white" : "text-white/40"
                                                }`}
                                              >
                                                {cell.getDate()}
                                              </span>
                                              {!!day?.journal.length && (
                                                <span
                                                  aria-hidden="true"
                                                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-purple-400"
                                                />
                                              )}
                                            </div>
                                            <span className="hidden shrink-0 text-[10px] font-medium text-white/20 uppercase sm:block">
                                              {DAY_NAMES[cell.getDay()]}
                                            </span>
                                          </div>

                                          {!weekendHidden && activityCount > 0 && (
                                            <div className="flex flex-1 flex-col justify-center gap-1">
                                              {mode === "pnl" && day?.closed.length ? (
                                                <>
                                                  <span
                                                    className={`w-full truncate text-center text-[13px] font-bold sm:text-base ${resultColor(day.pnl)}`}
                                                  >
                                                    {money(day.pnl, currency, true)}
                                                  </span>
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
                                                      {activityCount} trade{activityCount === 1 ? "" : "s"}
                                                    </span>
                                                  </div>
                                                </>
                                              ) : (
                                                <>
                                                  <span className="text-[13px] font-bold text-white sm:text-base">
                                                    {activityCount}
                                                  </span>
                                                  <span className="text-[10px] text-white/40 sm:text-[11px]">
                                                    trade{activityCount === 1 ? "" : "s"}
                                                  </span>
                                                </>
                                              )}
                                            </div>
                                          )}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>

      {selected && (
              <dialog
                ref={dialogRef}
                onCancel={() => setSelected(null)}
                aria-labelledby="calendar-day-title"
                className="m-auto flex max-h-[85dvh] w-[calc(100%-2rem)] max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 p-0 text-white shadow-2xl backdrop:bg-black/70"
              >
                <header className="shrink-0 border-b border-slate-800 p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium tracking-wider text-slate-500 uppercase">
                        Day details
                      </p>
                      <h2
                        id="calendar-day-title"
                        className="mt-1 min-w-0 break-words text-xl font-semibold"
                      >
                        {selectedTitle}
                      </h2>
                    </div>

                    <button
                      type="button"
                      autoFocus
                      onClick={() => setSelected(null)}
                      aria-label="Close day details"
                      className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-slate-700 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-2 focus-visible:outline-blue-400"
                    >
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 20 20"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        className="h-5 w-5"
                      >
                        <path d="m5 5 10 10M15 5 5 15" strokeLinecap="round" />
                      </svg>
                    </button>
                  </div>
                </header>

                <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
                  {!selectedData ? (
                    <div className="py-10 text-center">
                      <div className="mx-auto grid h-12 w-12 place-items-center rounded-full border border-slate-700 bg-slate-800/50 text-slate-400">
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          className="h-6 w-6"
                        >
                          <rect x="3" y="5" width="18" height="16" rx="2" />
                          <path d="M8 3v4M16 3v4M3 10h18" strokeLinecap="round" />
                        </svg>
                      </div>
                      <p className="mt-3 text-sm font-medium text-white">
                        No activity on this day.
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        No trades or journal entries in the current view.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="rounded-xl border border-slate-800 bg-slate-950 p-5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                              Realized P&L
                            </p>
                            <p
                              className={`mt-1 break-all text-3xl font-semibold ${resultColor(
                                selectedData.pnl,
                              )}`}
                            >
                              {closedTrades.length > 0
                                                              ? money(selectedData.pnl, currency)
                                                              : "—"}
                            </p>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="text-[11px] uppercase tracking-wider text-slate-500">
                              Currency
                            </p>
                            <p className="mt-1 text-base font-medium text-slate-300">
                              {currency}
                            </p>
                          </div>
                        </div>

                        <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-800 pt-3">
                          <DayStat
                            label="Entered"
                            value={String(selectedData.entered.length)}
                          />
                          <DayStat
                                                      label="Closed"
                                                      value={String(closedTrades.length)}
                                                    />
                          <DayStat label="Win rate" value={dayWinRate} />
                        </div>
                      </div>

                      <TradeSection
                                              title="Trades Entered"
                                              trades={enteredTrades}
                                              currency={currency}
                                            />

                                            <TradeSection
                                              title="Trades Closed"
                                              trades={closedTrades}
                                              currency={currency}
                                            />

                      {selectedData.journal.length > 0 && (
                        <section className="mt-5">
                          <div className="flex items-center justify-between gap-3">
                            <h3 className="text-xs font-semibold uppercase tracking-wider text-blue-400">
                              Journal Entries
                            </h3>
                            <span className="rounded-full border border-slate-700 bg-slate-800/60 px-2 py-0.5 text-[11px] font-medium text-slate-300">
                              {selectedData.journal.length}
                            </span>
                          </div>

                          <ul className="mt-2 space-y-2">
                            {selectedData.journal.map((entry) => (
                              <li
                                key={entry.id}
                                className="rounded-xl border border-slate-800 bg-slate-950/60 p-4"
                              >
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="text-[15px] font-medium text-white">
                                    {entry.title}
                                  </p>
                                  <span className="rounded-full border border-purple-400/30 bg-purple-400/10 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider text-purple-300">
                                    {entry.category}
                                  </span>
                                </div>
                                <p className="mt-1 line-clamp-3 text-sm leading-relaxed text-slate-400">
                                  {entry.content}
                                </p>
                                <p className="mt-2 text-xs text-slate-500">
                                  {entry.date}
                                </p>
                              </li>
                            ))}
                          </ul>
                        </section>
                      )}
                    </>
                  )}
                </div>

                <footer className="shrink-0 flex items-center justify-between gap-3 border-t border-slate-800 bg-slate-900/90 p-4 sm:p-5">
                  <p className="text-xs text-slate-500">
                    P&L uses the closing date.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="min-h-11 rounded-lg bg-slate-800 px-4 text-sm font-medium text-white transition-colors hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-blue-400"
                  >
                    Done
                  </button>
                </footer>
              </dialog>
            )}
    </AppShell>
  );
}
