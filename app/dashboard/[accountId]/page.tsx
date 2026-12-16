"use client";

import { type ReactNode, Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import AppShell from "../../AppShell";
import {
  getMarket,
  tradesForMarket,
  type Account,
  type JournalEntry,
  type Market,
  type Trade,
} from "../../store";
import { equityCurve } from "../../stats";
import EquityChart from "../EquityChart";
import InsightsPanel from "../InsightsPanel";
import AccountCalendar from "../AccountCalendar";
import AccountFilter from "../AccountFilter";
import AccountStats from "../AccountStats";
import AccountSummary from "../AccountSummary";
import {
  fetchAccounts,
  fetchTrades,
  fetchJournal,
  seedTestTrades,
  startPhase2Account,
  syncAccountStatuses,
  updateAccountLimits,
  updateAccountDailyCommission,
  applyDailyCommission,
  type Phase2Input,
} from "../../lib/supabaseData";
import AccountCommissionDialog from "../AccountCommissionDialog";
import AccountLimitsDialog from "../AccountLimitsDialog";
import StartPhase2Dialog from "../StartPhase2Dialog";
import WithdrawDialog from "../WithdrawDialog";
import { canTrackPayout } from "../../payouts/accountType";

function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="mt-8">
      <div className="mb-4 flex items-center gap-4">
        <h2 className="text-lg font-semibold whitespace-nowrap text-white">
          {title}
        </h2>
        <div className="h-px flex-1 bg-white/10" />
      </div>
      {children}
    </section>
  );
}

function localDateISO() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate(),
  ).padStart(2, "0")}`;
}

function AccountDashboardInner() {
  const params = useParams();
  const accountId = Array.isArray(params.accountId)
    ? params.accountId[0]
    : params.accountId;

  const [market, setMarket] = useState<Market | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [journal, setJournal] = useState<JournalEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [limitsOpen, setLimitsOpen] = useState(false);
  const [commissionOpen, setCommissionOpen] = useState(false);
  const [phase2Open, setPhase2Open] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        setMarket(getMarket());
        setJournal(await fetchJournal());
        const [accs, trds] = await Promise.all([
          fetchAccounts(),
          fetchTrades(),
        ]);
        setAccounts(accs);
        setTrades(trds);

        const id = typeof accountId === "string" ? accountId : String(accountId);
        const current = accs.find((a) => a.id === id);
        if (
          current &&
          (current.dailyCommission ?? 0) > 0 &&
          current.lastCommissionDate !== localDateISO()
        ) {
          const updated = await applyDailyCommission(id).catch(
            () => null,
          );
          if (updated) {
            setAccounts((prev) =>
              prev.map((a) => (a.id === updated.id ? updated : a)),
            );
          }
        }

        void syncAccountStatuses()
          .then((updated) => setAccounts(updated))
          .catch(() => {});
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const account = accounts.find((a) => a.id === accountId);

  const selectedTrades = useMemo(
    () =>
      tradesForMarket(trades, market).filter((t) => t.accountId === accountId),
    [trades, accountId, market],
  );

  const selectedJournal = useMemo(() => {
    const ids = new Set(selectedTrades.map((t) => t.id));
    return journal.filter((e) => e.tradeId && ids.has(e.tradeId));
  }, [journal, selectedTrades]);

  async function addTestTrades() {
    if (!account) return;
    if (
      !window.confirm(
        "Replace the test trades with 8 trades (1 per day, different pairs, 1:4 RR, 0.5% risk)?",
      )
    ) {
      return;
    }
    setSeeding(true);
    try {
      await seedTestTrades(account);
      setTrades(await fetchTrades());
      setAccounts(await fetchAccounts());
    } catch (error) {
      window.alert(
        `Could not add test trades: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    } finally {
      setSeeding(false);
    }
  }

  const router = useRouter();

  async function applyCommissionNow() {
    if (!account) return;
    try {
      const updated = await applyDailyCommission(account.id);
      if (updated) {
        setAccounts((prev) =>
          prev.map((a) => (a.id === updated.id ? updated : a)),
        );
      }
    } catch (error) {
      window.alert(
        `Could not apply commission: ${
          error instanceof Error ? error.message : "Unknown error"
        }`,
      );
    }
  }

  async function saveCommission(value: number) {
    if (!account) return;
    const updated = await updateAccountDailyCommission(account.id, value);
    setAccounts((prev) =>
      prev.map((a) => (a.id === updated.id ? updated : a)),
    );
  }

  useEffect(() => {
    if (
      !account ||
      (account.dailyCommission ?? 0) <= 0 ||
      account.status === "Closed"
    ) {
      return;
    }

    const id = window.setInterval(() => {
      if (account.lastCommissionDate === localDateISO()) return;
      applyDailyCommission(account.id)
        .then((updated) => {
          if (updated) {
            setAccounts((prev) =>
              prev.map((a) => (a.id === updated.id ? updated : a)),
            );
          }
        })
        .catch(() => {});
    }, 60_000);

    return () => window.clearInterval(id);
  }, [account?.id, account?.dailyCommission, account?.lastCommissionDate]);

  async function startPhase2(input: Phase2Input) {
    if (!account) return;
    const created = await startPhase2Account(account, input);
    setAccounts(await fetchAccounts());
    setTrades(await fetchTrades());
    setPhase2Open(false);
    router.push(`/dashboard/${created.id}`);
  }

  if (loading) {
    return (
      <AppShell title="Dashboard">
        <p className="mt-4 text-slate-400">Loading account dashboard...</p>
      </AppShell>
    );
  }

  if (!account) {
    return (
      <AppShell title="Dashboard">
        <p className="mt-4 text-slate-400">
          This account doesn't exist or was deleted.
        </p>
        <Link
          href="/dashboard"
          className="mt-4 inline-block rounded-lg bg-blue-400 px-4 py-2 text-sm font-medium text-black"
        >
          ← Back to Accounts
        </Link>
      </AppShell>
    );
  }

  const money = (n: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: account.currency || "USD",
      minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(n);

  const money2 = (n: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: account.currency || "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(n);

  const startingBalance = account.initial;
  const today = localDateISO();
  const isPropFirm = /challenge|funded/i.test(account.type);
  const phase = isPropFirm ? account.propFirm : null;
  const phasePassed =
    isPropFirm && phase != null && phase.current >= phase.target;
  const dailyLossLimit =
    phase?.dailyDrawdown != null
      ? account.balance - (account.balance * phase.dailyDrawdown) / 100
      : null;
  const curve = equityCurve(selectedTrades, startingBalance);
  const recentTrades = [...selectedTrades]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);

  const isPhase2 = /phase\s*2/i.test(phase?.phase ?? "");
  const nextPhaseLabel = isPhase2 ? "Funded" : "Phase 2";

  return (
    <AppShell title={account.name}>
      <Link
        href="/dashboard"
        className="mt-2 inline-block text-sm text-slate-400 hover:text-white"
      >
        ← All Accounts
      </Link>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <AccountFilter
          accounts={accounts}
          value={account.id}
          onChange={(id) => router.push(`/dashboard/${id}`)}
        />
        {isPropFirm && (
          <button
            type="button"
            onClick={() => setLimitsOpen(true)}
            className="min-h-11 rounded-lg border border-white/10 bg-white/5 px-3 text-xs text-white/50 transition-colors hover:bg-white/10 hover:text-white"
          >
            Edit limits
          </button>
        )}
        {canTrackPayout(account) && (
          <button
            type="button"
            onClick={() => setWithdrawOpen(true)}
            className="min-h-11 rounded-lg border border-white/10 bg-white/5 px-3 text-xs text-white/50 transition-colors hover:bg-white/10 hover:text-white"
          >
            Withdraw
          </button>
        )}
        {isPropFirm && (
          <button
            type="button"
            onClick={addTestTrades}
            disabled={seeding}
            className="min-h-11 rounded-lg border border-white/10 bg-white/5 px-3 text-xs text-white/50 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-50"
          >
            {seeding ? "Setting..." : "Set test trades"}
          </button>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4">
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-[0.16em] text-slate-500">
            Daily commission
          </p>
          <p className="mt-1 text-lg font-semibold tabular-nums">
            {money2(account.dailyCommission ?? 0)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Last deducted:{" "}
            {account.lastCommissionDate
              ? new Date(`${account.lastCommissionDate}T00:00:00`).toLocaleDateString(
                  "en-US",
                )
              : "Not yet"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={applyCommissionNow}
            disabled={(account.dailyCommission ?? 0) <= 0 || account.status === "Closed"}
            className="min-h-11 rounded-lg border border-white/10 bg-white/5 px-3 text-xs text-white/70 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-40"
          >
            {account.lastCommissionDate === today
              ? "Applied today"
              : "Deduct today"}
          </button>
          <button
            type="button"
            onClick={() => setCommissionOpen(true)}
            className="min-h-11 rounded-lg border border-white/10 bg-white/5 px-3 text-xs text-white/70 transition-colors hover:bg-white/10 hover:text-white"
          >
            Edit
          </button>
        </div>
      </div>

      {phasePassed && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-3">
          <div>
            <p className="text-sm font-medium text-emerald-300">
              {account.status === "Closed"
                ? `${phase?.phase} passed — account closed`
                : `${phase?.phase} passed — start ${nextPhaseLabel}`}
            </p>
            <p className="text-xs text-slate-400">
              Start {nextPhaseLabel} to continue. The previous phase trades stay
              on this account.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPhase2Open(true)}
            className="min-h-11 rounded-lg bg-blue-400 px-4 text-sm font-medium text-black hover:bg-blue-300"
          >
            Start {nextPhaseLabel}
          </button>
        </div>
      )}

      <Section title="Overview">
        <AccountSummary
          account={account}
          trades={selectedTrades}
          journal={journal}
          currency={account.currency}
          onEditLimits={() => setLimitsOpen(true)}
        />

        {limitsOpen && (
          <AccountLimitsDialog
            account={account}
            onClose={() => setLimitsOpen(false)}
            onSave={async (limits) => {
              const updated = await updateAccountLimits(account.id, limits);
              setAccounts((prev) =>
                prev.map((a) => (a.id === updated.id ? updated : a)),
              );
              setLimitsOpen(false);
            }}
          />
        )}

        {commissionOpen && (
          <AccountCommissionDialog
            account={account}
            onClose={() => setCommissionOpen(false)}
            onSave={saveCommission}
          />
        )}

        {phase2Open && account && (
          <StartPhase2Dialog
            account={account}
            onClose={() => setPhase2Open(false)}
            onSave={startPhase2}
            defaultPhase={nextPhaseLabel}
            nextLabel={nextPhaseLabel}
          />
        )}

        {withdrawOpen && (
          <WithdrawDialog
            account={account}
            onClose={() => setWithdrawOpen(false)}
            onSaved={async () => {
              setAccounts(await fetchAccounts());
            }}
          />
        )}
      </Section>

      <Section title="Statistics">
        <AccountStats
          trades={selectedTrades}
          currency={account.currency}
          showTitle={false}
        />
      </Section>

      <Section title="AI Insights">
        <InsightsPanel trades={selectedTrades} journal={selectedJournal} />
      </Section>

      <Section title="Calendar">
        <AccountCalendar
          trades={selectedTrades}
          currency={account.currency}
          showHeader={false}
        />
      </Section>

      <Section title="Performance Chart">
        <EquityChart
          data={curve}
          currentBalance={account.balance}
          dailyLossLimit={dailyLossLimit}
          currency={account.currency}
        />
      </Section>

      <Section title="Recent Trades">
        <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
          {recentTrades.length === 0 ? (
            <p className="text-sm text-slate-500">
              No trades for this account in the selected market yet.
            </p>
          ) : (
            <div className="space-y-2">
              {recentTrades.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-lg bg-slate-950 px-3 py-2 text-sm"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded px-2 py-0.5 text-xs font-medium ${t.direction === "BUY" ? "bg-emerald-400/10 text-emerald-400" : "bg-red-400/10 text-red-400"}`}
                    >
                      {t.direction}
                    </span>
                    <span className="font-medium">{t.instrument}</span>
                    <span className="text-slate-500">{t.date}</span>
                  </div>
                  <span
                    className={`font-medium ${t.pnl === null ? "text-slate-500" : t.pnl >= 0 ? "text-emerald-400" : "text-red-400"}`}
                  >
                    {t.pnl === null
                      ? "Open"
                      : `${t.pnl >= 0 ? "+" : ""}${money(t.pnl)}`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </Section>
    </AppShell>
  );
}

export default function AccountDashboardPage() {
  return (
    <Suspense
      fallback={
        <AppShell title="Dashboard">
          <p className="mt-4 text-slate-400">Loading account dashboard...</p>
        </AppShell>
      }
    >
      <AccountDashboardInner />
    </Suspense>
  );
}
