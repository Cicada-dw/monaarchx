"use client";

import type { Account, Trade } from "../store";

const money = (n: number, currency = "USD") =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(n);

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
}: {
  accounts: Account[];
  trades: Trade[];
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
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

        return (
          <div
            key={a.id}
            className="group animate-fade-up relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60 shadow-none hover:shadow-none hover:border-blue-400/50"
            style={{ animationDelay: `${index * 70}ms` }}
          >
            <button
              type="button"
              onClick={() => onOpen(a.id)}
              className="block w-full p-5 pr-12 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-400/50"
            >
              <div className="flex items-start justify-between gap-3 pr-8">
                <p className="mt-0.5 truncate text-lg font-semibold">
                  {title}
                </p>
              </div>
              <div className="mt-1 flex items-start justify-between gap-3">
                <p className="min-w-0 truncate text-xs text-slate-500">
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
                  <p className="mt-0.5 text-2xl font-semibold tabular-nums">
                    {money(a.balance, a.currency)}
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
                    {money(pnl, a.currency)}
                  </p>
                </div>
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

            <button
              type="button"
              aria-label={`Delete ${a.name}`}
              onClick={(e) => {
                e.stopPropagation();
                onDelete(a.id);
              }}
              className="absolute right-3 top-3 rounded p-1 text-slate-600 opacity-0 transition hover:bg-slate-800 hover:text-red-400 focus:opacity-100 group-hover:opacity-100"
            >
              ✕
            </button>
          </div>
        );
      })}
    </div>
  );
}