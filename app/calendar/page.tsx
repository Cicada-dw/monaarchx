"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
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

function monthCells(year: number, month: number): (Date | null)[] {
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;

  const cells: (Date | null)[] = [];

  for (let index = 0; index < offset; index++) {
    cells.push(null);
  }

  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(new Date(year, month, day));
  }

  while (cells.length % 7 !== 0) {
    cells.push(null);
  }

  return cells;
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

function DayTrades({
  title,
  trades,
  currency,
  showPnl = false,
}: {
  title: string;
  trades: Trade[];
  currency: string;
  showPnl?: boolean;
}) {
  if (trades.length === 0) return null;

  return (
    <section className="mt-5">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-blue-400">
        {title} ({trades.length})
      </h3>

      <ul className="mt-3 space-y-2">
        {trades.map((trade) => (
          <li
            key={trade.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-950 p-3"
          >
            <div className="min-w-0">
              <p className="wrap-break-word text-sm font-medium">
                {trade.instrument}{" "}
                <span
                  className={
                    trade.direction === "BUY"
                      ? "text-emerald-400"
                      : "text-red-400"
                  }
                >
                  {trade.direction}
                </span>
              </p>

              <p className="mt-1 wrap-break-word text-xs text-slate-400">
                {trade.accountName}
              </p>
            </div>

            {showPnl && trade.pnl !== null ? (
              <span
                className={`break-all text-sm font-semibold ${resultColor(
                  trade.pnl,
                )}`}
              >
                {money(trade.pnl, currency)}
              </span>
            ) : (
              <span className="text-xs text-slate-400">{trade.status}</span>
            )}
          </li>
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
    let pnl = 0;
    let winningDays = 0;
    let losingDays = 0;
    let entries = 0;
    let journalCount = 0;

    cells.forEach((cell) => {
      if (!cell) return;

      const day = dayMap.get(dateKey(cell));
      if (!day) return;

      pnl += day.pnl;
      entries += day.entered.length;
      journalCount += day.journal.length;

      if (day.pnl > 0) winningDays += 1;
      if (day.pnl < 0) losingDays += 1;
    });

    return { pnl, winningDays, losingDays, entries, journalCount };
  }, [cells, dayMap]);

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

  const summaryCards = [
    {
      label: `Monthly P&L · ${currency}`,
      value: money(summary.pnl, currency),
      color: resultColor(summary.pnl),
    },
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
      label: "Trades entered",
      value: String(summary.entries),
      color: "text-white",
    },
    {
      label: "Journal entries",
      value: String(summary.journalCount),
      color: "text-white",
    },
  ];

  return (
    <AppShell title="Calendar">
      <p className="mt-2 text-sm text-slate-400 sm:text-base">
        Your {market} activity. Tap a day to see its trades and journal entries.
      </p>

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

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">
          {MONTH_NAMES[view.month]} {view.year}
        </h2>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => changeMonth(-1)}
            aria-label="Previous month"
            className="grid h-11 w-11 place-items-center rounded-lg border border-slate-700 hover:bg-slate-800"
          >
            ←
          </button>

          <button
            type="button"
            onClick={goToday}
            className="min-h-11 rounded-lg border border-slate-700 px-4 text-sm hover:bg-slate-800"
          >
            Today
          </button>

          <button
            type="button"
            onClick={() => changeMonth(1)}
            aria-label="Next month"
            className="grid h-11 w-11 place-items-center rounded-lg border border-slate-700 hover:bg-slate-800"
          >
            →
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-5">
        {summaryCards.map((card, index) => (
          <div
            key={card.label}
            className={`min-w-0 rounded-xl border border-slate-800 bg-slate-900 p-4 ${
              index === 4 ? "col-span-2 lg:col-span-1" : ""
            }`}
          >
            <p className="text-xs text-slate-400">{card.label}</p>
            <p
              className={`mt-2 break-all text-lg font-semibold sm:text-xl ${card.color}`}
            >
              {card.value}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-6 overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
        <div className="grid grid-cols-7 border-b border-slate-800">
          {WEEK_DAYS.map((day) => (
            <div
              key={day}
              className="py-3 text-center text-[10px] font-medium uppercase text-slate-400 sm:text-xs"
            >
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {cells.map((cell, index) => {
            if (!cell) {
              return (
                <div
                  key={`empty-${index}`}
                  aria-hidden="true"
                  className="min-h-24 border-b border-r border-slate-800 bg-slate-950/30 sm:min-h-28"
                />
              );
            }

            const key = dateKey(cell);
            const day = dayMap.get(key);
            const isToday = key === todayKey;

            const activityCount = day
              ? new Set([
                  ...day.entered.map((trade) => trade.id),
                  ...day.closed.map((trade) => trade.id),
                ]).size
              : 0;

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
                className={`flex min-h-24 min-w-0 flex-col border-b border-r border-slate-800 px-1 py-2 text-left transition-colors hover:bg-slate-800 focus-visible:relative focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-blue-400 sm:min-h-28 sm:px-3 ${
                  isToday
                    ? "bg-blue-400/10 ring-1 ring-inset ring-blue-400/60"
                    : ""
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`text-xs sm:text-sm ${
                      isToday ? "font-bold text-blue-400" : "text-slate-300"
                    }`}
                  >
                    {cell.getDate()}
                  </span>

                  {!!day?.journal.length && (
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 shrink-0 rounded-full bg-purple-400 sm:h-2 sm:w-2"
                    />
                  )}
                </div>

                {activityCount > 0 && (
                  <p className="mt-2 w-full truncate text-[10px] text-slate-400 sm:text-xs">
                    <span className="sm:hidden">T: {activityCount}</span>
                    <span className="hidden sm:inline">
                      {activityCount} trade{activityCount === 1 ? "" : "s"}
                    </span>
                  </p>
                )}

                {!!day?.closed.length && (
                  <p
                    className={`mt-auto w-full truncate pt-2 text-[10px] font-semibold sm:text-xs ${resultColor(
                      day.pnl,
                    )}`}
                  >
                    <span className="sm:hidden">
                      {money(day.pnl, currency, true)}
                    </span>
                    <span className="hidden sm:inline">
                      {money(day.pnl, currency)}
                    </span>
                  </p>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <p className="mt-3 text-xs leading-relaxed text-slate-400">
        Purple dot = journal entry. T = trades entered or closed that day. Phone
        amounts are abbreviated; tap a day for full values.
      </p>

      <p className="mt-2 text-xs leading-relaxed text-slate-500">
        P&L uses the closing date, or the entry date for older trades without a
        closing date. Results are shown in {currency}; journal entries include
        the whole {market} workspace.
      </p>

      {selected && (
        <dialog
          ref={dialogRef}
          onCancel={() => setSelected(null)}
          aria-labelledby="calendar-day-title"
          className="m-auto max-h-[85dvh] w-[calc(100%-2rem)]max-w-lg overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-4 text-white shadow-2xl backdrop:bg-black/70 sm:p-6"
        >
          <div className="flex items-start justify-between gap-3">
            <h2
              id="calendar-day-title"
              className="min-w-0 text-lg font-semibold"
            >
              {selectedTitle}
            </h2>

            <button
              type="button"
              autoFocus
              onClick={() => setSelected(null)}
              aria-label="Close day details"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-slate-700 hover:bg-slate-800"
            >
              ✕
            </button>
          </div>

          {!!selectedData?.closed.length && (
            <div className="mt-4 rounded-xl bg-slate-950 p-4">
              <p className="text-xs text-slate-400">
                Realized P&L · {currency}
              </p>
              <p
                className={`mt-1 break-all text-2xl font-semibold ${resultColor(
                  selectedData.pnl,
                )}`}
              >
                {money(selectedData.pnl, currency)}
              </p>
            </div>
          )}

          {!selectedData && (
            <p className="mt-5 text-sm text-slate-400">
              No activity on this day in the current view.
            </p>
          )}

          {selectedData && (
            <>
              <DayTrades
                title="Trades entered"
                trades={selectedData.entered}
                currency={currency}
              />

              <DayTrades
                title="Trades closed"
                trades={selectedData.closed}
                currency={currency}
                showPnl
              />

              {selectedData.journal.length > 0 && (
                <section className="mt-5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-blue-400">
                    Journal entries ({selectedData.journal.length})
                  </h3>

                  <ul className="mt-3 space-y-2">
                    {selectedData.journal.map((entry) => (
                      <li
                        key={entry.id}
                        className="rounded-lg bg-slate-950 p-3"
                      >
                        <p className="wrap-break-word text-sm font-medium">
                          {entry.title}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                          {entry.category}
                        </p>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}

          <button
            type="button"
            onClick={() => setSelected(null)}
            className="mt-6 min-h-11 w-full rounded-lg bg-slate-800 px-4 text-sm font-medium hover:bg-slate-700"
          >
            Close
          </button>
        </dialog>
      )}
    </AppShell>
  );
}
