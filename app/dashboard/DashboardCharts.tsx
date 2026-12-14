"use client";

import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import type { Trade } from "../store";

const PIE_COLORS = ["#22c55e", "#ef4444"];

const tooltipStyle = {
  backgroundColor: "#0f172a",
  border: "1px solid #1e293b",
  borderRadius: "8px",
  color: "#e2e8f0",
};

export function WinLossChart({ trades }: { trades: Trade[] }) {
  const closed = trades.filter((t) => t.status === "Closed" && t.pnl !== null);
  const wins = closed.filter((t) => (t.pnl ?? 0) > 0).length;
  const losses = closed.filter((t) => (t.pnl ?? 0) < 0).length;

  const data = [
    { name: "Wins", value: wins },
    { name: "Losses", value: losses },
  ];

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
      <h2 className="text-sm font-medium text-slate-300">
        Winning vs Losing Trades
      </h2>
      <div className="mt-4 h-56">
        {wins + losses === 0 ? (
          <p className="text-sm text-slate-500">No closed trades yet.</p>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={80}
                label={({ name, percent }) =>
                  `${name} ${((percent ?? 0) * 100).toFixed(0)}%`
                }
              >
                {data.map((entry, i) => (
                  <Cell
                    key={entry.name}
                    fill={PIE_COLORS[i % PIE_COLORS.length]}
                  />
                ))}
              </Pie>
              <Tooltip
                contentStyle={tooltipStyle}
                labelStyle={{ color: "#e2e8f0", fontWeight: 600 }}
                itemStyle={{ color: "#cbd5e1" }}
                cursor={false}
              />
            </PieChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}

export function MonthlyChart({ trades }: { trades: Trade[] }) {
  const closed = trades.filter((t) => t.status === "Closed" && t.pnl !== null);

  const monthMap: Record<string, number> = {};
  closed.forEach((t) => {
    const month = t.date.slice(0, 7); // e.g. "2025-05"
    monthMap[month] = (monthMap[month] ?? 0) + (t.pnl ?? 0);
  });

  const data = Object.entries(monthMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, pnl]) => ({
      month,
      pnl: Number(pnl.toFixed(2)),
    }));

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
      <h2 className="text-sm font-medium text-slate-300">
        Monthly Performance
      </h2>
      <div className="mt-4 h-56">
        {data.length === 0 ? (
          <p className="text-sm text-slate-500">No closed trades yet.</p>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data}>
              <CartesianGrid stroke="#1e293b" />
              <XAxis dataKey="month" stroke="#64748b" fontSize={12} />
              <YAxis stroke="#64748b" fontSize={12} />
              <Tooltip
                contentStyle={tooltipStyle}
                labelStyle={{ color: "#e2e8f0", fontWeight: 600 }}
                itemStyle={{ color: "#cbd5e1" }}
                cursor={false}
              />
              <Bar
                dataKey="pnl"
                fill="#60a5fa"
                radius={[4, 4, 0, 0]}
                activeBar={{ fill: "#93c5fd" }}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
