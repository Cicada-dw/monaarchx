"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import AppShell from "../../AppShell";
import {
  fetchAccounts,
  fetchJournal,
  fetchTrades,
} from "../../lib/supabaseData";
import type { Account, JournalEntry, Trade } from "../../store";
import {
  analyzeAccount,
  analyzeAll,
  getFollowUp,
  type CoachRecommendation,
} from "./analysis";
import {
  AccountView,
  AllView,
  Badge,
  EmptyState,
  LoadingState,
  type DisplayRecommendation,
  type ProgressRowData,
} from "./ui";

const STORAGE_KEY = "monaarchx_ai_coach_v1";

function CheckIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`h-4 w-4 shrink-0 ${className}`}
    >
      <path d="m5 13 4 4L19 7" />
    </svg>
  );
}

function ScopeSelect({
  accounts,
  value,
  onChange,
}: {
  accounts: Account[];
  value: string | null;
  onChange: (value: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function closeOnPointerDown(event: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("pointerdown", closeOnPointerDown);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnPointerDown);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  const selected = value
    ? accounts.find((account) => account.id === value)
    : undefined;
  const selectedLabel = selected
    ? `${selected.name} — ${selected.market ?? "Unspecified"}`
    : `All Accounts (${accounts.length})`;

  return (
    <div ref={rootRef} className="relative min-w-0">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="mt-1 flex w-full min-w-[240px] items-center justify-between gap-3 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-left text-sm text-white transition-colors hover:border-slate-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 sm:w-80"
      >
        <span className="truncate">{selectedLabel}</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div className="absolute left-0 z-30 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-800 bg-slate-900 p-1 shadow-2xl">
          <div
            role="listbox"
            aria-label="Scope"
            className="max-h-[60vh] scrollbar-subtle overflow-y-auto p-1"
          >
            <button
              type="button"
              role="option"
              aria-selected={!value}
              onClick={() => {
                onChange(null);
                setOpen(false);
              }}
              className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                !value
                  ? "bg-blue-500/15 text-blue-200"
                  : "text-slate-300 hover:bg-slate-800/70"
              }`}
            >
              <span>All Accounts</span>
              <span className="flex items-center gap-2">
                <span className="text-xs text-slate-500">
                  ({accounts.length})
                </span>
                {!value && <CheckIcon className="text-blue-400" />}
              </span>
            </button>

            {accounts.map((account) => {
              const isSelected = account.id === value;
              return (
                <button
                  key={account.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(account.id);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                    isSelected
                      ? "bg-blue-500/15 text-blue-200"
                      : "text-slate-300 hover:bg-slate-800/70"
                  }`}
                >
                  <span className="truncate">
                    {account.name} — {account.market ?? "Unspecified"}
                  </span>
                  {isSelected && (
                    <CheckIcon className="text-blue-400" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default function AICoachPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [journal, setJournal] = useState<JournalEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [scopeReady, setScopeReady] = useState(false);
  const [store, setStore] = useState<Record<string, CoachRecommendation>>({});
  const [storeLoaded, setStoreLoaded] = useState(false);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [accs, trds, jr] = await Promise.all([
          fetchAccounts(),
          fetchTrades(),
          fetchJournal(),
        ]);
        if (!active) return;
        setAccounts(accs);
        setTrades(trds);
        setJournal(jr);
      } catch (loadError) {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Could not load coach data.",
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
  }, [reloadKey]);

  useEffect(() => {
    if (loading || scopeReady) return;
    if (accounts.length > 0) setAccountId(accounts[0].id);
    setScopeReady(true);
  }, [loading, accounts, scopeReady]);

  useEffect(() => {
    if (loading || !scopeReady) return;
    if (accountId && !accounts.some((account) => account.id === accountId)) {
      setAccountId(accounts[0]?.id ?? null);
    }
  }, [loading, scopeReady, accountId, accounts]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, CoachRecommendation>;
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          setStore(parsed);
        }
      }
    } catch {
      // Ignore corrupt storage and start with an empty baseline.
    } finally {
      setStoreLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (!storeLoaded) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      // Storage may be full or disabled; tracking still works in memory.
    }
  }, [store, storeLoaded]);

  const accountAnalyses = useMemo(
    () => accounts.map((account) => analyzeAccount(account, trades, journal)),
    [accounts, trades, journal],
  );

  const allAnalysis = useMemo(
    () =>
      accountId === null
        ? analyzeAll(accounts, accountAnalyses, trades, journal)
        : null,
    [accountId, accounts, accountAnalyses, trades, journal],
  );

  const selectedAnalysis = accountId
    ? accountAnalyses.find((analysis) => analysis.account.id === accountId) ?? null
    : null;

  const current = selectedAnalysis ?? allAnalysis;

  const displayRecs = useMemo<DisplayRecommendation[]>(() => {
    if (!current) return [];
    return current.recommendations.map((rec) => {
      const saved = store[rec.id];
      return {
        ...rec,
        status: saved?.status ?? "suggested",
        createdAt: saved?.createdAt ?? rec.createdAt,
        resolvedAt: saved?.resolvedAt,
        baseline: saved?.baseline ?? rec.baseline,
      };
    });
  }, [current, store]);

  const progressRecs = useMemo(() => {
    if (selectedAnalysis) {
      return Object.values(store).filter(
        (rec) =>
          rec.scope === "account" &&
          rec.accountId === selectedAnalysis.account.id &&
          rec.status !== "dismissed",
      );
    }
    return Object.values(store).filter(
      (rec) => rec.scope === "all" && rec.status !== "dismissed",
    );
  }, [store, selectedAnalysis]);

  const tradesByAccount = useMemo(() => {
    const map = new Map<string, Trade[]>();
    for (const trade of trades) {
      const rows = map.get(trade.accountId) ?? [];
      rows.push(trade);
      map.set(trade.accountId, rows);
    }
    return map;
  }, [trades]);

  const progressRows = useMemo<ProgressRowData[]>(
    () =>
      progressRecs.map((rec) => {
        const source =
          rec.scope === "account" && rec.accountId
            ? tradesByAccount.get(rec.accountId) ?? []
            : trades;
        return { rec, follow: getFollowUp(rec, source) };
      }),
    [progressRecs, tradesByAccount, trades],
  );

  const handleStatus = (
    rec: DisplayRecommendation,
    status: CoachRecommendation["status"],
  ) => {
    setStore((prev) => {
      const existing = prev[rec.id];
      const today = new Date().toISOString().slice(0, 10);
      return {
        ...prev,
        [rec.id]: {
          ...rec,
          status,
          createdAt: existing?.createdAt ?? rec.createdAt,
          resolvedAt:
            status === "applied"
              ? today
              : status === "tracked"
                ? undefined
                : existing?.resolvedAt,
          baseline: existing?.baseline ?? rec.baseline,
        },
      };
    });
  };

  const handleTrack = (rec: DisplayRecommendation) =>
    handleStatus(rec, "tracked");
  const handleDismiss = (rec: DisplayRecommendation) =>
    handleStatus(rec, "dismissed");
  const handleApplied = (rec: DisplayRecommendation) =>
    handleStatus(rec, "applied");

  const clearTracking = () => {
    const scopeLabel = selectedAnalysis
      ? `for ${selectedAnalysis.account.name}`
      : "for All Accounts";
    if (
      window.confirm(
        `Clear tracked recommendations ${scopeLabel}? This cannot be undone.`,
      )
    ) {
      setStore((prev) => {
        const next = { ...prev };
        for (const [id, rec] of Object.entries(prev)) {
          const inScope = selectedAnalysis
            ? rec.scope === "account" &&
              rec.accountId === selectedAnalysis.account.id
            : rec.scope === "all";
          if (inScope) delete next[id];
        }
        return next;
      });
    }
  };

  return (
    <AppShell title="AI Trading Coach">
      <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-3xl text-sm text-slate-400">
          Account-specific analysis with an all-accounts view. Rule-based checks
          on closed trades and journal entries; no live AI model is connected yet.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="blue">Rule-based v1</Badge>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            disabled={loading}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/60 px-2.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-3.5 w-3.5"
            >
              <path d="M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6" />
            </svg>
            Refresh
          </button>
          <Link
            href="/analytics"
            className="text-xs text-slate-400 hover:text-white"
          >
            ← Analytics
          </Link>
        </div>
      </div>

      {error ? (
        <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 p-4">
          <p className="text-sm font-medium text-red-200">
            Could not load coach data
          </p>
          <p className="mt-1 text-xs text-red-200/70">{error}</p>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className="mt-3 rounded-lg border border-red-400/40 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-100 hover:bg-red-500/20"
          >
            Retry
          </button>
        </div>
      ) : loading ? (
        <LoadingState />
      ) : accounts.length === 0 ? (
        <div className="mt-4">
          <EmptyState
            title="No accounts yet"
            body="Add an account or import trades, then return to the AI Trading Coach. Coach analysis runs on closed trades and journal entries."
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <Link
              href="/dashboard"
              className="rounded-lg border border-blue-500/40 bg-blue-500/10 px-3 py-1.5 text-xs font-medium text-blue-200 hover:bg-blue-500/20"
            >
              Open dashboard
            </Link>
            <Link
              href="/trades"
              className="rounded-lg border border-slate-700 bg-slate-800/60 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Open trades
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="mt-4 flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider text-slate-500">
                Scope
              </p>
              <ScopeSelect
                accounts={accounts}
                value={accountId}
                onChange={setAccountId}
              />
            </div>
            <p className="text-xs text-slate-500">
              {selectedAnalysis
                ? `Account-specific: ${selectedAnalysis.account.name}`
                : "General insights across every account"}
          </p>
        </div>

        {selectedAnalysis ? (
            <AccountView
              analysis={selectedAnalysis}
              displayRecs={displayRecs}
              progressRows={progressRows}
              onTrack={handleTrack}
              onDismiss={handleDismiss}
              onApplied={handleApplied}
              onClearTracking={clearTracking}
            />
          ) : allAnalysis ? (
            <AllView
              analysis={allAnalysis}
              displayRecs={displayRecs}
              progressRows={progressRows}
              onTrack={handleTrack}
              onDismiss={handleDismiss}
              onApplied={handleApplied}
              onClearTracking={clearTracking}
            />
          ) : (
          <div className="mt-4">
            <EmptyState
              title="No account selected"
              body="Choose an account or All Accounts to run the coach."
            />
          </div>
        )}
      </>
      )}
    </AppShell>
  );
}