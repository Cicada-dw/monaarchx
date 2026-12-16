"use client";

import Link from "next/link";
import type { Account, Trade } from "../store";
import { canTrackPayout } from "../payouts/accountType";

const money = (n: number, currency = "USD") =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(n);

const money2 = (n: number, currency = "USD") =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);

function openRisk(account: Account, trades: Trade[]) {
  const openTrades = trades.filter(
    (trade) => trade.accountId === account.id && trade.status === "Open",
  );
  const amount = openTrades.reduce(
    (sum, trade) =>
      sum +
      (trade.riskAmount ?? account.balance * (trade.riskPct / 100)),
    0,
  );
  const pct = account.balance > 0 ? (amount / account.balance) * 100 : 0;
  return { amount, pct, count: openTrades.length };
}

function accountNumber(number: string) {
  const digits = number.replace(/[^\d.-]/g, "");
  return digits || number;
}

function equitySeries(account: Account, trades: Trade[]) {
  const closed = trades
    .filter(
      (t) =>
        t.accountId === account.id &&
        t.status === "Closed" &&
        t.pnl !== null,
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

  const pts = values.map((value, i) => ({
    x: (i / (values.length - 1)) * width,
    y: height - 4 - ((value - min) / range) * (height - 8) - 2,
  }));

  let line = `M ${pts[0].x.toFixed(2)},${pts[0].y.toFixed(2)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    line += ` C ${c1x.toFixed(2)},${c1y.toFixed(2)} ${c2x.toFixed(2)},${c2y.toFixed(2)} ${p2.x.toFixed(2)},${p2.y.toFixed(2)}`;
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

export default function AccountsOverview({
  accounts,
  trades,
  onOpen,
  onDelete,
  onWithdraw,
}: {
  accounts: Account[];
  trades: Trade[];
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
  onWithdraw: (account: Account) => void;
}) {
  if (accounts.length === 0) {
    return (
      <div className="mt-6 rounded-xl border border-dashed border-slate-700 p-10 text-center text-sm text-slate-500">
        No accounts yet — click{" "}
        <span className="text-blue-400">+ Add Account</span> to create your
        first one.
      </div>
    );
  }

  const personalAccounts = accounts.filter((account) => account.type === "Personal");
  if (accounts.length > 1 && personalAccounts.length === accounts.length) {
    return (
      <PersonalAccountsCard
        accounts={personalAccounts}
        trades={trades}
        onOpen={onOpen}
      />
    );
  }

  return (
    <div className="mb-10 mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {accounts.map((a, index) => {
        const pnl = a.balance - a.initial;
        const up = pnl >= 0;
        const series = equitySeries(a, trades);
        const placeholderNumber = a.number.includes("•");
        const title = placeholderNumber
          ? a.name
          : `Account #${accountNumber(a.number)}`;
        const passed = a.propFirm != null && a.propFirm.current >= a.propFirm.target;
        const closed = a.status === "Closed";
        const dotClass = closed
          ? passed
            ? "bg-emerald-400"
            : "bg-slate-500"
          : "bg-blue-400";
        const statusLabel = closed
          ? passed
            ? "Passed · Closed"
            : "Closed"
          : "Active";
        const statusClass = closed
          ? passed
            ? "text-emerald-400"
            : "text-slate-500"
          : "text-slate-400";
        const risk = openRisk(a, trades);

        return (
          <div
            key={a.id}
            className="group animate-fade-up relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-400/50 sm:p-5"
            style={{ animationDelay: `${index * 70}ms` }}
          >
            <button
              type="button"
              onClick={() => onOpen(a.id)}
              className="block w-full pr-12 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-400/50 sm:pr-12"
            >
              <div className="flex items-start justify-between gap-3 pr-12">
                <p className="mt-0.5 min-w-0 truncate text-base font-semibold sm:text-lg">
                  {title}
                </p>
              </div>
              <div className="mt-1 flex items-start justify-between gap-3">
                <p className="min-w-0 truncate text-[11px] text-slate-500 sm:text-xs">
                  {placeholderNumber
                    ? `${a.broker} · ${a.type}`
                    : `${a.name} · ${a.broker} · ${a.type}`}
                </p>
                <span className={`flex shrink-0 items-center gap-1.5 text-xs ${statusClass}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
                  {statusLabel}
                </span>
              </div>

              <div className="mt-4 flex items-end justify-between gap-3">
                <div>
                  <p className="text-xs text-slate-500">Balance</p>
                  <p className="mt-0.5 text-xl font-semibold tabular-nums sm:text-2xl">
                    {money(a.balance, "USD")}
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
                    {money(pnl, "USD")}
                  </p>
                </div>
              </div>

              <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                <span>Open risk</span>
                <span className="tabular-nums">
                  {risk.count
                    ? `${money2(risk.amount, a.currency || "USD")} (${risk.pct.toFixed(2)}%)`
                    : "None"}
                </span>
              </div>

              <div className="mt-3 w-full">
                <Sparkline
                  values={series.map((point) => point.value)}
                  positive={up}
                  id={a.id}
                />
              </div>

              {a.propFirm && (
                <div className="mt-3">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>{a.propFirm.phase}</span>
                    <span>
                      {Math.floor(a.propFirm.current)}% / {Math.floor(a.propFirm.target)}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full bg-blue-400"
                      style={{
                        width: `${
                          a.propFirm.target
                            ? (a.propFirm.current / a.propFirm.target) * 100
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>
              )}

              </button>

            {canTrackPayout(a) && (
              <div className="flex items-center justify-between gap-2 border-t border-slate-800/80 px-4 py-2.5 sm:px-5">
                <button
                  type="button"
                  onClick={() => onWithdraw(a)}
                  className="min-h-10 flex-1 rounded-md border border-slate-700 px-3 text-xs font-medium text-slate-300 transition-colors hover:border-blue-400/40 hover:text-blue-300"
                >
                  Withdraw
                </button>
                <button
                  type="button"
                  onClick={() => onOpen(a.id)}
                  className="min-h-10 flex-1 rounded-md px-3 text-xs font-medium text-blue-400 transition-colors hover:text-blue-300"
                >
                  Open account →
                </button>
              </div>
            )}

            <button
              type="button"
              aria-label={`Delete ${a.name}`}
              onClick={(e) => {
                e.stopPropagation();
                onDelete(a.id);
              }}
              className="absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-md text-slate-400 transition hover:bg-slate-800 hover:text-red-400 focus-visible:bg-slate-800 focus-visible:text-red-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400/60 sm:right-3 sm:top-3"
            >
              <span aria-hidden="true">✕</span>
            </button>
          </div>
        );
      })}
    </div>
  );
}

function PersonalAccountsCard({
  accounts,
  trades,
  onOpen,
}: {
  accounts: Account[];
  trades: Trade[];
  onOpen: (id: string) => void;
}) {
  const totalInitial = accounts.reduce((sum, account) => sum + account.initial, 0);
  const totalBalance = accounts.reduce((sum, account) => sum + account.balance, 0);
  const totalPnl = totalBalance - totalInitial;
  const totalOpenRiskAmount = accounts.reduce(
    (sum, account) => sum + openRisk(account, trades).amount,
    0,
  );
  const totalOpenRiskCount = accounts.reduce(
    (sum, account) => sum + openRisk(account, trades).count,
    0,
  );
  const totalOpenRiskPct =
    totalBalance > 0 ? (totalOpenRiskAmount / totalBalance) * 100 : 0;

  const points: { label: string; value: number }[] = [
    { label: "Start", value: totalInitial },
  ];

  trades
    .filter(
      (trade) =>
        accounts.some((account) => account.id === trade.accountId) &&
        trade.status === "Closed" &&
        trade.pnl !== null,
    )
    .sort((a, b) => a.date.localeCompare(b.date))
    .forEach((trade) => {
      points.push({
        label: trade.exitDate || trade.date,
        value: points[points.length - 1].value + (trade.pnl ?? 0),
      });
    });

  const last = points[points.length - 1];
  if (points.length === 1 || Math.abs(last.value - totalBalance) > 0.005) {
    points.push({ label: "Now", value: totalBalance });
  }

  return (
    <div className="mb-10 mt-8 rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-[0.16em] text-slate-500">
            Personal accounts
          </p>
          <h2 className="mt-1 text-lg font-semibold text-white">
            {accounts.length} personal accounts
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Combined overview for your personal accounts.
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-slate-500">Combined balance</p>
          <p className="text-2xl font-semibold tabular-nums">
            {money(totalBalance)}
          </p>
          <p
            className={`mt-0.5 text-sm font-medium tabular-nums ${
              totalPnl >= 0 ? "text-emerald-400" : "text-red-400"
            }`}
          >
            {totalPnl >= 0 ? "+" : ""}
            {money(totalPnl)}
          </p>
        </div>
      </div>

      <div className="mt-4">
        <Sparkline
          values={points.map((point) => point.value)}
          positive={totalPnl >= 0}
          id="personal-accounts"
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
        <span>Open risk</span>
        <span className="tabular-nums">
          {totalOpenRiskCount
            ? `${money2(totalOpenRiskAmount)} (${totalOpenRiskPct.toFixed(2)}%)`
            : "None"}
        </span>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {accounts.map((account) => (
          <button
            key={account.id}
            type="button"
            onClick={() => onOpen(account.id)}
            className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-left transition-colors hover:border-blue-400/40 hover:bg-white/[0.06]"
          >
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium text-white">
                {account.name}
              </span>
              <span className="block text-xs text-slate-500">
                {account.type} · {account.broker}
              </span>
            </span>
            <span className="shrink-0 text-sm font-semibold tabular-nums text-slate-200">
              {money(account.balance)}
            </span>
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
        <p className="text-[11px] text-slate-500">
          Open an account to manage its trades, or manage them all on the Accounts
          page.
        </p>
        <Link
          href="/accounts"
          className="rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-white/5 hover:text-white"
        >
          Manage accounts →
        </Link>
      </div>
    </div>
  );
}