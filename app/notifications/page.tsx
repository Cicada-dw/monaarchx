"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import AppShell from "../AppShell";
import { supabase } from "../lib/supabase";
import {
  markNotificationsRead,
  readNotificationIds,
} from "../lib/notificationRead";
import { getMarket } from "../store";
import type { Trade } from "../store";
import type { Payout } from "../lib/supabaseData";
import {
  fetchDecisions,
  fetchPayouts,
  fetchTrades,
  type DecisionRecord,
} from "../lib/supabaseData";

type Notification = {
  id: string;
  title: string;
  detail: string;
  tone: "positive" | "negative" | "info" | "warning";
  category: string;
  time: string;
};

function money(amount: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
  }).format(amount);
}

function formatTime(iso: string) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function timeAgo(iso: string) {
  const date = new Date(`${iso}T00:00:00`);
  const now = new Date();
  const days = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 86400000));
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return formatTime(iso);
}

export default function NotificationsPage() {
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<Notification[]>([]);
  const [error, setError] = useState("");
  const [userId, setUserId] = useState("");
  const [readIds, setReadIds] = useState<string[]>([]);
  const [filter, setFilter] = useState("All");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const id = data.session?.user.id ?? "";
      setUserId(id);
      setReadIds(readNotificationIds(id));
    });
  }, []);

  const unreadCount = items.filter(
    (item) => !readIds.includes(item.id),
  ).length;

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const market = getMarket();
        if (!market) {
          if (active) {
            setItems([]);
            setLoading(false);
          }
          return;
        }

        const [trades, payouts, decisions] = await Promise.all([
          fetchTrades(),
          fetchPayouts(),
          fetchDecisions(market),
        ]);

        if (!active) return;

        const next: Notification[] = [];

        for (const trade of [...trades]
          .filter((row) => row.status === "Closed" && row.pnl !== null)
          .sort((a, b) => b.date.localeCompare(a.date))
          .slice(0, 8)) {
          next.push({
            id: `trade-${trade.id}`,
            title: `Trade closed: ${trade.instrument}`,
            detail: `${trade.accountName} · ${trade.direction} · ${money(
              trade.pnl ?? 0,
            )}`,
            tone: (trade.pnl ?? 0) >= 0 ? "positive" : "negative",
            category: "Trading",
            time: trade.date,
          });
        }

        for (const payout of [...payouts]
          .sort((a, b) => b.dateRequested.localeCompare(a.dateRequested))
          .slice(0, 6)) {
          next.push({
            id: `payout-${payout.id}`,
            title: `${payout.status} payout · ${payout.accountName}`,
            detail: `${money(payout.amount, payout.currency)} · ${payout.payoutType ?? "Payout"}`,
            tone:
              payout.status === "Paid"
                ? "positive"
                : payout.status === "Rejected"
                  ? "negative"
                  : "warning",
            category: "Payouts",
            time: payout.dateRequested,
          });
        }

        for (const decision of Object.values(decisions).slice(0, 6)) {
          next.push({
            id: `decision-${decision.id}`,
            title: decision.title,
            detail:
              decision.status === "accepted"
                ? "Recommendation accepted"
                : "Recommendation rejected",
            tone: decision.status === "accepted" ? "info" : "warning",
            category: "AI Insights",
            time: decision.decidedAt,
          });
        }

        setItems(
          next.sort((a, b) => b.time.localeCompare(a.time)).slice(0, 30),
        );
      } catch (problem) {
        if (active) {
          setError(
            problem instanceof Error
              ? problem.message
              : "Could not load notifications.",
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

  const filteredItems = useMemo(
    () =>
      filter === "All"
        ? items
        : items.filter((item) => item.category === filter),
    [filter, items],
  );

  const categories = useMemo(
    () => ["All", ...Array.from(new Set(items.map((item) => item.category)))],
    [items],
  );

  const grouped = useMemo(() => {
    const today = filteredItems.filter(
      (item) => timeAgo(item.time) === "Today",
    );
    const earlier = filteredItems.filter(
      (item) => timeAgo(item.time) !== "Today",
    );
    return { today, earlier };
  }, [filteredItems]);

  if (loading) {
    return (
      <AppShell title="Notifications">
        <p className="mt-4 text-sm text-slate-400">Loading notifications...</p>
      </AppShell>
    );
  }

  return (
    <AppShell title="Notifications">
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <p className="max-w-2xl text-sm leading-relaxed text-slate-400">
          A running feed of recent closed trades, payout records and AI
          decisions. It updates as you record activity.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => {
                const ids = items.map((item) => item.id);
                setReadIds(ids);
                markNotificationsRead(userId, ids);
              }}
              className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-white/5"
            >
              Mark all as read
            </button>
          )}
          <Link
            href="/dashboard"
            className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-white/5"
          >
            Back to dashboard
          </Link>
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-xl border border-red-400/30 bg-red-500/10 p-4 text-sm text-red-300">
          {error}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {categories.map((category) => (
          <button
            key={category}
            type="button"
            onClick={() => setFilter(category)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
              filter === category
                ? "bg-[#2583F5] text-white"
                : "border border-slate-700 bg-white/5 text-slate-300 hover:bg-white/10"
            }`}
          >
            {category}
          </button>
        ))}
      </div>

      {filteredItems.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-10 text-center">
          <p className="text-sm font-medium text-white">No notifications yet</p>
          <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-slate-400">
            Closed trades, payout records and accepted or rejected AI decisions
            will appear here as you use the journal.
          </p>
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {grouped.today.length > 0 && (
            <section>
              <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                Today
              </h2>
              <div className="mt-3 space-y-3">
                {grouped.today.map((item) => (
                  <NotificationRow
                    key={item.id}
                    item={item}
                    unread={!readIds.includes(item.id)}
                  />
                ))}
              </div>
            </section>
          )}

          {grouped.earlier.length > 0 && (
            <section>
              <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                Earlier
              </h2>
              <div className="mt-3 space-y-3">
                {grouped.earlier.map((item) => (
                  <NotificationRow
                    key={item.id}
                    item={item}
                    unread={!readIds.includes(item.id)}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </AppShell>
  );
}

function NotificationRow({
  item,
  unread,
}: {
  item: Notification;
  unread: boolean;
}) {
  const color =
    item.tone === "positive"
      ? "text-emerald-300"
      : item.tone === "negative"
        ? "text-red-300"
        : item.tone === "warning"
          ? "text-amber-300"
          : "text-blue-300";

  return (
    <div className="flex items-start gap-3 rounded-2xl border border-slate-800 bg-slate-900/50 p-4">
      <div className={`mt-1 h-2 w-2 shrink-0 rounded-full ${color}`} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium text-white">{item.title}</p>
          {unread && (
            <span className="rounded bg-blue-500/15 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-blue-300">
              New
            </span>
          )}
          <p className="text-[11px] text-slate-500">{timeAgo(item.time)}</p>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-slate-400">
          {item.detail}
        </p>
      </div>
    </div>
  );
}