"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const money = (n: number, currency: string) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(n);

export default function EquityChart({
  data,
  currentBalance,
  dailyLossLimit,
  currency,
}: {
  data: { label: string; balance: number }[];
  currentBalance: number;
  dailyLossLimit?: number | null;
  currency: string;
}) {
  const values = data.map((point) => point.balance);
  const low = Math.min(...values, currentBalance, dailyLossLimit ?? Infinity);
  const high = Math.max(...values, currentBalance, dailyLossLimit ?? -Infinity);
  const padding = high - low > 0 ? (high - low) * 0.15 : 100;

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-medium text-slate-300">Balance</h2>
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-blue-400" />
            Balance
          </span>
          {dailyLossLimit != null && (
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              Daily Loss Limit
            </span>
          )}
        </div>
      </div>

      <div className="relative mt-4 h-64">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="#1e293b" />
            <XAxis dataKey="label" stroke="#64748b" fontSize={12} minTickGap={24} />
            <YAxis
              stroke="#64748b"
              fontSize={12}
              domain={[low - padding, high + padding]}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "#0f172a",
                border: "1px solid #1e293b",
                borderRadius: "8px",
                color: "#e2e8f0",
              }}
              labelStyle={{ color: "#e2e8f0", fontWeight: 600 }}
              itemStyle={{ color: "#cbd5e1" }}
              cursor={false}
            />
            {dailyLossLimit != null && (
              <ReferenceLine
                y={dailyLossLimit}
                stroke="#f59e0b"
                strokeDasharray="5 3"
                label={{
                  value: "Daily Loss Limit",
                  position: "insideTopRight",
                  fill: "#fbbf24",
                  fontSize: 10,
                }}
              />
            )}
            <Line
              type="monotone"
              dataKey="balance"
              stroke="#60a5fa"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, fill: "#93c5fd", stroke: "#0f172a", strokeWidth: 2 }}
            />
          </LineChart>
        </ResponsiveContainer>

        {dailyLossLimit != null && (
          <div className="pointer-events-none absolute left-3 top-3 rounded-lg border border-slate-700 bg-slate-950/90 px-3 py-2 text-xs backdrop-blur">
            <p className="text-slate-400">Balance</p>
            <p className="font-semibold text-white">
              {money(currentBalance, currency)}
            </p>
            <p className="mt-1 text-slate-400">Daily Loss Limit</p>
            <p className="font-semibold text-amber-400">
              {money(dailyLossLimit, currency)}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}