import type { Trade } from "./store";

const closedTrades = (trades: Trade[]) =>
  trades.filter((t) => t.status === "Closed" && t.pnl !== null);

const exitTime = (t: Trade) => t.exitDate ?? t.date;

export function calculateStats(trades: Trade[]) {
  const closed = closedTrades(trades);
  const wins = closed.filter((t) => (t.pnl ?? 0) > 0);
  const losses = closed.filter((t) => (t.pnl ?? 0) < 0);

  const grossProfit = wins.reduce((sum, t) => sum + (t.pnl ?? 0), 0);
  const grossLoss = Math.abs(losses.reduce((sum, t) => sum + (t.pnl ?? 0), 0));

  const winRate = closed.length ? (wins.length / closed.length) * 100 : 0;
  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : null;

  const rrValues = trades
    .map((t) => {
      const risk = Math.abs(t.entryPrice - t.stopLoss);
      const reward = Math.abs(t.takeProfit - t.entryPrice);
      return risk > 0 ? reward / risk : null;
    })
    .filter((n): n is number => n !== null);

  const avgRR = rrValues.length
    ? rrValues.reduce((a, b) => a + b, 0) / rrValues.length
    : null;

  return {
    totalTrades: trades.length,
    closedTrades: closed.length,
    winRate,
    netPnl: grossProfit - grossLoss,
    profitFactor,
    avgRR,
  };
}

export function averageWinLoss(trades: Trade[]) {
  const closed = closedTrades(trades);
  const wins = closed.filter((t) => (t.pnl ?? 0) > 0);
  const losses = closed.filter((t) => (t.pnl ?? 0) < 0);

  const avgWin = wins.length
    ? wins.reduce((sum, t) => sum + (t.pnl ?? 0), 0) / wins.length
    : null;

  const avgLoss = losses.length
    ? Math.abs(losses.reduce((sum, t) => sum + (t.pnl ?? 0), 0)) / losses.length
    : null;

  return { avgWin, avgLoss };
}

export function expectancy(trades: Trade[]) {
  const closed = closedTrades(trades);
  if (!closed.length) return null;
  return closed.reduce((sum, t) => sum + (t.pnl ?? 0), 0) / closed.length;
}

export function equityCurve(trades: Trade[], startingBalance: number) {
  const closed = closedTrades(trades).sort((a, b) =>
    exitTime(a).localeCompare(exitTime(b)),
  );

  let balance = startingBalance;
  const points = [{ label: "Start", balance }];

  closed.forEach((t) => {
    balance += t.pnl ?? 0;
    points.push({
      label: `${exitTime(t).slice(5)} ${t.instrument}`,
      balance: Number(balance.toFixed(2)),
    });
  });

  return points;
}

export function maxDrawdown(trades: Trade[], startingBalance: number) {
  const closed = closedTrades(trades).sort((a, b) =>
    exitTime(a).localeCompare(exitTime(b)),
  );

  let balance = startingBalance;
  let peak = startingBalance;
  let maxDD = 0;

  closed.forEach((t) => {
    balance += t.pnl ?? 0;
    if (balance > peak) peak = balance;
    const dd = peak > 0 ? ((peak - balance) / peak) * 100 : 0;
    if (dd > maxDD) maxDD = dd;
  });

  return maxDD;
}

export type BreakdownKey =
  | "instrument"
  | "session"
  | "timeframe"
  | "setup"
  | "direction"
  | "day";

export function breakdown(trades: Trade[], key: BreakdownKey) {
  const closed = closedTrades(trades);
  const map = new Map<string, { trades: number; wins: number; pnl: number }>();

  for (const t of closed) {
    let label: string;

    if (key === "instrument") label = t.instrument;
    else if (key === "session") label = t.session?.trim() || "Unknown";
    else if (key === "timeframe") label = t.timeframe?.trim() || "Unknown";
    else if (key === "setup") label = t.setup?.trim() || "Not specified";
    else if (key === "direction") label = t.direction;
    else
      label = new Date(`${t.date}T00:00:00`).toLocaleDateString("en-US", {
        weekday: "long",
      });

    const row = map.get(label) ?? { trades: 0, wins: 0, pnl: 0 };
    row.trades += 1;
    if ((t.pnl ?? 0) > 0) row.wins += 1;
    row.pnl += t.pnl ?? 0;
    map.set(label, row);
  }

  return [...map.entries()]
    .map(([label, row]) => ({
      label,
      trades: row.trades,
      winRate: (row.wins / row.trades) * 100,
      pnl: row.pnl,
    }))
    .sort((a, b) => b.pnl - a.pnl);
}

export function tradingBehaviour(trades: Trade[]) {
  const closed = closedTrades(trades);
  const sorted = [...closed].sort((a, b) =>
    exitTime(a).localeCompare(exitTime(b)),
  );

  // Trades per day
  const perDay = new Map<string, number>();
  sorted.forEach((t) => {
    perDay.set(t.date, (perDay.get(t.date) ?? 0) + 1);
  });

  const dayCounts = [...perDay.values()];
  const tradingDays = dayCounts.length;
  const avgPerDay = tradingDays
    ? dayCounts.reduce((a, b) => a + b, 0) / tradingDays
    : 0;
  const maxPerDay = tradingDays ? Math.max(...dayCounts) : 0;

  // Revenge trading: another trade on the same day after a loss
  let revengeCount = 0;
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const curr = sorted[i];
    if ((prev.pnl ?? 0) < 0 && curr.date === prev.date) {
      revengeCount += 1;
    }
  }

  // Plan compliance (all recorded trades)
  const broken = trades.filter((t) => !t.compliant).length;

  return { avgPerDay, maxPerDay, tradingDays, revengeCount, broken };
}
