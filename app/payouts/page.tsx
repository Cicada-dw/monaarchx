"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import AppShell from "../AppShell";
import { MARKETS, type Account, type Market } from "../store";
import type { Payout, PayoutStatus } from "../lib/supabaseData";
import {
  deletePayout,
  fetchAccounts,
  fetchPayouts,
  updatePayoutPaid,
} from "../lib/supabaseData";
import { canTrackPayout, payoutAccountType } from "./accountType";
import FilterSelect, { type FilterOption } from "../components/FilterSelect";
import PayoutForm from "./PayoutForm";

type Range = "Monthly" | "Quarterly" | "Yearly" | "All";
type PayoutScope = "all" | "personal" | "prop";

function money(amount: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
  }).format(amount);
}

function formatDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(`${iso}T00:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function compactMoney(value: number) {
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

function sum(values: number[]) {
  return values.reduce((total, value) => total + value, 0);
}

function payoutDate(payout: Payout) {
  return payout.dateReceived ?? payout.dateRequested;
}

function isPersonalPayout(payout: Payout) {
  return payout.accountType.toLowerCase().includes("real");
}

function payoutKind(payout: Payout) {
  return isPersonalPayout(payout) ? "Withdrawal" : "Prop Firm Payout";
}

function monthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function monthKeyOf(iso: string) {
  return iso.slice(0, 7);
}

function previousMonthKey(key: string) {
  const [year, month] = key.split("-").map(Number);
  const date = new Date(year, month - 2, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function shiftMonthKey(key: string, offset: number) {
  const [year, month] = key.split("-").map(Number);
  const date = new Date(year, month - 1 + offset, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function lastMonths(key: string, count: number) {
  return Array.from({ length: count }, (_, index) =>
    shiftMonthKey(key, index - count + 1),
  );
}

function periodBounds(range: Range, offset: number, now: Date) {
  if (range === "Monthly") {
    const start = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    return {
      start,
      end: new Date(now.getFullYear(), now.getMonth() - offset + 1, 1),
    };
  }

  if (range === "Quarterly") {
    const quarter = Math.floor(now.getMonth() / 3) - offset;
    const start = new Date(now.getFullYear(), quarter * 3, 1);
    return {
      start,
      end: new Date(now.getFullYear(), quarter * 3 + 3, 1),
    };
  }

  if (range === "Yearly") {
    const start = new Date(now.getFullYear() - offset, 0, 1);
    return {
      start,
      end: new Date(now.getFullYear() - offset + 1, 0, 1),
    };
  }

  return null;
}

function inPeriod(
  iso: string,
  range: Range,
  offset: number,
  now: Date,
) {
  if (range === "All") return true;
  const bounds = periodBounds(range, offset, now);
  if (!bounds) return true;
  const date = new Date(`${iso}T00:00:00`);
  return date >= bounds.start && date < bounds.end;
}

function bucketKey(iso: string, range: Range) {
  if (range === "Quarterly") {
    const date = new Date(`${iso}T00:00:00`);
    return `${date.getFullYear()}-Q${Math.floor(date.getMonth() / 3) + 1}`;
  }
  if (range === "Yearly" || range === "All") return iso.slice(0, 4);
  return iso.slice(0, 7);
}

function formatBucket(key: string, range: Range) {
  if (range === "Quarterly") {
    const [year, quarter] = key.split("-Q");
    return `${year} Q${quarter}`;
  }
  if (range === "Yearly" || range === "All") return key;
  return new Date(`${key}-01T00:00:00`).toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
  });
}

function absoluteChange(current: number, previous: number) {
  if (previous <= 0) return current > 0 ? "New" : "0.0%";
  return `${Math.abs(((current - previous) / previous) * 100).toFixed(1)}%`;
}

function WalletIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
    >
      <path d="M19 7H5a2 2 0 0 1 0-4h13v4" />
      <path d="M3 5v14a2 2 0 0 0 2 2h15V7H5a2 2 0 0 1 0-4h13v4" />
      <path d="M16 13h1" />
    </svg>
  );
}

function TrophyIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
    >
      <path d="M8 21h8M12 17v4M7 4h10v6a5 5 0 0 1-10 0V4Z" />
      <path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
    >
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 10h18" />
    </svg>
  );
}

function MetricCard({
  label,
  value,
  hint,
  icon,
  spark = [],
  iconClass = "bg-blue-400/15 text-blue-300",
  sparkClass = "text-blue-400",
  delta,
  deltaHint,
  deltaTone = "up",
}: {
  label: string;
  value: string;
  hint: string;
  icon: ReactNode;
  spark?: number[];
  iconClass?: string;
  sparkClass?: string;
  delta?: string;
  deltaHint?: string;
  deltaTone?: "up" | "down" | "neutral";
}) {

  const min = Math.min(0, ...spark);
  const max = Math.max(0, ...spark);
  const span = max - min || 1;
  const points = spark.map((point, index) => {
    const x =
      spark.length === 1 ? 50 : (index / (spark.length - 1)) * 100;
    const y = 100 - ((point - min) / span) * 100;
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  });
  const linePath =
    points.length > 1 ? `M ${points.join(" L ")}` : "";

  return (
    <div className="mx-kpi">
      <div className="mx-kpi-label">
        <span className={`mx-icon-box ${iconClass}`}>{icon}</span>
        <span>{label}</span>
      </div>

      <p className="mx-kpi-value">{value}</p>

      {delta && (
        <span
          className={`mx-kpi-delta ${
            deltaTone === "up"
              ? "text-emerald-300"
              : deltaTone === "down"
                ? "text-red-300"
                : "text-slate-400"
          }`}
        >
          {delta}
        </span>
      )}

      {linePath && (
        <svg
          viewBox="0 0 100 32"
          preserveAspectRatio="none"
          className="mx-spark"
          aria-hidden="true"
        >
          <path
            d={linePath}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
            className={sparkClass}
          />
        </svg>
      )}

      <p className="mx-kpi-hint">
        {hint}
        {deltaHint ? ` · ${deltaHint}` : ""}
      </p>
    </div>
  );
}

function PayoutTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { name?: string; value: number }[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;

  return (
    <div className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs shadow-xl">
      <p className="text-slate-400">{label}</p>
      <div className="mt-1 space-y-0.5">
        {payload.map((item) => (
          <p key={item.name ?? "payout"} className="text-slate-300">
            {item.name ?? "Payout"}:{" "}
            <span className="font-semibold text-white">
              {money(item.value)}
            </span>
          </p>
        ))}
      </div>
    </div>
  );
}

function statusPillClass(status: string) {
    switch (status) {
      case "Paid":
        return "mx-pill mx-pill-paid";
      case "Approved":
        return "mx-pill mx-pill-approved";
      case "Pending":
        return "mx-pill mx-pill-pending";
      default:
        return "mx-pill mx-pill-rejected";
    }
  }

type InsightTone = "up" | "down" | "trophy" | "pending" | "target";

function InsightIcon({
  tone,
  className = "h-4 w-4",
}: {
  tone: InsightTone;
  className?: string;
}) {
  const color =
    tone === "down"
      ? "text-red-400"
      : tone === "pending"
        ? "text-amber-400"
        : tone === "trophy"
          ? "text-amber-300"
          : tone === "target"
            ? "text-blue-400"
            : "text-emerald-400";

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`${className} ${color}`}
    >
      {tone === "up" && (
        <>
          <path d="M3 17l6-6 4 4 8-8" />
          <path d="M15 7h6v6" />
        </>
      )}
      {tone === "down" && (
        <>
          <path d="M3 7l6 6 4-4 8 8" />
          <path d="M15 17h6v-6" />
        </>
      )}
      {tone === "trophy" && (
        <>
          <path d="M8 21h8M12 17v4M7 4h10v6a5 5 0 0 1-10 0V4Z" />
          <path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3" />
        </>
      )}
      {tone === "pending" && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </>
      )}
      {tone === "target" && (
        <>
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="5" />
          <circle cx="12" cy="12" r="1" />
        </>
      )}
    </svg>
  );
}

export default function PayoutsPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [loading, setLoading] = useState(true);
  const [rangeFilter, setRangeFilter] = useState<Range>("Monthly");
  const [accountFilter, setAccountFilter] = useState("all");
  const [marketFilter, setMarketFilter] = useState<"all" | Market>("all");
  const [groupedByMonth, setGroupedByMonth] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All" | PayoutStatus>("All");
  const [scopeFilter, setScopeFilter] = useState<PayoutScope>("all");
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");
  const [currentMonth, setCurrentMonth] = useState("");

  useEffect(() => {
    setCurrentMonth(monthKey(new Date()));
  }, []);

  const load = async () => {
    const [accountRows, payoutRows] = await Promise.all([
      fetchAccounts(),
      fetchPayouts(),
    ]);
    setAccounts(accountRows);
    setPayouts(payoutRows);
  };

  useEffect(() => {
    let active = true;

    async function loadInitial() {
      try {
        const [accountRows, payoutRows] = await Promise.all([
          fetchAccounts(),
          fetchPayouts(),
        ]);
        if (!active) return;
        setAccounts(accountRows);
        setPayouts(payoutRows);
      } catch (error) {
        console.error("Failed to load payouts", error);
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadInitial();
    return () => {
      active = false;
    };
  }, []);

  const accountsById = useMemo(() => {
    const map = new Map<string, Account>();
    for (const account of accounts) map.set(account.id, account);
    return map;
  }, [accounts]);

  const eligibleAccounts = useMemo(
    () =>
      accounts.filter(
        (account) =>
          canTrackPayout(account) &&
          (marketFilter === "all" || account.market === marketFilter),
      ),
    [accounts, marketFilter],
  );

  const scopedPayouts = useMemo(
    () =>
      payouts.filter(
        (payout) =>
          (accountFilter === "all" || payout.accountId === accountFilter) &&
          (marketFilter === "all" ||
            accountsById.get(payout.accountId)?.market === marketFilter) &&
          (scopeFilter === "all" ||
            (scopeFilter === "personal"
              ? isPersonalPayout(payout)
              : !isPersonalPayout(payout))),
      ),
    [payouts, accountFilter, marketFilter, accountsById, scopeFilter],
  );

  useEffect(() => {
    if (
      accountFilter !== "all" &&
      !eligibleAccounts.some((account) => account.id === accountFilter)
    ) {
      setAccountFilter("all");
    }
  }, [accountFilter, eligibleAccounts]);

  const paid = useMemo(
    () => scopedPayouts.filter((payout) => payout.status === "Paid"),
    [scopedPayouts],
  );

  const pending = useMemo(
    () =>
      scopedPayouts.filter(
        (payout) =>
          payout.status === "Pending" || payout.status === "Approved",
      ),
    [scopedPayouts],
  );

  const personalPaid = useMemo(
    () => paid.filter((payout) => isPersonalPayout(payout)),
    [paid],
  );

  const propFirmPaid = useMemo(
    () => paid.filter((payout) => !isPersonalPayout(payout)),
    [paid],
  );

  const totalWithdrawals = useMemo(
    () => sum(personalPaid.map((payout) => payout.amount)),
    [personalPaid],
  );

  const totalPropPayouts = useMemo(
    () => sum(propFirmPaid.map((payout) => payout.amount)),
    [propFirmPaid],
  );

  const pendingTotal = useMemo(
    () => sum(pending.map((payout) => payout.amount)),
    [pending],
  );

  const previousMonth = currentMonth ? previousMonthKey(currentMonth) : "";

  const thisMonth = sum(
    paid
      .filter((payout) => monthKeyOf(payoutDate(payout)) === currentMonth)
      .map((payout) => payout.amount),
  );

  const thisMonthPersonal = sum(
    paid
      .filter(
        (payout) =>
          isPersonalPayout(payout) &&
          monthKeyOf(payoutDate(payout)) === currentMonth,
      )
      .map((payout) => payout.amount),
  );

  const thisMonthPropFirm = sum(
    paid
      .filter(
        (payout) =>
          !isPersonalPayout(payout) &&
          monthKeyOf(payoutDate(payout)) === currentMonth,
      )
      .map((payout) => payout.amount),
  );

  const previousMonthPersonal = sum(
    paid
      .filter(
        (payout) =>
          isPersonalPayout(payout) &&
          monthKeyOf(payoutDate(payout)) === previousMonth,
      )
      .map((payout) => payout.amount),
  );

  const previousMonthPropFirm = sum(
    paid
      .filter(
        (payout) =>
          !isPersonalPayout(payout) &&
          monthKeyOf(payoutDate(payout)) === previousMonth,
      )
      .map((payout) => payout.amount),
  );

  const personalDelta = absoluteChange(
    thisMonthPersonal,
    previousMonthPersonal,
  );
  const propFirmDelta = absoluteChange(
    thisMonthPropFirm,
    previousMonthPropFirm,
  );

  const personalDeltaLabel =
    totalWithdrawals > 0 && personalDelta !== "0.0%"
      ? personalDelta === "New"
        ? "New"
        : `${personalDelta} this month`
      : "—";

  const propFirmDeltaLabel =
    totalPropPayouts > 0 && propFirmDelta !== "0.0%"
      ? propFirmDelta === "New"
        ? "New"
        : `${propFirmDelta} this month`
      : "—";

  const previousMonthTotal = sum(
    paid
      .filter((payout) => monthKeyOf(payoutDate(payout)) === previousMonth)
      .map((payout) => payout.amount),
  );

  const sparkMonths = currentMonth ? lastMonths(currentMonth, 6) : [];
  const sparkWithdrawals = sparkMonths.map((month) =>
    sum(
      personalPaid
        .filter((payout) => monthKeyOf(payoutDate(payout)) === month)
        .map((payout) => payout.amount),
    ),
  );
  const sparkPropFirm = sparkMonths.map((month) =>
    sum(
      propFirmPaid
        .filter((payout) => monthKeyOf(payoutDate(payout)) === month)
        .map((payout) => payout.amount),
    ),
  );
  const sparkPending = sparkMonths.map((month) =>
    sum(
      pending
        .filter((payout) => monthKeyOf(payout.dateRequested) === month)
        .map((payout) => payout.amount),
    ),
  );
  const sparkThisMonth = sparkMonths.map((month) =>
    sum(
      paid
        .filter((payout) => monthKeyOf(payoutDate(payout)) === month)
        .map((payout) => payout.amount),
    ),
  );

  const chartData = useMemo(() => {
    const buckets = new Map<string, { personal: number; propFirm: number }>();

    for (const payout of paid) {
      const key = bucketKey(payoutDate(payout), rangeFilter);
      const bucket = buckets.get(key) ?? { personal: 0, propFirm: 0 };
      if (isPersonalPayout(payout)) bucket.personal += payout.amount;
      else bucket.propFirm += payout.amount;
      buckets.set(key, bucket);
    }

    return Array.from(buckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-12)
      .map(([key, value]) => ({
        key,
        label: formatBucket(key, rangeFilter),
        ...value,
      }));
  }, [paid, rangeFilter]);

  const statusCounts = useMemo(() => {
    const counts: Record<PayoutStatus, number> = {
      Paid: 0,
      Approved: 0,
      Pending: 0,
      Rejected: 0,
    };
    for (const payout of scopedPayouts) counts[payout.status] += 1;
    return counts;
  }, [scopedPayouts]);

  const totalRequests = scopedPayouts.length;

  const sortedPayouts = useMemo(
    () =>
      [...scopedPayouts].sort((a, b) =>
        payoutDate(b).localeCompare(payoutDate(a)),
      ),
    [scopedPayouts],
  );

  const recentPayouts = sortedPayouts.slice(0, 5);

  const filteredPayouts = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return sortedPayouts.filter((payout) => {
      if (statusFilter !== "All" && payout.status !== statusFilter) return false;
      if (!needle) return true;
      const account = accountsById.get(payout.accountId);
      return [
        payout.accountName,
        payout.accountType,
        payout.reference ?? "",
        payout.status,
        payoutKind(payout),
        account?.market ?? "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [sortedPayouts, statusFilter, query, accountsById]);

  const pageCount = Math.max(1, Math.ceil(filteredPayouts.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pageRows = filteredPayouts.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  useEffect(() => {
    setPage(1);
  }, [query, statusFilter, rangeFilter, accountFilter, marketFilter, scopeFilter]);

  const monthlyGroups = useMemo(() => {
    const groups = new Map<string, Payout[]>();

    for (const payout of sortedPayouts) {
      const key = monthKeyOf(payoutDate(payout));
      const list = groups.get(key) ?? [];
      list.push(payout);
      groups.set(key, list);
    }

    return Array.from(groups.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([key, items]) => ({
        key,
        label: formatBucket(key, "Monthly"),
        total: sum(items.map((payout) => payout.amount)),
        items: items.slice().sort((a, b) =>
          payoutDate(b).localeCompare(payoutDate(a)),
        ),
      }));
  }, [sortedPayouts]);

  const totalPaid = totalWithdrawals + totalPropPayouts;
  const propShare = totalPaid > 0 ? (totalPropPayouts / totalPaid) * 100 : 0;

  const monthDelta = thisMonth - previousMonthTotal;
  const monthPct = absoluteChange(thisMonth, previousMonthTotal);
  const monthTitle =
    monthDelta > 0
      ? previousMonthTotal > 0
        ? `Payouts Up by ${monthPct}`
        : "New Payouts This Month"
      : monthDelta < 0
        ? `Payouts Down by ${monthPct}`
        : "Payouts Flat";
  const monthBody =
    monthDelta > 0
      ? previousMonthTotal > 0
        ? `This month's payouts are ${money(
            Math.abs(monthDelta),
          )} higher than last month.`
        : "Payouts were recorded this month; there is no prior-month baseline."
      : monthDelta < 0
        ? `This month's payouts are ${money(
            Math.abs(monthDelta),
          )} lower than last month.`
        : "This month matches last month.";

  const insights: Array<{
    title: string;
    body: string;
    tone: InsightTone;
    color: string;
  }> = [
    {
      title: monthTitle,
      body: monthBody,
      tone: monthDelta >= 0 ? "up" : "down",
      color: monthDelta >= 0 ? "text-emerald-400" : "text-red-400",
    },
    {
      title:
        totalPaid > 0
          ? `Prop Firm Performance ${propShare >= 50 ? "Strong" : "Measured"}`
          : "No Prop Firm Payouts Yet",
      body:
        totalPaid > 0
          ? `You received ${money(
              totalPropPayouts,
            )} in prop firm payouts, ${propShare.toFixed(1)}% of your total payouts.`
          : "Received payouts will appear here once payments are marked Paid.",
      tone: "trophy",
      color: "text-amber-300",
    },
    {
      title: pendingTotal > 0 ? "Pending Activity" : "On Track",
      body:
        pendingTotal > 0
          ? `${pending.length} payout${
              pending.length === 1 ? "" : "s"
            } awaiting payment, totaling ${money(pendingTotal)}.`
          : "No pending payouts. Everything requested has been paid or rejected.",
      tone: pendingTotal > 0 ? "pending" : "target",
      color: pendingTotal > 0 ? "text-amber-400" : "text-blue-400",
    },
  ];

  const statusRows = [
    {
      status: "Paid" as const,
      count: statusCounts.Paid,
      bar: "bg-emerald-400",
      fill: "#34d399",
    },
    {
      status: "Approved" as const,
      count: statusCounts.Approved,
      bar: "bg-blue-400",
      fill: "#60a5fa",
    },
    {
      status: "Pending" as const,
      count: statusCounts.Pending,
      bar: "bg-amber-400",
      fill: "#fbbf24",
    },
    {
      status: "Rejected" as const,
      count: statusCounts.Rejected,
      bar: "bg-red-400",
      fill: "#f87171",
    },
  ].map((row) => ({
    ...row,
    pct:
      totalRequests === 0
        ? 0
        : Math.round((row.count / totalRequests) * 1000) / 10,
  }));

  async function refresh() {
    await load();
  }

  async function handleDelete(payout: Payout) {
    const ok = window.confirm(
      `Delete this ${payout.status.toLowerCase()} payout of ${money(
        payout.amount,
        payout.currency,
      )}? ${
        payout.status === "Paid"
          ? "The account balance will be restored."
          : ""
      }`,
    );
    if (!ok) return;

    setDeletingId(payout.id);
    setActionError("");

    try {
      await deletePayout(payout.id);
      await refresh();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Could not delete payout.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  async function handleMarkPaid(payout: Payout) {
    setMarkingId(payout.id);
    setActionError("");

    try {
      await updatePayoutPaid(payout.id);
      await refresh();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Could not mark payout paid.",
      );
    } finally {
      setMarkingId(null);
    }
  }

  function renderPayoutRows(rows: Payout[], view: "recent" | "full") {
    const recent = view === "recent";

    return (
      <div className="mx-table-wrap">
        <table className="mx-table">
          <thead>
            <tr>
              {recent ? <th>Date</th> : <th>Account</th>}
              {recent ? <th>Account</th> : <th>Type</th>}
              {recent ? <th>Type</th> : <th>Amount</th>}
              {recent ? (
                <>
                  <th className="num">Amount</th>
                  <th>Status</th>
                  <th>Reference</th>
                </>
              ) : (
                <>
                  <th className="num">Amount</th>
                  <th className="num">Requested</th>
                  <th className="num">Received</th>
                  <th>Status</th>
                  <th>Reference</th>
                  <th />
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map((payout) => {
              const account = accountsById.get(payout.accountId);
              const market = account?.market ?? "—";

              return (
                <tr key={payout.id}>
                  {recent ? (
                    <>
                      <td>{formatDate(payoutDate(payout))}</td>
                      <td>
                        <p className="strong">{payout.accountName}</p>
                        <p className="sub">{payout.accountType}</p>
                      </td>
                    </>
                  ) : (
                    <td>
                      <p className="strong">{payout.accountName}</p>
                      <p className="sub">{market}</p>
                    </td>
                  )}

                  {recent ? (
                    <td>{payoutKind(payout)}</td>
                  ) : (
                    <td>
                      <span className="mx-pill mx-pill-action">
                        {payoutKind(payout)}
                      </span>
                    </td>
                  )}

                  {recent ? (
                    <>
                      <td>{payoutKind(payout)}</td>
                      <td className="num">{money(payout.amount, payout.currency)}</td>
                      <td>
                        <span className={statusPillClass(payout.status)}>
                          {payout.status}
                        </span>
                      </td>
                      <td className="muted">{payout.reference ?? "—"}</td>
                    </>
                  ) : (
                    <>
                      <td className="num">{money(payout.amount, payout.currency)}</td>
                      <td className="muted">
                        {formatDate(payout.dateRequested)}
                      </td>
                      <td className="muted">{formatDate(payout.dateReceived)}</td>
                      <td>
                        <span className={statusPillClass(payout.status)}>
                          {payout.status}
                        </span>
                      </td>
                      <td className="muted">{payout.reference ?? "—"}</td>
                      <td className="text-right">
                        <div className="flex justify-end gap-1">
                          {payout.status !== "Paid" &&
                            payout.status !== "Rejected" && (
                              <button
                                type="button"
                                onClick={() => handleMarkPaid(payout)}
                                disabled={
                                  deletingId === payout.id ||
                                  markingId === payout.id
                                }
                                className="mx-pill mx-pill-action disabled:opacity-50"
                              >
                                {markingId === payout.id ? "..." : "Mark paid"}
                              </button>
                            )}
                          <button
                            type="button"
                            onClick={() => handleDelete(payout)}
                            disabled={deletingId === payout.id}
                            className="mx-pill mx-pill-action mx-pill-danger disabled:opacity-50"
                          >
                            {deletingId === payout.id ? "..." : "Delete"}
                          </button>
                        </div>
                      </td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  const emptyPayouts = (
    <div className="mx-empty m-4">
      <svg
        className="mx-empty-glyph"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
      </svg>
      <p className="mx-empty-title">
        {payouts.length === 0 && eligibleAccounts.length === 0
          ? "No accounts to track"
          : "No payouts match"}
      </p>
      <p className="mx-empty-copy">
        {payouts.length === 0 && eligibleAccounts.length === 0
          ? "Add a real, funded or instant funded account to start tracking payouts."
          : "Try another account or date range, or record a payout when one is approved."}
      </p>
    </div>
  );

  if (loading) {
    return (
      <AppShell title="Payouts">
        <p className="mt-4 text-slate-400">Loading payouts...</p>
      </AppShell>
    );
  }

  return (
    <AppShell title="Payouts">
      <div className="mx-page">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mt-2 max-w-3xl text-xs leading-relaxed text-[var(--mx-fg-2)]">
              Track your withdrawals and prop firm payouts.
            </p>
            <p className="mt-1 max-w-3xl text-xs leading-relaxed text-[var(--mx-fg-3)]">
              Only payouts marked <span className="text-[var(--mx-fg-2)]">Paid</span>{" "}
              reduce the account balance. Pending and approved requests stay
              outstanding until the money actually arrives.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowForm(true)}
            disabled={eligibleAccounts.length === 0}
            className="mx-btn mx-btn-primary"
          >
            Add Payout
          </button>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <div className="mx-segmented" role="group" aria-label="Date range">
            {(["Monthly", "Quarterly", "Yearly", "All"] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setRangeFilter(option)}
                aria-pressed={rangeFilter === option}
              >
                {option}
              </button>
            ))}
          </div>

          <div className="mx-segmented" role="group" aria-label="Payout type">
            {([
              ["all", "All"],
              ["personal", "Personal"],
              ["prop", "Prop Firm"],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setScopeFilter(value)}
                aria-pressed={scopeFilter === value}
              >
                {label}
              </button>
            ))}
          </div>

          <FilterSelect
            ariaLabel="Market"
            value={marketFilter}
            onChange={(next) => setMarketFilter(next as "all" | Market)}
            className="w-full sm:w-44"
            options={[
              { value: "all", label: "All markets" },
              ...MARKETS.map((market) => ({ value: market, label: market })),
            ]}
          />

          <FilterSelect
            ariaLabel="Account"
            value={accountFilter}
            onChange={setAccountFilter}
            className="w-full sm:w-64"
            options={[
              { value: "all", label: "All Accounts" },
              ...eligibleAccounts.map((account) => ({
                value: account.id,
                label: account.name,
                meta: `${payoutAccountType(account)} · ${account.broker || "MT5"}${
                  account.number ? ` · ${account.number}` : ""
                }`,
              })),
            ]}
          />

          <FilterSelect
            ariaLabel="Filter by status"
            value={statusFilter}
            onChange={(next) => setStatusFilter(next as "All" | PayoutStatus)}
            className="w-full sm:w-44"
            options={[
              { value: "All", label: "All statuses" },
              { value: "Pending", label: "Pending" },
              { value: "Approved", label: "Approved" },
              { value: "Paid", label: "Paid" },
              { value: "Rejected", label: "Rejected" },
            ]}
          />
        </div>

        {actionError && (
          <p role="alert" className="mt-3 text-sm text-red-400">
            {actionError}
          </p>
        )}

        <div className="mx-kpis">
          <MetricCard
            label="Total Withdrawals"
            value={money(totalWithdrawals)}
            hint="Paid personal-account withdrawals"
            icon={<WalletIcon />}
            spark={sparkWithdrawals}
            delta={personalDeltaLabel}
            deltaHint="vs last month"
            iconClass="bg-blue-400/20 text-blue-300"
            sparkClass="text-blue-400"
          />
          <MetricCard
            label="Total Prop Firm Payouts"
            value={money(totalPropPayouts)}
            hint="Paid prop firm payouts"
            icon={<TrophyIcon />}
            spark={sparkPropFirm}
            delta={propFirmDeltaLabel}
            deltaHint="vs last month"
            iconClass="bg-emerald-400/20 text-emerald-300"
            sparkClass="text-emerald-400"
          />
          <MetricCard
            label="Pending Payouts"
            value={money(pendingTotal)}
            hint={`${pending.length} pending or approved, not received`}
            icon={<ClockIcon />}
            spark={sparkPending}
            iconClass="bg-amber-400/20 text-amber-300"
            sparkClass="text-amber-400"
          />
          <MetricCard
            label="This Month's Payouts"
            value={money(thisMonth)}
            hint="Paid in the current month"
            icon={<CalendarIcon />}
            spark={sparkThisMonth}
            delta={`${monthPct} vs last month`}
            deltaTone={monthDelta >= 0 ? "up" : "down"}
            iconClass="bg-blue-400/20 text-blue-300"
            sparkClass="text-blue-400"
          />
        </div>

        <div className="mt-6 grid gap-3 lg:grid-cols-3">
          <div className="mx-panel lg:col-span-2">
            <div className="mx-panel-head">
              <div>
                <h2 className="mx-panel-title">Payout Overview</h2>
                <p className="mt-1 text-xs text-[var(--mx-fg-3)]">
                  Personal withdrawals vs prop firm payouts by{" "}
                  {rangeFilter.toLowerCase()}.
                </p>
              </div>
              <p className="max-w-xs text-right text-[11px] leading-relaxed text-[var(--mx-fg-3)]">
                Paid payouts only. Pending and approved requests are excluded.
              </p>
            </div>

            {chartData.length === 0 ? (
              <div className="mx-empty mx-empty-copy mx-empty-copy m-4">
                No paid payouts in this period yet.
              </div>
            ) : (
              <>
                <div className="mt-4 h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={chartData}
                      margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="rgba(255,255,255,0.055)"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: "#8494AB", fontSize: 11 }}
                        minTickGap={20}
                      />
                      <YAxis
                        tickFormatter={compactMoney}
                        tick={{ fill: "#8494AB", fontSize: 11 }}
                        width={56}
                      />
                      <Tooltip
                        content={<PayoutTooltip />}
                        cursor={{ fill: "rgba(148, 163, 184, 0.06)" }}
                      />
                      <Legend
                        iconType="square"
                        wrapperStyle={{ fontSize: 11, color: "#7c8ca6" }}
                      />
                      <Bar
                        dataKey="personal"
                        name="Personal Withdrawals"
                        fill="#3B86FF"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={18}
                      />
                      <Bar
                        dataKey="propFirm"
                        name="Prop Firm Payouts"
                        fill="#37D096"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={18}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 flex items-center justify-between gap-3 text-[11px] text-[var(--mx-fg-3)]">
                  <span>
                    Last {chartData.length}{" "}
                    {rangeFilter === "Monthly"
                      ? "months"
                      : rangeFilter === "Quarterly"
                        ? "quarters"
                        : "years"}
                  </span>
                  <span>Blue = withdrawals · Green = prop firm payouts</span>
                </div>
              </>
            )}
          </div>

          <div className="mx-panel">
            <div className="mx-panel-head">
              <div>
                <h2 className="mx-panel-title">Payout Status</h2>
                <p className="mt-1 text-xs text-[var(--mx-fg-3)]">
                  Total Requests: {totalRequests}
                </p>
              </div>
              <span className="mx-meta">All statuses</span>
            </div>

            {totalRequests === 0 ? (
              <div className="mx-empty mx-empty-copy mx-empty-copy m-4">
                No payout requests yet.
              </div>
            ) : (
              <>
                <div className="relative mx-auto mt-4 h-52 w-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={statusRows}
                        dataKey="count"
                        nameKey="status"
                        innerRadius="62%"
                        outerRadius="88%"
                        paddingAngle={2}
                        stroke="none"
                      >
                        {statusRows.map((row) => (
                          <Cell key={row.status} fill={row.fill} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-3xl font-bold tabular-nums text-[var(--mx-fg)]">
                      {totalRequests}
                    </span>
                    <span className="text-[11px] text-[var(--mx-fg-3)]">
                      Total Requests
                    </span>
                  </div>
                </div>

                <div className="mt-2 space-y-2 px-4 pb-4">
                  {statusRows.map((row) => (
                    <div
                      key={row.status}
                      className="flex items-center justify-between gap-2 text-[11px]"
                    >
                      <span className="flex items-center gap-2 text-[var(--mx-fg-2)]">
                        <span className={`h-2 w-2 rounded-full ${row.bar}`} />
                        {row.status}
                      </span>
                      <span className="tabular-nums text-[var(--mx-fg-3)]">
                        {row.count} · {row.pct}%
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-3 xl:grid-cols-[1.7fr_1fr]">
        <div className="mx-panel">
          <div className="mx-panel-head">
            <div>
              <h2 className="mx-panel-title">
                {showAll ? "All payouts" : "Recent payouts"}
              </h2>
              <p className="mt-1 text-[11px] text-[var(--mx-fg-3)]">
                {showAll
                  ? "Every payout for the selected account and time filter."
                  : "The latest payouts across your selected accounts."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAll((value) => !value)}
              className="mx-btn mx-btn-ghost mx-btn-sm"
            >
              {showAll ? "Show recent" : "View All →"}
            </button>
          </div>

          {!showAll ? (
            recentPayouts.length === 0 ? (
              emptyPayouts
            ) : (
              renderPayoutRows(recentPayouts, "recent")
            )
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--mx-hair)] px-4 py-3">
                <div
                  className="mx-segmented"
                  role="group"
                  aria-label="Group payouts"
                >
                  <button
                    type="button"
                    onClick={() => setGroupedByMonth(true)}
                    aria-pressed={groupedByMonth}
                  >
                    By month
                  </button>
                  <button
                    type="button"
                    onClick={() => setGroupedByMonth(false)}
                    aria-pressed={!groupedByMonth}
                  >
                    Flat
                  </button>
                </div>
                <span className="mx-meta">
                  {filteredPayouts.length} of {sortedPayouts.length} records
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-b border-[var(--mx-hair)] px-4 py-3">
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  type="search"
                  placeholder="Search account, reference or type"
                  className="mx-field-input min-h-9 w-full sm:w-64"
                  aria-label="Search payouts"
                />
                <FilterSelect
                  ariaLabel="Filter by status"
                  value={statusFilter}
                  onChange={(next) => setStatusFilter(next as "All" | PayoutStatus)}
                  className="w-full sm:w-40"
                  options={[
                    { value: "All", label: "All statuses" },
                    { value: "Pending", label: "Pending" },
                    { value: "Approved", label: "Approved" },
                    { value: "Paid", label: "Paid" },
                    { value: "Rejected", label: "Rejected" },
                  ]}
                />
                <span className="mx-meta">
                  Page {currentPage} of {pageCount}
                </span>
                <div className="ml-auto flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setPage((value) => Math.max(1, value - 1))}
                    disabled={currentPage === 1}
                    className="mx-btn mx-btn-ghost mx-btn-sm disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPage((value) => Math.min(pageCount, value + 1))
                    }
                    disabled={currentPage === pageCount}
                    className="mx-btn mx-btn-ghost mx-btn-sm disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>

              {groupedByMonth && monthlyGroups.length > 0 ? (
                <div className="space-y-3 px-4 pb-4">
                  {monthlyGroups.map((group) => (
                    <section
                      key={group.key}
                      className="mx-panel overflow-hidden"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--mx-hair)] px-4 py-3">
                        <div>
                          <h3 className="text-[12px] font-semibold text-[var(--mx-fg)]">
                            {group.label}
                          </h3>
                          <p className="text-[11px] text-[var(--mx-fg-3)]">
                            {group.items.length} payout
                            {group.items.length === 1 ? "" : "s"}
                          </p>
                        </div>
                        <p className="text-[12px] font-semibold tabular-nums text-[var(--mx-fg)]">
                          {money(group.total)}
                        </p>
                      </div>
                      {renderPayoutRows(group.items, "full")}
                    </section>
                  ))}
                </div>
              ) : filteredPayouts.length === 0 ? (
                emptyPayouts
              ) : (
                <div className="px-4 pb-4">
                  {renderPayoutRows(pageRows, "full")}
                </div>
              )}
            </>
          )}
        </div>

        <div className="mx-panel">
          <div className="mx-panel-head">
            <div>
              <h2 className="mx-panel-title">Key Insights</h2>
              <p className="mt-1 text-[11px] text-[var(--mx-fg-3)]">
                Computed from the same filtered payouts.
              </p>
            </div>
            <span className="mx-meta">{insights.length} insights</span>
          </div>

          <div className="px-4 pb-4 sm:px-5">
            {insights.map((insight) => (
              <div key={insight.title} className="mx-insight">
                <InsightIcon
                  tone={insight.tone}
                  className="mx-insight-icon"
                />
                <div>
                  <p className="mx-insight-title">{insight.title}</p>
                  <span className="mx-insight-evidence">{insight.body}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {showForm && (
        <PayoutForm
          accounts={eligibleAccounts}
          onClose={() => setShowForm(false)}
          onSaved={() => void refresh()}
        />
      )}
    </AppShell>
  );
}