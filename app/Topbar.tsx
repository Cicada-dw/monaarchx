"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "./lib/supabase";
import {
  fetchAccounts,
  fetchBacktestSessions,
  fetchDecisions,
  fetchJournal,
  fetchProfile,
  fetchPayouts,
  fetchTrades,
} from "./lib/supabaseData";
import { getMarket, type Account, type JournalEntry, type Profile, type Trade } from "./store";
import type { BacktestSession } from "./backtesting/types";
import {
  markNotificationsRead,
  readNotificationIds,
} from "./lib/notificationRead";

type NotificationTone = "positive" | "negative" | "warning" | "info";

type NotificationItem = {
  id: string;
  title: string;
  detail: string;
  category: string;
  tone: NotificationTone;
  time: string;
};

type SearchItem = {
  id: string;
  label: string;
  detail: string;
  href: string;
  kind:
    | "Trade"
    | "Account"
    | "Payout"
    | "Journal"
    | "Backtest"
    | "Insight";
};

function initials(name: string) {
  return (
    name
      .split(" ")
      .map((word) => word[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "T"
  );
}

function timeLabel(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export default function Topbar({
  title,
  collapsed,
  onToggleCollapsed,
}: {
  title: string;
  collapsed: boolean;
  onToggleCollapsed: () => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [email, setEmail] = useState("");
  const [trades, setTrades] = useState<Trade[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [payouts, setPayouts] = useState<
    Awaited<ReturnType<typeof fetchPayouts>>
  >([]);
  const [decisions, setDecisions] = useState<Record<string, unknown>>({});
  const [journal, setJournal] = useState<JournalEntry[]>([]);
  const [backtests, setBacktests] = useState<BacktestSession[]>([]);
  const [userId, setUserId] = useState("");
  const [readIds, setReadIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const session = (await supabase.auth.getSession()).data.session;
        const [
          nextProfile,
          nextTrades,
          nextAccounts,
        ] = await Promise.all([
          fetchProfile(),
          fetchTrades(),
          fetchAccounts(),
        ]);
        const [nextJournal, nextBacktests] = await Promise.all([
          fetchJournal().catch(() => []),
          fetchBacktestSessions().catch(() => []),
        ]);
        if (!active) return;

        setUserId(session?.user.id ?? "");
        setEmail(session?.user.email ?? nextProfile.email ?? "");
        setProfile(nextProfile);
        setTrades(nextTrades);
        setAccounts(nextAccounts);
        setJournal(nextJournal);
        setBacktests(nextBacktests);

        const market = getMarket();
        if (market) {
          const [nextPayouts, nextDecisions] = await Promise.all([
            fetchPayouts(),
            fetchDecisions(market),
          ]);
          if (active) {
            setPayouts(nextPayouts);
            setDecisions(nextDecisions as Record<string, unknown>);
          }
        }
      } catch {
        // The topbar is a convenience layer; the pages keep their own errors.
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!userId) return;
    setReadIds(readNotificationIds(userId));
  }, [userId]);

  const notifications = useMemo<NotificationItem[]>(() => {
    const next: NotificationItem[] = [];

    for (const trade of [...trades]
      .filter((row) => row.status === "Closed" && row.pnl !== null)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 5)) {
      next.push({
        id: `trade-${trade.id}`,
        title: `Trade closed: ${trade.instrument}`,
        detail: `${trade.accountName} · ${trade.direction}`,
        category: "Trading",
        tone: (trade.pnl ?? 0) >= 0 ? "positive" : "negative",
        time: trade.date,
      });
    }

    for (const payout of [...payouts]
      .sort((a, b) => b.dateRequested.localeCompare(a.dateRequested))
      .slice(0, 4)) {
      next.push({
        id: `payout-${payout.id}`,
        title: `${payout.status} payout · ${payout.accountName}`,
        detail: `${payout.amount.toLocaleString("en-US", {
          style: "currency",
          currency: payout.currency,
        })}`,
        category: "Payouts",
        tone:
          payout.status === "Paid"
            ? "positive"
            : payout.status === "Rejected"
              ? "negative"
              : "warning",
        time: payout.dateRequested,
      });
    }

    for (const decision of Object.values(decisions).slice(0, 3)) {
      const item = decision as {
        id: string;
        title: string;
        status: string;
        decidedAt: string;
      };
      next.push({
        id: `decision-${item.id}`,
        title: item.title,
        detail:
          item.status === "accepted"
            ? "Recommendation accepted"
            : "Recommendation rejected",
        category: "AI Insights",
        tone: item.status === "accepted" ? "info" : "warning",
        time: item.decidedAt,
      });
    }

    const warningAccounts = accounts
      .filter(
        (account) =>
          account.initial > 0 &&
          account.balance <= account.initial * 0.9 &&
          account.status !== "Closed",
      )
      .slice(0, 2);

    for (const account of warningAccounts) {
      next.push({
        id: `account-${account.id}`,
        title: `Drawdown warning: ${account.name}`,
        detail: `Balance is at or below 90% of starting capital.`,
        category: "Accounts",
        tone: "warning",
        time: new Date().toISOString(),
      });
    }

    const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
    if (
      !trades.some(
        (trade) =>
          trade.status === "Closed" && trade.date >= weekAgo,
      )
    ) {
      next.push({
        id: "weekly-review",
        title: "Weekly trading review is due",
        detail: "Review your closed trades, plan compliance and journal notes.",
        category: "Reminders",
        tone: "info",
        time: weekAgo,
      });
    }

    return next.sort((a, b) => b.time.localeCompare(a.time)).slice(0, 12);
  }, [trades, payouts, decisions]);

  const unreadCount = notifications.filter(
    (item) => !readIds.includes(item.id),
  ).length;

  const results = useMemo<SearchItem[]>(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return [];

    const tradeResults = trades
      .filter(
        (trade) =>
          trade.instrument.toLowerCase().includes(needle) ||
          trade.accountName.toLowerCase().includes(needle) ||
          trade.direction.toLowerCase().includes(needle),
      )
      .slice(0, 4)
      .map<SearchItem>((trade) => ({
        id: `trade-${trade.id}`,
        label: trade.instrument,
        detail: `${trade.accountName} · ${trade.direction} · ${trade.status}`,
        href: "/trades",
        kind: "Trade",
      }));

    const accountResults = accounts
      .filter(
        (account) =>
          account.name.toLowerCase().includes(needle) ||
          account.broker.toLowerCase().includes(needle) ||
          account.type.toLowerCase().includes(needle),
      )
      .slice(0, 3)
      .map<SearchItem>((account) => ({
        id: `account-${account.id}`,
        label: account.name,
        detail: `${account.broker} · ${account.type}`,
        href: "/accounts",
        kind: "Account",
      }));

    const decisionResults = Object.values(decisions)
      .filter((decision) => {
        const item = decision as { title?: string };
        return (item.title ?? "").toLowerCase().includes(needle);
      })
      .slice(0, 3)
      .map<SearchItem>((decision) => {
        const item = decision as { id: string; title: string };
        return {
          id: `decision-${item.id}`,
          label: item.title,
          detail: "AI decision",
          href: "/insights",
          kind: "Insight",
        };
      });

    const payoutResults = payouts
      .filter(
        (payout) =>
          payout.accountName.toLowerCase().includes(needle) ||
          payout.status.toLowerCase().includes(needle),
      )
      .slice(0, 3)
      .map<SearchItem>((payout) => ({
        id: `payout-${payout.id}`,
        label: `${payout.accountName} payout`,
        detail: `${payout.status} · ${payout.amount.toLocaleString("en-US", {
          style: "currency",
          currency: payout.currency,
        })}`,
        href: "/payouts",
        kind: "Payout",
      }));

    const journalResults = journal
      .filter(
        (entry) =>
          entry.title.toLowerCase().includes(needle) ||
          (entry.content ?? "").toLowerCase().includes(needle),
      )
      .slice(0, 3)
      .map<SearchItem>((entry) => ({
        id: `journal-${entry.id}`,
        label: entry.title,
        detail: `${entry.category} · ${entry.date}`,
        href: "/journal",
        kind: "Journal",
      }));

    const backtestResults = backtests
      .filter(
        (session) =>
          session.name.toLowerCase().includes(needle) ||
          session.strategy.toLowerCase().includes(needle) ||
          session.instrument.toLowerCase().includes(needle),
      )
      .slice(0, 2)
      .map<SearchItem>((session) => ({
        id: `backtest-${session.id}`,
        label: session.name,
        detail: `${session.strategy} · ${session.instrument}`,
        href: "/backtesting",
        kind: "Backtest",
      }));

    return [
      ...tradeResults,
      ...accountResults,
      ...payoutResults,
      ...journalResults,
      ...backtestResults,
      ...decisionResults,
    ].slice(0, 8);
  }, [
    query,
    trades,
    accounts,
    payouts,
    journal,
    backtests,
    decisions,
  ]);

  function closeAll() {
    setSearchOpen(false);
    setQuickOpen(false);
    setNotifOpen(false);
    setProfileOpen(false);
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") closeAll();
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  async function signOut() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

  const displayName = profile?.name || "Trader";
  const avatar = initials(displayName);

  return (
    <header className="fixed inset-x-0 top-0 z-50 hidden h-[72px] items-center gap-3 border-b border-[#1E2B45] bg-[#080F20]/95 px-4 backdrop-blur-xl md:flex">
      <button
        type="button"
        onClick={onToggleCollapsed}
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-[#1E2B45] text-slate-400 transition hover:bg-white/5 hover:text-white"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          {collapsed ? (
            <>
              <path d="M9 6l6 6-6 6" />
              <path d="M15 6v12" />
            </>
          ) : (
            <>
              <path d="M15 6l-6 6 6 6" />
              <path d="M9 6v12" />
            </>
          )}
        </svg>
      </button>

      <div className="min-w-0">
        <p className="text-[10px] uppercase tracking-[0.18em] text-slate-500">
          Workspace / {title}
        </p>
        <p className="truncate text-sm font-semibold text-white">{title}</p>
      </div>

      <div className="ml-2 hidden min-w-0 flex-1 items-center gap-2 lg:flex">
        <div className="relative w-full max-w-2xl">
          <div className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-500">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
          </div>
          <input
            ref={searchRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setSearchOpen(true);
            }}
            onFocus={() => setSearchOpen(true)}
            onBlur={() => {
              window.setTimeout(() => setSearchOpen(false), 120);
            }}
            placeholder="Search trades, accounts, payouts and AI insights..."
            className="h-10 w-full rounded-lg border border-[#1E2B45] bg-[#101A30] pl-9 pr-16 text-sm text-white placeholder:text-slate-500 focus:border-blue-400 focus:outline-none focus:ring-1 focus:ring-blue-400/40"
          />
          <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[10px] text-slate-500">
            ⌘K
          </kbd>

          {searchOpen && (
            <div className="absolute left-0 right-0 top-full z-40 mt-2 max-h-96 overflow-y-auto rounded-xl border border-slate-800 bg-[#0B1426] p-1 shadow-2xl shadow-black/60">
              {query.trim() ? (
                results.length > 0 ? (
                  results.map((result) => (
                    <button
                      key={result.id}
                      type="button"
                      onMouseDown={() => {
                        setSearchOpen(false);
                        setQuery("");
                        router.push(result.href);
                      }}
                      className="flex w-full items-start gap-3 rounded-lg px-3 py-2 text-left hover:bg-white/5"
                    >
                      <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-md border border-slate-700 text-[10px] font-semibold text-blue-300">
                        {result.kind === "Trade"
                          ? "T"
                          : result.kind === "Account"
                            ? "A"
                            : result.kind === "Payout"
                              ? "$"
                              : result.kind === "Journal"
                                ? "J"
                                : result.kind === "Backtest"
                                  ? "B"
                                  : "AI"}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm text-white">
                          {result.label}
                        </span>
                        <span className="block truncate text-xs text-slate-500">
                          {result.detail}
                        </span>
                      </span>
                    </button>
                  ))
                ) : (
                  <p className="px-3 py-4 text-center text-xs text-slate-500">
                    No matches for “{query}”.
                  </p>
                )
              ) : (
                <p className="px-3 py-4 text-center text-xs text-slate-500">
                  Start typing to search your journal.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="ml-auto flex items-center gap-1">
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setQuickOpen((open) => !open);
              setSearchOpen(false);
              setNotifOpen(false);
              setProfileOpen(false);
            }}
            className="flex h-9 items-center gap-2 rounded-lg bg-[#2583F5] px-3 text-sm font-medium text-white hover:bg-[#3B8BF5]"
          >
            <span className="text-lg leading-none">+</span>
            <span className="hidden sm:inline">Quick Add</span>
          </button>

          {quickOpen && (
            <div className="absolute right-0 top-full z-40 mt-2 w-56 rounded-xl border border-slate-800 bg-[#0B1426] p-1 shadow-2xl shadow-black/60">
              {[
                { label: "Add Trade", href: "/trades/new" },
                { label: "Add Account", href: "/accounts" },
                { label: "Add Payout", href: "/payouts" },
                { label: "Add Trading Model", href: "/trading-model" },
                { label: "New Backtest", href: "/backtesting" },
              ].map((item) => (
                <button
                  key={item.href}
                  type="button"
                  onClick={() => {
                    setQuickOpen(false);
                    router.push(item.href);
                  }}
                  className="block w-full rounded-lg px-3 py-2 text-left text-sm text-slate-200 hover:bg-white/5"
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <Link
          href="/help"
          aria-label="Help and support"
          className="grid h-9 w-9 place-items-center rounded-lg border border-transparent text-slate-400 hover:border-white/10 hover:bg-white/5 hover:text-white"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="10" />
            <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
            <path d="M12 17h.01" />
          </svg>
        </Link>

        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((open) => !open);
              setQuickOpen(false);
              setSearchOpen(false);
              setProfileOpen(false);
            }}
            aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
            className="relative grid h-9 w-9 place-items-center rounded-lg border border-transparent text-slate-400 hover:border-white/10 hover:bg-white/5 hover:text-white"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
              <path d="M13.7 21a2 2 0 0 1-3.4 0" />
            </svg>
            {unreadCount > 0 && (
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#2583F5] ring-2 ring-[#080F20]" />
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 top-full z-40 mt-2 w-[360px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-slate-800 bg-[#0B1426] shadow-2xl shadow-black/60">
              <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-3 py-2.5">
                <div>
                  <p className="text-sm font-semibold text-white">
                    Notifications
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {unreadCount > 0
                      ? `${unreadCount} unread`
                      : "You’re all caught up"}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      const ids = notifications.map((item) => item.id);
                      setReadIds(ids);
                      markNotificationsRead(userId, ids);
                    }}
                    className="rounded-md px-2 py-1 text-xs text-blue-300 hover:bg-white/5"
                  >
                    Mark all as read
                  </button>
                  <Link
                    href="/notifications"
                    onClick={() => setNotifOpen(false)}
                    className="rounded-md px-2 py-1 text-xs text-slate-400 hover:bg-white/5 hover:text-white"
                  >
                    View all
                  </Link>
                </div>
              </div>

              <div className="max-h-[420px] overflow-y-auto p-1">
                {notifications.length === 0 ? (
                  <p className="px-3 py-8 text-center text-xs text-slate-500">
                    No notifications yet.
                  </p>
                ) : (
                  notifications.slice(0, 8).map((item) => {
                    const color =
                      item.tone === "positive"
                        ? "bg-emerald-400"
                        : item.tone === "negative"
                          ? "bg-red-400"
                          : item.tone === "warning"
                            ? "bg-amber-400"
                            : "bg-blue-400";
                    const unread = !readIds.includes(item.id);
                    return (
                      <div
                        key={item.id}
                        className={`rounded-lg px-2 py-2 ${
                          unread ? "bg-white/5" : ""
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          <span
                            className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${color}`}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <p className="truncate text-xs font-medium text-white">
                                {item.title}
                              </p>
                              <span className="shrink-0 text-[10px] text-slate-500">
                                {timeLabel(item.time)}
                              </span>
                            </div>
                            <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-slate-400">
                              {item.detail}
                            </p>
                            <p className="mt-1 text-[10px] uppercase tracking-wider text-slate-600">
                              {item.category}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((open) => !open);
              setQuickOpen(false);
              setSearchOpen(false);
              setNotifOpen(false);
            }}
            className="flex items-center gap-2 rounded-lg p-1 hover:bg-white/5"
          >
            <span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-[#2583F5] to-[#55B4FF] text-xs font-semibold text-white">
              {avatar}
            </span>
            <span className="hidden text-left lg:block">
              <span className="block max-w-[140px] truncate text-xs font-medium text-white">
                {displayName}
              </span>
              <span className="block text-[10px] text-slate-500">Member</span>
            </span>
          </button>

          {profileOpen && (
            <div className="absolute right-0 top-full z-40 mt-2 w-72 rounded-xl border border-slate-800 bg-[#0B1426] p-2 shadow-2xl shadow-black/60">
              <div className="flex items-center gap-3 rounded-lg px-2 py-2">
                <span className="grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br from-[#2583F5] to-[#55B4FF] text-sm font-semibold text-white">
                  {avatar}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-white">
                    {displayName}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {email || profile?.email || "No email"}
                  </p>
                  <p className="mt-0.5 text-[11px] text-blue-300">
                    {profile?.tradingStyle || "Trader"}
                  </p>
                </div>
              </div>

              <div className="my-1 border-t border-slate-800" />

              {[
                { label: "My Profile", href: "/profile" },
                { label: "Preferences", href: "/settings#preferences" },
                { label: "Settings", href: "/settings" },
                { label: "Help & Support", href: "/help" },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setProfileOpen(false)}
                  className="block rounded-lg px-3 py-2 text-sm text-slate-200 hover:bg-white/5"
                >
                  {item.label}
                </Link>
              ))}

              <div className="my-1 border-t border-slate-800" />

              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  void signOut();
                }}
                className="block w-full rounded-lg px-3 py-2 text-left text-sm text-red-400 hover:bg-white/5"
              >
                Log Out
              </button>

              <div className="mx-1 mt-1 rounded-lg bg-slate-900/70 px-3 py-2 text-[11px] text-slate-500">
                Plan: <span className="text-slate-300">Member</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}