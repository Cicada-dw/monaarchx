"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import AppShell from "../AppShell";
import AddAccountForm, { type NewAccount } from "../accounts/AddAccountForm";
import {
  createAccount,
  fetchAccounts,
  fetchTrades,
  removeAccount,
  removeTrade,
  updateAccountPropFirm,
} from "../lib/supabaseData";
import { getMarket, type Account, type Market, type Trade } from "../store";

type PropStatus = "Active" | "Passed" | "Failed" | "Funded";

const field =
  "mt-1 block min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white outline-none focus:border-blue-400";

function statusOf(account: Account): PropStatus {
  const result = account.propFirm?.result;
  if (result === "Passed" || result === "Failed" || result === "Funded") {
    return result;
  }
  if (
    (account.propFirm?.phase ?? "").toLowerCase().includes("funded") &&
    account.status === "Open"
  ) {
    return "Funded";
  }
  return account.status === "Closed" ? "Passed" : "Active";
}

function accountNumber(number: string) {
  const digits = number.replace(/[^\d.-]/g, "");
  return digits || number;
}

function equitySeries(account: Account, trades: Trade[]) {
  const closed = trades
    .filter(
      (trade) =>
        trade.accountId === account.id &&
        trade.status === "Closed" &&
        trade.pnl !== null,
    )
    .sort((x, y) => x.date.localeCompare(y.date));

  const points: { label: string; value: number }[] = [
    { label: "Start", value: account.initial },
  ];

  closed.forEach((trade) => {
    points.push({
      label: trade.exitDate || trade.date,
      value: points[points.length - 1].value + (trade.pnl ?? 0),
    });
  });

  const last = points[points.length - 1];
  if (points.length === 1 || Math.abs(last.value - account.balance) > 0.005) {
    points.push({ label: "Now", value: account.balance });
  }

  return points;
}

function Sparkline({
  values,
  positive,
  id,
}: {
  values: number[];
  positive: boolean;
  id: string;
}) {
  if (values.length < 2) return null;

  const width = 300;
  const height = 80;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const color = positive ? "#22c55e" : "#ef4444";

  const pts = values.map((value, index) => ({
    x: (index / (values.length - 1)) * width,
    y: height - 4 - ((value - min) / range) * (height - 8) - 2,
  }));

  let line = `M ${pts[0].x.toFixed(2)},${pts[0].y.toFixed(2)}`;
  for (let index = 0; index < pts.length - 1; index++) {
    const p0 = pts[index - 1] ?? pts[index];
    const p1 = pts[index];
    const p2 = pts[index + 1];
    const p3 = pts[index + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    line += ` C ${c1x.toFixed(2)},${c1y.toFixed(2)} ${c2x.toFixed(2)},${c2y.toFixed(
      2,
    )} ${p2.x.toFixed(2)},${p2.y.toFixed(2)}`;
  }

  const area = `${line} L ${width},${height} L 0,${height} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className="h-28 w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`fill-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.35" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
        <filter id={`glow-${id}`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
      </defs>
      <path d={area} fill={`url(#fill-${id})`} />
      <path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth={6}
        opacity={0.35}
        filter={`url(#glow-${id})`}
        vectorEffect="non-scaling-stroke"
      />
      <path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}



function formatMoney(amount: number, currency: string) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

function EditPropForm({
  account,
  firm,
  onClose,
  onSaved,
}: {
  account: Account;
  firm: NonNullable<Account["propFirm"]>;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [target, setTarget] = useState(String(firm.target));
  const [maxDrawdown, setMaxDrawdown] = useState(
    firm.maxDrawdown != null ? String(firm.maxDrawdown) : "",
  );
  const [dailyDrawdown, setDailyDrawdown] = useState(
    firm.dailyDrawdown != null ? String(firm.dailyDrawdown) : "",
  );
  const [minTradingDays, setMinTradingDays] = useState(
    firm.minTradingDays != null ? String(firm.minTradingDays) : "",
  );
  const [program, setProgram] = useState<
    "Evaluation" | "Funded" | "Instant Funded"
  >(() => {
    if (firm.instantFunded) return "Instant Funded";
    return firm.phase.toLowerCase().includes("funded")
      ? "Funded"
      : "Evaluation";
  });
  const [consistencyRule, setConsistencyRule] = useState(
    firm.consistencyRule != null ? String(firm.consistencyRule) : "40",
  );
  const [status, setStatus] = useState<PropStatus>(statusOf(account));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const targetNum = Number(target);
    const maxNum = Number(maxDrawdown);
    const dailyNum = Number(dailyDrawdown);
    const minNum = Number(minTradingDays);
    const isInstant = program === "Instant Funded";
    const consistency = Number(consistencyRule);

    if (
      isInstant &&
      (!Number.isFinite(consistency) ||
        consistency <= 0 ||
        consistency >= 100)
    ) {
      setError("Consistency rule must be between 0 and 100.");
      return;
    }

    if (
      ![targetNum, maxNum, dailyNum, minNum].every(
        (value) => Number.isFinite(value) && value > 0,
      )
    ) {
      setError("Target, drawdown and minimum-days values must be positive numbers.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const closed = status === "Passed" || status === "Failed";
      await updateAccountPropFirm(account.id, {
        phase: isInstant ? "Funded" : program,
        target: targetNum,
        maxDrawdown: maxNum,
        dailyDrawdown: dailyNum,
        minTradingDays: minNum,
        instantFunded: isInstant,
        consistencyRule: isInstant ? consistency : null,
        closed,
        result: status === "Active" ? null : status,
      });
      onSaved();
      onClose();
    } catch (problem) {
      setError(
        problem instanceof Error ? problem.message : "Could not save changes.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 sm:items-center">
      <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900 p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Edit prop account</h2>
            <p className="mt-1 text-xs text-slate-400">
              {account.broker} · {account.name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close edit form"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <label className="block text-sm text-slate-300">
            Program
            <select
              value={program}
              onChange={(event) =>
                setProgram(
                  event.target.value as
                    | "Evaluation"
                    | "Funded"
                    | "Instant Funded",
                )
              }
              className={field}
            >
              <option value="Evaluation">Evaluation (Challenge)</option>
              <option value="Funded">Funded</option>
              <option value="Instant Funded">Instant Funded</option>
            </select>
          </label>

          {program === "Instant Funded" && (
            <label className="block text-sm text-slate-300">
              Consistency rule (max % from one day)
              <input
                type="number"
                inputMode="decimal"
                min="0.01"
                max="99.99"
                step="any"
                value={consistencyRule}
                onChange={(event) => setConsistencyRule(event.target.value)}
                className={field}
                required
              />
            </label>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm text-slate-300">
              Profit target (%)
              <input
                type="number"
                inputMode="decimal"
                min="0.01"
                step="any"
                value={target}
                onChange={(event) => setTarget(event.target.value)}
                className={field}
                required
              />
            </label>
            <label className="block text-sm text-slate-300">
              Minimum trading days
              <input
                type="number"
                inputMode="numeric"
                min="1"
                step="1"
                value={minTradingDays}
                onChange={(event) => setMinTradingDays(event.target.value)}
                className={field}
                required
              />
            </label>
            <label className="block text-sm text-slate-300">
              Maximum drawdown (%)
              <input
                type="number"
                inputMode="decimal"
                min="0.01"
                max="100"
                step="any"
                value={maxDrawdown}
                onChange={(event) => setMaxDrawdown(event.target.value)}
                className={field}
                required
              />
            </label>
            <label className="block text-sm text-slate-300">
              Daily drawdown (%)
              <input
                type="number"
                inputMode="decimal"
                min="0.01"
                max="100"
                step="any"
                value={dailyDrawdown}
                onChange={(event) => setDailyDrawdown(event.target.value)}
                className={field}
                required
              />
            </label>
          </div>

          <label className="block text-sm text-slate-300">
            Status
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value as PropStatus)}
              className={field}
            >
              <option value="Active">Active</option>
              <option value="Funded">Funded</option>
              <option value="Passed">Passed</option>
              <option value="Failed">Failed</option>
            </select>
          </label>

          {error && <p role="alert" className="text-sm text-red-400">{error}</p>}

          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 rounded-lg border border-slate-700 px-4 text-sm font-medium hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-11 rounded-lg bg-blue-400 px-4 text-sm font-medium text-black hover:bg-blue-300 disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function PropFirmsPage() {
  const [market, setMarket] = useState<Market | null>(null);
  const propAllowed =
    market !== null &&
    market !== "Synthetic Indices" &&
    market !== "Stocks" &&
    market !== "Meme coins";
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);

  const load = useCallback(async () => {
    try {
      setMarket(getMarket());
      const [nextAccounts, nextTrades] = await Promise.all([
        fetchAccounts(),
        fetchTrades(),
      ]);
      setAccounts(nextAccounts);
      setTrades(nextTrades);
      setError("");
    } catch (problem) {
      setError(
        problem instanceof Error ? problem.message : "Could not load prop accounts.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const propAccounts = accounts.filter(
    (account) =>
      account.propFirm != null && (account.market ?? market) === market,
  );

  const firmGroups = useMemo(() => {
    const groups = new Map<string, Account[]>();
    for (const account of propAccounts) {
      if (!account.propFirm) continue;
      const firm = (account.broker ?? "").trim() || "Unknown firm";
      const list = groups.get(firm) ?? [];
      list.push(account);
      groups.set(firm, list);
    }
    return [...groups.entries()].sort(
      (a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]),
    );
  }, [propAccounts]);

  function firmSummary(items: Account[]) {
    const active = items
    .filter((account) => {
      const status = statusOf(account);
      return status === "Active" || status === "Funded";
    })
    .length;
    const closed = items.length - active;
    const parts: string[] = [];
    if (active > 0) parts.push(`${active} active`);
    if (closed > 0) parts.push(`${closed} closed`);
    return parts.length > 0 ? parts.join(" · ") : "No active accounts";
  }

  async function handleAdd(data: NewAccount) {
    if (!market) return;
    if (!propAllowed) {
      setError(
        "Prop firms are Forex/Crypto only. Stocks and meme coins don't have prop challenges. Switch market to manage them.",
      );
      return;
    }
    await createAccount(data, market);
    await load();
  }

  async function handleDelete(account: Account) {
    if (!window.confirm(`Delete "${account.name}"? This cannot be undone.`)) {
      return;
    }
    try {
      for (const trade of trades.filter((item) => item.accountId === account.id)) {
        await removeTrade(trade.id);
      }
      await removeAccount(account.id);
      await load();
    } catch (problem) {
      setError(
        problem instanceof Error ? problem.message : "Could not delete account.",
      );
    }
  }

  return (
    <AppShell title="Prop Firms">
      <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wider text-slate-500">
            {market ?? "No market selected"}
          </p>
          <p className="mt-1 max-w-xl text-sm text-slate-400">
            Track each challenge and funded account: progress to target,
            drawdowns and status.
          </p>
        </div>
        {propAllowed && (
          <div className="flex flex-wrap gap-2">
            <Link
              href="/achievements"
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
            >
              Certificates
            </Link>
            <button
              onClick={() => setAdding(true)}
              className="rounded-lg bg-blue-400 px-4 py-2 text-sm font-medium text-black hover:bg-blue-300"
            >
              + Add prop account
            </button>
          </div>
        )}
      </div>

      {error && (
        <p
          role="alert"
          className="mt-4 rounded-lg border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-300"
        >
          {error}
        </p>
      )}

      {!propAllowed && (
        <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
          <p className="text-sm font-medium text-amber-200">
            Prop firms are Forex/Crypto only
          </p>
          <p className="mt-1 text-xs text-amber-200/70">
            Synthetic Indices accounts are demo/practice accounts, and stocks or
            meme coins don&apos;t have prop challenges. Switch to Forex or
            Cryptocurrency to manage prop accounts.
          </p>
          <Link
            href="/select-market"
            className="mt-3 inline-block text-xs font-medium text-amber-100 underline"
          >
            Switch market
          </Link>
        </div>
      )}

      {loading ? (
        <p className="mt-6 text-sm text-slate-400">Loading prop accounts...</p>
      ) : !market ? (
        <div className="mt-6 rounded-xl border border-slate-800 bg-slate-900 p-6">
          <p className="text-sm text-slate-300">
            Choose a market before managing prop accounts.
          </p>
          <Link
            href="/select-market"
            className="mt-2 inline-block text-blue-400 underline"
          >
            Select market
          </Link>
        </div>
      ) : !propAllowed ? (
        <div className="mt-6 rounded-xl border border-slate-800 bg-slate-900 p-6">
          <p className="text-sm text-slate-300">
            There are no prop accounts in this market, because prop firms are
            Forex/Crypto only.
          </p>
          <Link
            href="/select-market"
            className="mt-2 inline-block text-blue-400 underline"
          >
            Switch market
          </Link>
        </div>
      ) : propAccounts.length === 0 ? (
        <div className="mt-6 rounded-xl border border-slate-800 bg-slate-900 p-6">
          <p className="text-sm text-slate-300">
            No prop accounts in this market yet.
          </p>
          <button
            onClick={() => setAdding(true)}
            className="mt-3 rounded-lg bg-blue-400 px-4 py-2 text-sm font-medium text-black hover:bg-blue-300"
          >
            Add your first prop account
          </button>
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {firmGroups.map(([firmName, items]) => (
            <section key={firmName}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-base font-semibold">{firmName}</h2>
                <p className="text-xs text-slate-500">{firmSummary(items)}</p>
              </div>
              <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                {items.map((account) => {
                  const firm = account.propFirm;
            if (!firm) return null;

            const accountTrades = trades.filter(
              (trade) => trade.accountId === account.id,
            );
            const pnl = account.balance - account.initial;
            const up = pnl >= 0;
            const series = equitySeries(account, accountTrades);
            const status = statusOf(account);
            const passed = firm.current >= firm.target;
            const isFunded = firm.phase.toLowerCase().includes("funded");
            const isInstant = Boolean(firm.instantFunded);
            const progress = isFunded
              ? 100
              : firm.target > 0
                ? (firm.current / firm.target) * 100
                : 0;
            const placeholderNumber = account.number.includes("•");
            const title = placeholderNumber
              ? account.name
              : `Account #${accountNumber(account.number)}`;
            const subtitle = placeholderNumber
              ? `${account.broker} · ${account.type}`
              : `${account.name} · ${account.broker} · ${account.type}`;
            const statusLabel =
              account.status === "Closed"
                ? passed
                  ? "Passed · Closed"
                  : "Closed"
                : status;

            return (
              <div
                key={account.id}
                className="group animate-fade-up relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60 p-0 shadow-none hover:border-blue-400/50"
              >
                <Link
                  href={`/dashboard/${account.id}`}
                  className="block p-5 pr-12 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-400/50"
                >
                  <div className="flex items-start justify-between gap-3 pr-8">
                    <p className="mt-0.5 truncate text-lg font-semibold">
                      {title}
                    </p>
                  </div>
                  <div className="mt-1 flex items-start justify-between gap-3">
                    <p className="min-w-0 truncate text-xs text-slate-500">
                      {subtitle}
                    </p>
                    <span
                      className={`flex shrink-0 items-center gap-1.5 text-xs ${
                        status === "Failed"
                          ? "text-red-300"
                          : status === "Passed" || status === "Funded"
                            ? "text-emerald-300"
                            : "text-amber-300"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          status === "Failed"
                            ? "bg-red-400"
                            : status === "Passed" || status === "Funded"
                              ? "bg-emerald-400"
                              : "bg-amber-400"
                        }`}
                      />
                      {statusLabel}
                    </span>
                  </div>

                  <div className="mt-4 flex items-end justify-between gap-3">
                    <div>
                      <p className="text-xs text-slate-500">Balance</p>
                      <p className="mt-0.5 text-2xl font-semibold tabular-nums">
                        {formatMoney(account.balance, account.currency)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-slate-500">Profit</p>
                      <p
                        className={`mt-0.5 text-sm font-medium tabular-nums ${
                          up ? "text-emerald-400" : "text-red-400"
                        }`}
                      >
                        {up ? "+" : ""}
                        {formatMoney(pnl, account.currency)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 w-full">
                    <Sparkline
                      values={series.map((point) => point.value)}
                      positive={up}
                      id={`prop-${account.id}`}
                    />
                  </div>

                  <div className="mt-3">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>{firm.phase}</span>
                      <span>
                        {isFunded
                          ? "Funded account"
                          : `${Math.floor(firm.current)}% / ${Math.floor(firm.target)}%`}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full ${
                          isFunded || passed ? "bg-emerald-400" : "bg-blue-400"
                        }`}
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>

                  {(isInstant || firm.consistencyRule != null) && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                      {isInstant && (
                        <span className="rounded-full bg-cyan-400/10 px-2 py-0.5 font-medium text-cyan-300">
                          Instant Funded
                        </span>
                      )}
                      {firm.consistencyRule != null && (
                        <span>
                          Consistency: max {firm.consistencyRule}% from one day
                        </span>
                      )}
                    </div>
                  )}
                </Link>

                <button
                  type="button"
                  aria-label={`Delete ${account.name}`}
                  onClick={() => handleDelete(account)}
                  className="absolute right-3 top-3 rounded p-1 text-slate-600 opacity-0 transition hover:bg-slate-800 hover:text-red-400 focus:opacity-100 group-hover:opacity-100"
                >
                  ✕
                </button>

                <button
                  type="button"
                  aria-label={`Edit ${account.name}`}
                  onClick={() => setEditing(account)}
                  className="absolute right-10 top-3 rounded p-1 text-xs text-slate-500 opacity-0 transition hover:bg-slate-800 hover:text-slate-300 focus:opacity-100 group-hover:opacity-100"
                >
                  Edit
                </button>
              </div>
            );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            )}

      {adding && (
        <AddAccountForm
          market={market}
          defaultChecked
          onClose={() => setAdding(false)}
          onSave={handleAdd}
        />
      )}

      {editing && editing.propFirm && (
        <EditPropForm
          account={editing}
          firm={editing.propFirm}
          onClose={() => setEditing(null)}
          onSaved={() => {
            void load();
          }}
        />
      )}
    </AppShell>
  );
}