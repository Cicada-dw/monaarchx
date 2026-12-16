"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import gsap from "gsap";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AppShell from "../AppShell";
import FilterSelect from "../components/FilterSelect";
import {
  accountsForMarket,
  getJournal,
  getMarket,
  tradesForMarket,
  type Account,
  type JournalEntry,
  type Market,
  type Trade,
} from "../store";
import { calculateStats } from "../stats";
import { generateInsights } from "../insights";
import {
  loadLatestAIAnalysis,
  type LatestAIAnalysis,
} from "../lib/ai/storage";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import AccountsOverview from "./AccountsOverview";
import WithdrawDialog from "./WithdrawDialog";
import AddAccountForm, { type NewAccount } from "../accounts/AddAccountForm";
import {
  createAccount,
  fetchAccounts,
  fetchDecisions,
  fetchProfile,
  fetchTrades,
  removeAccount,
  syncAccountStatuses,
  type DecisionRecord,
} from "../lib/supabaseData";

function money(amount: number, currency: string) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

const chartTooltipStyle = {
  background: "#0b1220",
  border: "1px solid rgba(255,255,255,0.12)",
  borderRadius: 10,
  fontSize: 12,
  color: "#e2e8f0",
  boxShadow: "0 20px 50px -30px rgba(2,8,23,0.95)",
};

const chartTooltipLabel = {
  color: "#e2e8f0",
  fontWeight: 600,
};

const chartTooltipItem = {
  color: "#cbd5e1",
};

function dayKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function shortDay(dateKey: string) {
  return new Date(`${dateKey}T12:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function formatAIStamp(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Date unknown";

  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function Sparkline({
  values,
  positive,
  className = "h-8 w-full",
}: {
  values: number[];
  positive: boolean;
  className?: string;
}) {
  const id = `spark-${Math.random().toString(36).slice(2, 10)}`;
  if (values.length < 2) {
    return <div className={`${className} opacity-0`} aria-hidden="true" />;
  }

  const width = 140;
  const height = 34;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const points = values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * width;
      const y = height - 4 - ((value - min) / range) * (height - 8);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  const color = positive ? "#34d399" : "#fb7185";
  const line = `M ${points.replace(/ /g, " L ")}`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.3" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d={`${line} L ${width},${height} L 0,${height} Z`}
        fill={`url(#${id})`}
      />
      <path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Delta({ value, up }: { value: string; up: boolean | null }) {
  const tone =
    up === null
      ? "text-slate-500"
      : up
        ? "text-emerald-400"
        : "text-red-400";
  const arrow = up === null ? "→" : up ? "▲" : "▼";

  return (
    <span className={`inline-flex items-center gap-1 text-[11px] tabular-nums ${tone}`}>
      <span aria-hidden="true">{arrow}</span>
      {value}
    </span>
  );
}

function Panel({
  title,
  meta,
  actions,
  children,
  className = "",
}: {
  title: string;
  meta?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-2xl border border-white/10 bg-gradient-to-b from-[#0c1424] to-[#080d18] p-4 sm:p-5 ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-white">{title}</h2>
          {meta && <p className="mt-1 text-[11px] text-slate-500">{meta}</p>}
        </div>
        {actions}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function KPI({
  label,
  value,
  hint,
  delta,
  deltaUp,
  spark,
  sparkPositive,
  color = "text-white",
}: {
  label: string;
  value: string;
  hint?: string;
  delta?: string;
  deltaUp?: boolean | null;
  spark?: number[];
  sparkPositive?: boolean;
  color?: string;
}) {
  return (
    <div className="group relative overflow-hidden rounded-xl border border-white/10 bg-[#0b1220] p-3 transition-colors hover:border-[#55B4FF]/35 sm:p-4">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#55B4FF]/50 to-transparent" />
      <p className="text-[10px] uppercase tracking-[0.16em] text-slate-500">
        {label}
      </p>
      <p className={`mt-1.5 text-xl font-semibold tabular-nums sm:text-2xl ${color}`}>
        {value}
      </p>
      <div className="mt-2 flex items-end justify-between gap-2">
        <div className="min-w-0">
          {delta && <Delta value={delta} up={deltaUp ?? null} />}
          {hint && (
            <p className="mt-1 truncate text-[10px] text-slate-500">{hint}</p>
          )}
        </div>
        {spark && <Sparkline values={spark} positive={sparkPositive ?? true} />}
      </div>
    </div>
  );
}

const SEVERITY_STYLES = {
  good: "border-emerald-400/20 bg-emerald-400/5",
  warning: "border-amber-400/20 bg-amber-400/5",
  bad: "border-red-400/20 bg-red-400/5",
} as const;

function LatestAIInsightCard({
  latest,
  accountName,
}: {
  latest: LatestAIAnalysis | null;
  accountName: string | null;
}) {
  const top = latest?.analysis.insights[0] ?? null;
  const severity = top?.severity ?? "warning";
  const severityLabel =
    severity === "good" ? "Positive" : severity === "bad" ? "Risk" : "Watch";
  const severityClasses =
    severity === "good"
      ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
      : severity === "bad"
        ? "border-red-400/30 bg-red-400/10 text-red-300"
        : "border-amber-400/30 bg-amber-400/10 text-amber-300";

  if (!latest) {
    return (
      <div
        className="mt-3 rounded-xl border border-dashed border-white/10 bg-[#0b1220] p-4"
        data-rise
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-[0.18em] text-[#55B4FF]">
              Latest AI insight
            </p>
            <h3 className="mt-1 text-sm font-semibold text-white">
              No AI insight yet
            </h3>
            <p className="mt-1 max-w-2xl text-xs text-slate-400">
              Run the AI Trading Coach to get a provider-written read on your
              closed trades and journal. The latest insight will appear here.
            </p>
          </div>
          <Link
            href="/analytics/ai-coach"
            className="shrink-0 rounded-lg border border-blue-400/30 px-3 py-1.5 text-xs font-medium text-blue-400 transition-colors hover:bg-blue-400/10"
          >
            Open AI Trading Coach →
          </Link>
        </div>
      </div>
    );
  }

  const scopeLabel =
    latest.scope === "all" ? "All accounts" : accountName ?? "Account";
  const marketLabel = latest.market ?? "All markets";

  return (
    <div
      className="mt-3 rounded-xl border border-white/10 bg-[#0b1220] p-4"
      data-rise
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[10px] uppercase tracking-[0.18em] text-[#55B4FF]">
              Latest AI insight
            </p>
            <span
              className={`rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide ${severityClasses}`}
            >
              {severityLabel}
            </span>
          </div>
          <h3 className="mt-1 break-words text-sm font-semibold text-white">
            {top?.title ?? latest.analysis.summary}
          </h3>
          <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-slate-400">
            {top?.detail ?? latest.analysis.summary}
          </p>
          <p className="mt-2 text-[11px] text-slate-500">
            {scopeLabel} · {marketLabel} · {formatAIStamp(latest.savedAt)}
            {latest.analysis.insights.length > 1
              ? ` · +${latest.analysis.insights.length - 1} more`
              : ""}
          </p>
        </div>
        <Link
          href="/analytics/ai-coach"
          className="shrink-0 rounded-lg border border-blue-400/30 px-3 py-1.5 text-xs font-medium text-blue-400 transition-colors hover:bg-blue-400/10"
        >
          Open analysis →
        </Link>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const [market, setMarket] = useState<Market | null | undefined>(undefined);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [journal, setJournal] = useState<JournalEntry[]>([]);
  const [decisions, setDecisions] = useState<DecisionRecord[]>([]);
  const [accountFilter, setAccountFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [withdrawAccount, setWithdrawAccount] = useState<Account | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [range, setRange] = useState<"30D" | "90D" | "All">("30D");
  const [chartMode, setChartMode] = useState<"bars" | "curve">("bars");
  const [month, setMonth] = useState(() => new Date(2026, 11, 1));
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [profileName, setProfileName] = useState("");
  const [latestAI, setLatestAI] = useState<LatestAIAnalysis | null>(null);

  useEffect(() => {
    const readLatest = () => setLatestAI(loadLatestAIAnalysis());
    readLatest();
    window.addEventListener("storage", readLatest);
    return () => window.removeEventListener("storage", readLatest);
  }, []);

  useEffect(() => {
    setMonth(new Date());
  }, []);

  useEffect(() => {
    async function load() {
      try {
        const currentMarket = getMarket();
        setMarket(currentMarket);
        setJournal(getJournal());
        const [accs, trds, profile] = await Promise.all([
          fetchAccounts(),
          fetchTrades(),
          fetchProfile(),
        ]);
        setAccounts(accs);
        setTrades(trds);
        setProfileName(profile.name || "");
        if (currentMarket) {
          try {
            setDecisions(Object.values(await fetchDecisions(currentMarket)));
          } catch {
            // Recommendation tracking is optional; the dashboard still works.
          }
        }
        void syncAccountStatuses()
          .then((updated) => setAccounts(updated))
          .catch(() => {});
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not load data");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  useLayoutEffect(() => {
    if (loading || error || !market) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const main = document.querySelector("main");
    if (!main) return;

    const context = gsap.context(() => {
      gsap.fromTo(
        main.querySelectorAll("[data-rise]"),
        { opacity: 0, y: 18 },
        {
          opacity: 1,
          y: 0,
          duration: 0.6,
          stagger: 0.08,
          ease: "power3.out",
        },
      );
    }, main);

    return () => context.revert();
  }, [loading, error, market, accounts.length, trades.length]);

  if (loading) {
    return (
      <AppShell title="Dashboard">
        <p className="mt-4 text-slate-400">Loading your accounts...</p>
      </AppShell>
    );
  }

  if (error) {
    return (
      <AppShell title="Dashboard">
        <p className="mt-4 text-red-400">{error}</p>
        <button
          onClick={() => window.location.reload()}
          className="mt-4 rounded-lg bg-blue-400 px-4 py-2 text-sm text-black"
        >
          Retry
        </button>
      </AppShell>
    );
  }

  if (!market) {
    return (
      <AppShell title="Dashboard">
        <Link
          href="/select-market"
          className="mt-4 inline-block text-blue-400 underline"
        >
          Choose a market to set up your accounts
        </Link>
      </AppShell>
    );
  }

  const marketTrades = tradesForMarket(trades, market);
  const marketAccounts = accountsForMarket(accounts, market);
  const visibleTrades =
    accountFilter === "all"
      ? marketTrades
      : marketTrades.filter((trade) => trade.accountId === accountFilter);
  const visibleAccounts =
    accountFilter === "all"
      ? marketAccounts
      : marketAccounts.filter((account) => account.id === accountFilter);
  const allVisiblePersonal =
    visibleAccounts.length > 1 &&
    visibleAccounts.every((account) => account.type === "Personal");
  const accountCount = allVisiblePersonal ? 1 : visibleAccounts.length;

  const rangeDays = range === "All" ? 0 : range === "30D" ? 30 : 90;
  const rangeStart =
    rangeDays > 0 ? dayKey(addDays(new Date(), -(rangeDays - 1))) : "";
  const previousStart =
    rangeDays > 0 ? dayKey(addDays(new Date(), -(rangeDays * 2 - 1))) : "";
  const previousEnd = rangeDays > 0 ? dayKey(addDays(new Date(), -rangeDays)) : "";

  const rangeTrades =
    range === "All" ? visibleTrades : visibleTrades.filter((trade) => trade.date >= rangeStart);
  const previousTrades =
    rangeDays > 0
      ? visibleTrades.filter(
          (trade) =>
            trade.date >= previousStart && trade.date < previousEnd,
        )
      : [];

  const currency = "USD";
  const rangeStats = calculateStats(rangeTrades);
  const previousStats = calculateStats(previousTrades);
  const startingBalance = (
    accountFilter === "all"
      ? marketAccounts
      : marketAccounts.filter((account) => account.id === accountFilter)
  ).reduce((sum, account) => sum + account.initial, 0);
  const recent = [...rangeTrades]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 6);
  const insights = generateInsights(rangeTrades, journal).slice(0, 3);
  const latestAccount =
    latestAI?.scope === "account" && latestAI.accountId
      ? accounts.find((account) => account.id === latestAI.accountId) ?? null
      : null;

  const closed = rangeTrades.filter(
    (trade) => trade.status === "Closed" && trade.pnl !== null,
  );
  const compliant = closed.filter((trade) => trade.compliant);
  const complianceRate = closed.length
    ? (compliant.length / closed.length) * 100
    : 0;

  const accepted = decisions.filter((decision) => decision.status === "accepted");
  const measured = accepted.filter((decision) => decision.outcome != null);
  const pending = accepted.length - measured.length;

  const tradesByDay = new Map<string, number>();
  rangeTrades.forEach((trade) => {
    tradesByDay.set(trade.date, (tradesByDay.get(trade.date) ?? 0) + 1);
  });

  const previousClosed = previousTrades.filter(
    (trade) => trade.status === "Closed" && trade.pnl !== null,
  );
  const previousCompliant = previousClosed.filter((trade) => trade.compliant);
  const previousCompliance = previousClosed.length
    ? (previousCompliant.length / previousClosed.length) * 100
    : 0;

  const offPlan = closed.filter((trade) => !trade.compliant);
  const compliantWinRate = compliant.length
    ? (compliant.filter((trade) => (trade.pnl ?? 0) > 0).length / compliant.length) *
      100
    : 0;
  const offPlanWinRate = offPlan.length
    ? (offPlan.filter((trade) => (trade.pnl ?? 0) > 0).length / offPlan.length) *
      100
    : 0;
  const offPlanPnl = offPlan.reduce((sum, trade) => sum + (trade.pnl ?? 0), 0);

  const sortedRange = [...rangeTrades].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
  const revengeCount = sortedRange.reduce((count, trade, index, list) => {
    if (index === 0) return count;
    const previous = list[index - 1];
    return previous.date === trade.date && (previous.pnl ?? 0) < 0
      ? count + 1
      : count;
  }, 0);
  const highRiskCount = rangeTrades.filter((trade) => (trade.riskPct ?? 0) > 1).length;

  const tradeDelta = rangeStats.totalTrades - previousStats.totalTrades;
  const winRateDelta = rangeStats.winRate - previousStats.winRate;
  const netDelta = rangeStats.netPnl - previousStats.netPnl;
  const profitFactorDelta =
    rangeStats.profitFactor !== null && previousStats.profitFactor !== null
      ? rangeStats.profitFactor - previousStats.profitFactor
      : null;
  const avgRrDelta =
    rangeStats.avgRR !== null && previousStats.avgRR !== null
      ? rangeStats.avgRR - previousStats.avgRR
      : null;
  const complianceDelta = complianceRate - previousCompliance;

  const pnlByDay = new Map<string, number>();
  closed.forEach((trade) => {
    pnlByDay.set(
      trade.date,
      (pnlByDay.get(trade.date) ?? 0) + (trade.pnl ?? 0),
    );
  });

  const chartStart =
    range === "All" ? addDays(new Date(), -364) : addDays(new Date(), -(rangeDays - 1));
  const chartData = Array.from({ length: range === "All" ? 90 : rangeDays }, (_, index) => {
    const date = addDays(chartStart, index);
    const key = dayKey(date);
    return {
      key,
      label: shortDay(key),
      pnl: pnlByDay.get(key) ?? 0,
    };
  }).slice(range === "All" ? -90 : -rangeDays);

  let running = startingBalance;
  const curveData = chartData.map((point) => {
    running += point.pnl;
    return { ...point, equity: running };
  });

  const bestDay = chartData.reduce(
    (best, point) => (point.pnl > (best?.pnl ?? -Infinity) ? point : best),
    undefined as { key: string; label: string; pnl: number } | undefined,
  );
  const worstDay = chartData.reduce(
    (worst, point) => (point.pnl < (worst?.pnl ?? Infinity) ? point : worst),
    undefined as { key: string; label: string; pnl: number } | undefined,
  );
  let peak = startingBalance;
  let trough = startingBalance;
  curveData.forEach((point) => {
    peak = Math.max(peak, point.equity);
    trough = Math.min(trough, point.equity);
  });
  const peakDrawdown = peak - trough;

  const calendarStart = new Date(month.getFullYear(), month.getMonth(), 1);
  const calendarDays = Array.from({ length: 31 }, (_, index) => {
    const date = new Date(month.getFullYear(), month.getMonth(), index + 1);
    return date;
  }).filter((date) => date.getMonth() === month.getMonth());
  const firstWeekday = (calendarStart.getDay() + 6) % 7;
  const calendarCells = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...calendarDays,
  ];
  const selectedTrades = selectedDay
    ? rangeTrades.filter((trade) => trade.date === selectedDay)
    : [];

  const hour = new Date().getHours();
  const rawFirstName = profileName.trim().split(/\s+/)[0] || "trader";
  const firstName = rawFirstName.charAt(0).toUpperCase() + rawFirstName.slice(1);
  const greeting = `${hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening"}, ${firstName}`;
  const todayLabel = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  const refreshAccounts = async () => {
    try {
      setAccounts(await fetchAccounts());
    } catch {
      // Keep the current accounts visible if a refresh fails.
    }
  };

  const handleOpen = (id: string) => router.push(`/dashboard/${id}`);

  const addAccount = (data: NewAccount) => {
    createAccount(data, market)
      .then((newAcc) => setAccounts((prev) => [newAcc, ...prev]))
      .catch((e) => window.alert(`Could not save account: ${e.message}`));
  };

  const deleteAccount = async (id: string) => {
    const acc = accounts.find((a) => a.id === id);
    if (!acc) return;
    const linked = trades.filter((t) => t.accountId === id);
    const msg = linked.length
      ? `Delete "${acc.name}" and its ${linked.length} trade(s)? This cannot be undone.`
      : `Delete "${acc.name}"? This cannot be undone.`;
    if (!window.confirm(msg)) return;

    try {
      await removeAccount(id);
      setAccounts((prev) => prev.filter((a) => a.id !== id));
      setTrades((prev) => prev.filter((t) => t.accountId !== id));
    } catch (e) {
      window.alert(`Could not delete: ${(e as Error).message}`);
    }
  };

  return (
    <AppShell title="Dashboard">
      <div
        className="rounded-2xl border border-white/10 bg-gradient-to-b from-[#0c1424] to-[#080d18] p-4 sm:p-5"
        data-rise
      >
        <div className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-[0.22em] text-[#55B4FF]">
              {market} · {todayLabel}
            </p>
            <h2 className="mt-2 break-words bg-gradient-to-r from-white via-slate-200 to-slate-400 bg-clip-text text-3xl font-semibold tracking-tight text-transparent sm:text-4xl">
              {greeting}
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Here is your trading overview across {accountCount}{" "}
              {accountCount === 1 ? "account" : "accounts"}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <FilterSelect
              ariaLabel="Account"
              value={accountFilter}
              onChange={setAccountFilter}
              className="w-full sm:w-44"
              options={[
                { value: "all", label: "All accounts" },
                ...marketAccounts.map((account) => ({
                  value: account.id,
                  label: account.name,
                  meta: [
                    account.broker || "MT5",
                    account.number,
                    account.type,
                    account.status,
                  ]
                    .filter(Boolean)
                    .join(" · "),
                })),
              ]}
            />

            <div className="mx-segmented" role="group" aria-label="Date range">
              {(["30D", "90D", "All"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={range === option}
                  onClick={() => setRange(option)}
                >
                  {option}
                </button>
              ))}
            </div>

            <Link
              href="/trades"
              className="inline-flex min-h-11 items-center rounded-lg bg-[#2583F5] px-4 text-sm font-medium text-white transition-colors hover:bg-[#3b8dff]"
            >
              Add trade
            </Link>
            <button
              onClick={() => setShowForm(!showForm)}
              className="min-h-11 rounded-lg border border-white/10 px-4 text-sm font-medium text-slate-200 transition-colors hover:bg-white/5"
            >
              {showForm ? "Cancel" : "+ Add Account"}
            </button>
          </div>
        </div>
      </div>

      <div
        className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6"
        data-rise
      >
        <KPI
          label="Total Trades"
          value={String(rangeStats.totalTrades)}
          hint={`${rangeStats.closedTrades} closed`}
          delta={`${tradeDelta >= 0 ? "+" : "−"}${Math.abs(tradeDelta)} vs prev`}
          deltaUp={tradeDelta >= 0}
          spark={Array.from(tradesByDay.values()).slice(-30)}
          sparkPositive={rangeStats.totalTrades >= previousStats.totalTrades}
        />
        <KPI
          label="Win Rate"
          value={`${rangeStats.winRate.toFixed(1)}%`}
          hint="Closed trades only"
          delta={`${winRateDelta >= 0 ? "+" : "−"}${Math.abs(
            winRateDelta,
          ).toFixed(1)}pp`}
          deltaUp={winRateDelta >= 0}
          spark={chartData.map((point) => point.pnl)}
          sparkPositive={rangeStats.winRate >= previousStats.winRate}
        />
        <KPI
          label="Net P&L"
          value={`${rangeStats.netPnl >= 0 ? "+" : ""}${money(
            rangeStats.netPnl,
            currency,
          )}`}
          color={rangeStats.netPnl >= 0 ? "text-emerald-400" : "text-red-400"}
          hint={`${currency} · ${range.toLowerCase()} range`}
          delta={`${netDelta >= 0 ? "+" : "−"}${money(
            Math.abs(netDelta),
            currency,
          )}`}
          deltaUp={netDelta >= 0}
          spark={chartData.map((point) => point.pnl)}
          sparkPositive={rangeStats.netPnl >= previousStats.netPnl}
        />
        <KPI
          label="Profit Factor"
          value={
            rangeStats.profitFactor === null
              ? "—"
              : rangeStats.profitFactor.toFixed(2)
          }
          hint="Gross win ÷ gross loss"
          delta={
            profitFactorDelta === null
              ? "—"
              : `${profitFactorDelta >= 0 ? "+" : "−"}${Math.abs(
                  profitFactorDelta,
                ).toFixed(2)}`
          }
          deltaUp={profitFactorDelta === null ? null : profitFactorDelta >= 0}
          spark={curveData.map((point) => point.equity - startingBalance)}
          sparkPositive={rangeStats.profitFactor !== null}
        />
        <KPI
          label="Average R:R"
          value={rangeStats.avgRR === null ? "—" : rangeStats.avgRR.toFixed(2)}
          hint="Reward ÷ risk"
          delta={
            avgRrDelta === null
              ? "—"
              : `${avgRrDelta >= 0 ? "+" : "−"}${Math.abs(avgRrDelta).toFixed(2)}`
          }
          deltaUp={avgRrDelta === null ? null : avgRrDelta >= 0}
          spark={chartData.map((point) => point.pnl)}
          sparkPositive={rangeStats.avgRR !== null}
        />
        <KPI
          label="Model Compliance"
          value={`${complianceRate.toFixed(1)}%`}
          hint={`${compliant.length} of ${closed.length} closed`}
          color={
            complianceRate >= 70
              ? "text-emerald-400"
              : complianceRate >= 40
                ? "text-amber-400"
                : "text-red-400"
          }
          delta={`${complianceDelta >= 0 ? "+" : "−"}${Math.abs(
            complianceDelta,
          ).toFixed(1)}pp`}
          deltaUp={complianceDelta >= 0}
          spark={chartData.map((point) => (point.pnl >= 0 ? 1 : 0))}
          sparkPositive={complianceRate >= previousCompliance}
        />
      </div>

      <LatestAIInsightCard
        latest={latestAI}
        accountName={latestAccount?.name ?? null}
      />

        <div
                className="mt-3 grid gap-3 lg:grid-cols-12"
                data-rise
              >
                <Panel
                  title="Trading discipline"
                  meta={`${compliant.length} of ${closed.length} closed traded the model`}
                  className="lg:col-span-4"
                >
                  <div className="flex h-2 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full bg-[#55B4FF]"
                      style={{ width: `${Math.max(0, Math.min(100, complianceRate))}%` }}
                    />
                    <div
                      className="h-full bg-amber-400"
                      style={{
                        width: `${Math.max(0, Math.min(100, 100 - complianceRate))}%`,
                      }}
                    />
                  </div>
                  <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-slate-400">
                    <span className="flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-[#55B4FF]" /> Compliant
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-amber-400" /> Off plan
                    </span>
                  </div>

                  <div className="mt-4 space-y-2">
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="text-slate-400">Win rate · on plan</span>
                      <span className="font-medium tabular-nums text-white">
                        {compliant.length ? `${compliantWinRate.toFixed(0)}%` : "—"}
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full bg-emerald-400"
                        style={{
                          width: `${compliant.length ? compliantWinRate : 0}%`,
                        }}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="text-slate-400">Win rate · off plan</span>
                      <span className="font-medium tabular-nums text-white">
                        {offPlan.length ? `${offPlanWinRate.toFixed(0)}%` : "—"}
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full bg-amber-400"
                        style={{ width: `${offPlan.length ? offPlanWinRate : 0}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg bg-white/[0.03] p-2">
                      <p className="text-base font-semibold tabular-nums">
                        {offPlan.length}
                      </p>
                      <p className="text-[10px] text-slate-500">Off-plan</p>
                    </div>
                    <div className="rounded-lg bg-white/[0.03] p-2">
                      <p className="text-base font-semibold tabular-nums">
                        {revengeCount}
                      </p>
                      <p className="text-[10px] text-slate-500">After loss</p>
                    </div>
                    <div className="rounded-lg bg-white/[0.03] p-2">
                      <p className="text-base font-semibold tabular-nums">
                        {highRiskCount}
                      </p>
                      <p className="text-[10px] text-slate-500">&gt;1% risk</p>
                    </div>
                  </div>

                  <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
                    {offPlan.length
                      ? `Off-plan trades ${offPlanPnl >= 0 ? "earned" : "cost"} ${money(
                          Math.abs(offPlanPnl),
                          currency,
                        )} in this range.`
                      : "No off-plan closed trades in this range."}
                  </p>
                </Panel>

                <Panel
                  title="Calendar"
                  meta={month.toLocaleDateString("en-US", {
                    month: "long",
                    year: "numeric",
                  })}
                  className="lg:col-span-4"
                  actions={
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setMonth(
                            new Date(month.getFullYear(), month.getMonth() - 1, 1),
                          )
                        }
                        aria-label="Previous month"
                        className="grid h-7 w-7 place-items-center rounded-md border border-white/10 text-slate-400 hover:bg-white/5 hover:text-white"
                      >
                        ←
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setMonth(
                            new Date(month.getFullYear(), month.getMonth() + 1, 1),
                          )
                        }
                        aria-label="Next month"
                        className="grid h-7 w-7 place-items-center rounded-md border border-white/10 text-slate-400 hover:bg-white/5 hover:text-white"
                      >
                        →
                      </button>
                    </div>
                  }
                >
                  <div className="grid grid-cols-7 gap-1">
                    {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((day) => (
                      <div
                        key={day}
                        className="pb-1 text-center text-[9px] uppercase tracking-wider text-slate-500"
                      >
                        {day}
                      </div>
                    ))}
                    {calendarCells.map((date, index) => {
                      if (!date) {
                        return <div key={`blank-${index}`} className="aspect-square" />;
                      }
                      const key = dayKey(date);
                      const pnl = pnlByDay.get(key) ?? 0;
                      const hasTrade = pnlByDay.has(key);
                      const active = selectedDay === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setSelectedDay(key)}
                          aria-pressed={active}
                          className={`flex aspect-square flex-col items-center justify-center rounded-md text-[10px] transition-colors ${
                            active
                              ? "bg-[#2583F5] text-white"
                              : hasTrade
                                ? pnl >= 0
                                  ? "bg-emerald-400/10 text-emerald-300 hover:bg-emerald-400/20"
                                  : "bg-red-400/10 text-red-300 hover:bg-red-400/20"
                                : "bg-white/[0.02] text-slate-400 hover:bg-white/5"
                          }`}
                        >
                          <span>{date.getDate()}</span>
                          {hasTrade && (
                            <span className="text-[9px] font-semibold tabular-nums">
                              {pnl >= 0 ? "+" : "−"}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-3 border-t border-white/10 pt-3">
                    {selectedDay ? (
                      <>
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-xs font-medium text-white">
                            {new Date(`${selectedDay}T12:00:00`).toLocaleDateString(
                              "en-US",
                              { weekday: "short", month: "short", day: "numeric" },
                            )}
                          </p>
                          <span
                            className={`text-xs font-semibold tabular-nums ${
                              selectedTrades.reduce((sum, trade) => sum + (trade.pnl ?? 0), 0) >=
                              0
                                ? "text-emerald-400"
                                : "text-red-400"
                            }`}
                          >
                            {money(
                              selectedTrades.reduce(
                                (sum, trade) => sum + (trade.pnl ?? 0),
                                0,
                              ),
                              currency,
                            )}
                          </span>
                        </div>
                        <div className="mt-2 space-y-1">
                          {selectedTrades.length === 0 ? (
                            <p className="text-[11px] text-slate-500">
                              No trades on this day.
                            </p>
                          ) : (
                            selectedTrades.slice(0, 4).map((trade) => (
                              <div
                                key={trade.id}
                                className="flex items-center justify-between gap-3 text-[11px]"
                              >
                                <span className="min-w-0 truncate text-slate-400">
                                  {trade.instrument} · {trade.direction}
                                </span>
                                <span
                                  className={`shrink-0 tabular-nums ${
                                    (trade.pnl ?? 0) >= 0
                                      ? "text-emerald-400"
                                      : "text-red-400"
                                  }`}
                                >
                                  {money(trade.pnl ?? 0, currency)}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      </>
                    ) : (
                      <p className="text-[11px] text-slate-500">
                        Select a day to see the trades logged on it.
                      </p>
                    )}
                  </div>
                </Panel>

                <Panel
                  title="Recommendation tracker"
                  meta={`${accepted.length} accepted · ${measured.length} measured · ${pending} pending`}
                  className="lg:col-span-4"
                  actions={
                    <Link
                      href="/insights"
                      className="text-[11px] font-medium text-[#55B4FF] hover:text-white"
                    >
                      View →
                    </Link>
                  }
                >
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg bg-white/[0.03] p-2">
                      <p className="text-lg font-semibold">{accepted.length}</p>
                      <p className="text-[10px] text-slate-500">Accepted</p>
                    </div>
                    <div className="rounded-lg bg-white/[0.03] p-2">
                      <p className="text-lg font-semibold text-emerald-400">
                        {measured.length}
                      </p>
                      <p className="text-[10px] text-slate-500">Measured</p>
                    </div>
                    <div className="rounded-lg bg-white/[0.03] p-2">
                      <p className="text-lg font-semibold text-amber-400">{pending}</p>
                      <p className="text-[10px] text-slate-500">Pending</p>
                    </div>
                  </div>
                  <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
                    {pending > 0
                      ? `${pending} accepted recommendation${
                          pending === 1 ? "" : "s"
                        } still being evaluated.`
                      : "Every accepted recommendation has been measured."}
                  </p>
                </Panel>
              </div>

        <div
        className="mt-3 grid gap-3 lg:grid-cols-12"
        data-rise
      >
        <Panel
          title="Performance"
          meta={`Net P&L · ${currency}`}
          className="lg:col-span-8"
          actions={
            <div className="flex rounded-lg border border-white/10 bg-[#0b1220] p-1">
              {(["bars", "curve"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setChartMode(option)}
                  className={`min-h-7 rounded-md px-2.5 text-[11px] font-medium capitalize transition-colors ${
                    chartMode === option
                      ? "bg-[#2583F5] text-white"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          }
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[10px] uppercase tracking-[0.18em] text-slate-500">
                Net result
              </p>
              <p
                className={`mt-1 text-2xl font-semibold tabular-nums ${
                  rangeStats.netPnl >= 0
                    ? "text-emerald-400"
                    : "text-red-400"
                }`}
              >
                {rangeStats.netPnl >= 0 ? "+" : ""}
                {money(rangeStats.netPnl, currency)}
              </p>
            </div>
            <div className="grid grid-cols-3 gap-4 sm:gap-6">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-slate-500">
                  Best day
                </p>
                <p className="mt-1 text-sm font-semibold tabular-nums text-emerald-400">
                  {bestDay ? money(bestDay.pnl, currency) : "—"}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-slate-500">
                  Worst day
                </p>
                <p className="mt-1 text-sm font-semibold tabular-nums text-red-400">
                  {worstDay ? money(worstDay.pnl, currency) : "—"}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider text-slate-500">
                  Peak drawdown
                </p>
                <p className="mt-1 text-sm font-semibold tabular-nums text-amber-400">
                  {money(-peakDrawdown, currency)}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-3 h-56">
            {rangeTrades.some(
              (trade) => trade.status === "Closed" && trade.pnl !== null,
            ) ? (
              <ResponsiveContainer width="100%" height="100%">
                {chartMode === "bars" ? (
                  <BarChart
                    data={curveData}
                    margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
                  >
                    <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis
                      dataKey="label"
                      stroke="#64748b"
                      tick={{ fill: "#64748b", fontSize: 10 }}
                      minTickGap={24}
                    />
                    <YAxis
                      stroke="#64748b"
                      width={60}
                      tick={{ fill: "#64748b", fontSize: 10 }}
                      tickFormatter={(value) =>
                        money(Number(value), currency)
                      }
                    />
                    <Tooltip
                      formatter={(value, name) => [
                        money(Number(value), currency),
                        name === "pnl" ? "Day P&L" : "Equity",
                      ]}
                      contentStyle={chartTooltipStyle}
                      labelStyle={chartTooltipLabel}
                      itemStyle={chartTooltipItem}
                      wrapperStyle={{
                        backgroundColor: "#0b1220",
                        color: "#e2e8f0",
                        borderRadius: 10,
                      }}
                      cursor={false}
                    />
                    <Bar
                      dataKey="pnl"
                      radius={[2, 2, 0, 0]}
                    >
                      {curveData.map((entry, index) => (
                        <Cell
                          key={`${entry.key}-${index}`}
                          fill={entry.pnl >= 0 ? "#3B86FF" : "#fb7185"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                ) : (
                  <LineChart
                    data={curveData}
                    margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
                  >
                    <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis
                      dataKey="label"
                      stroke="#64748b"
                      tick={{ fill: "#64748b", fontSize: 10 }}
                      minTickGap={24}
                    />
                    <YAxis
                      stroke="#64748b"
                      width={60}
                      tick={{ fill: "#64748b", fontSize: 10 }}
                      tickFormatter={(value) =>
                        money(Number(value), currency)
                      }
                    />
                    <Tooltip
                      formatter={(value, name) => [
                        money(Number(value), currency),
                        name === "equity" ? "Equity" : "Day P&L",
                      ]}
                      contentStyle={chartTooltipStyle}
                      labelStyle={chartTooltipLabel}
                      itemStyle={chartTooltipItem}
                      wrapperStyle={{
                        backgroundColor: "#0b1220",
                        color: "#e2e8f0",
                        borderRadius: 10,
                      }}
                      cursor={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="equity"
                      stroke="#8FB8FF"
                      strokeWidth={2}
                      dot={false}
                      activeDot={{ r: 4, fill: "#93c5fd", stroke: "#0b1220", strokeWidth: 2 }}
                    />
                  </LineChart>
                )}
              </ResponsiveContainer>
            ) : (
              <div className="grid h-56 place-items-center text-sm text-slate-500">
                No closed trades yet — the chart appears after the first exit.
              </div>
            )}
          </div>
        </Panel>

        <Panel
          title="Recent trades"
          meta={`${recent.length} latest`}
          className="lg:col-span-4"
          actions={
            <Link
              href="/trades"
              className="text-[11px] font-medium text-[#55B4FF] hover:text-white"
            >
              View all →
            </Link>
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[300px] text-left">
              <thead>
                <tr className="border-b border-white/10 text-[9px] uppercase tracking-wider text-slate-500">
                  <th className="py-2 pr-2 font-medium">Instrument</th>
                  <th className="py-2 pr-2 text-right font-medium">P&L</th>
                  <th className="py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {recent.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-6 text-center text-xs text-slate-500">
                      No trades in this range yet.
                    </td>
                  </tr>
                ) : (
                  recent.map((trade) => {
                    const risk =
                      Math.abs(trade.entryPrice - trade.stopLoss) || 1;
                    const reward =
                      Math.abs(trade.takeProfit - trade.entryPrice);
                    const rr = reward / risk;
                    return (
                      <tr
                        key={trade.id}
                        className="border-b border-white/[0.06] last:border-0"
                      >
                        <td className="py-2.5 pr-2">
                          <p className="text-xs font-medium text-white">
                            {trade.instrument}
                          </p>
                          <p className="text-[10px] text-slate-500">
                            {trade.direction} · {rr.toFixed(2)}R
                          </p>
                        </td>
                        <td
                          className={`py-2.5 pr-2 text-right text-xs font-semibold tabular-nums ${
                            (trade.pnl ?? 0) >= 0
                              ? "text-emerald-400"
                              : "text-red-400"
                          }`}
                        >
                          {trade.status === "Open"
                            ? "Open"
                            : `${trade.pnl! >= 0 ? "+" : ""}${money(
                                trade.pnl ?? 0,
                                currency,
                              )}`}
                        </td>
                        <td className="py-2.5">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] ${
                              trade.status === "Open"
                                ? "border-amber-400/30 bg-amber-400/10 text-amber-300"
                                : trade.compliant
                                  ? "border-white/10 bg-white/[0.04] text-slate-300"
                                  : "border-amber-400/30 bg-amber-400/10 text-amber-300"
                            }`}
                          >
                            {trade.status === "Open"
                              ? "Open"
                              : trade.compliant
                                ? "Closed"
                                : "Off-plan"}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>

        <div className="mt-4 rounded-xl border border-slate-800 bg-slate-900 p-5 hover-lift" data-rise>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-medium text-slate-300">
                AI insights preview
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Rule-based read of your {market.toLowerCase()} trades and
                journal. Updates as you log.
              </p>
            </div>
            <Link
              href="/analytics"
              className="shrink-0 rounded-lg border border-blue-400/30 px-3 py-1.5 text-xs font-medium text-blue-400 hover:bg-blue-400/10"
            >
              Open AI Trading Coach →
            </Link>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {insights.map((insight) => (
              <div
                key={insight.id}
                className={`rounded-lg border p-3 ${SEVERITY_STYLES[insight.severity]}`}
              >
                <p className="text-sm font-medium text-white">
                  {insight.title}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {insight.detail}
                </p>
              </div>
            ))}
          </div>
        </div>

      <div data-rise>
        <AccountsOverview
          accounts={visibleAccounts}
          trades={visibleTrades}
          onOpen={handleOpen}
          onDelete={deleteAccount}
          onWithdraw={setWithdrawAccount}
        />
      </div>

      {showForm && (
        <AddAccountForm
          market={market}
          onClose={() => setShowForm(false)}
          onSave={(data) => {
            addAccount(data);
            setShowForm(false);
          }}
        />
      )}

      {withdrawAccount && (
        <WithdrawDialog
          account={withdrawAccount}
          onClose={() => setWithdrawAccount(null)}
          onSaved={() => {
            setWithdrawAccount(null);
            void refreshAccounts();
          }}
        />
      )}
    </AppShell>
  );
}
