import type { Trade } from "../store";
import type {
  BacktestSession,
  BacktestStats,
  BacktestTrade,
} from "./types";

function average(values: number[]): number | null {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}

export function calculateBacktestStats(trades: BacktestTrade[]): BacktestStats {
  const sorted = [...trades].sort((a, b) => a.tradedAt.localeCompare(b.tradedAt));
  const wins = sorted.filter((trade) => trade.pnlR > 0);
  const losses = sorted.filter((trade) => trade.pnlR < 0);
  const breakeven = sorted.filter((trade) => trade.pnlR === 0);

  const grossWins = wins.reduce((sum, trade) => sum + trade.pnlR, 0);
  const grossLosses = Math.abs(losses.reduce((sum, trade) => sum + trade.pnlR, 0));

  let balance = 0;
  let peak = 0;
  let maxDrawdown = 0;
  let winStreak = 0;
  let lossStreak = 0;
  let longestWinStreak = 0;
  let longestLossStreak = 0;

  for (const trade of sorted) {
    balance += trade.pnlR;
    peak = Math.max(peak, balance);
    maxDrawdown = Math.max(maxDrawdown, peak - balance);

    if (trade.pnlR > 0) {
      winStreak += 1;
      lossStreak = 0;
      longestWinStreak = Math.max(longestWinStreak, winStreak);
    } else if (trade.pnlR < 0) {
      lossStreak += 1;
      winStreak = 0;
      longestLossStreak = Math.max(longestLossStreak, lossStreak);
    } else {
      winStreak = 0;
      lossStreak = 0;
    }
  }

  return {
    totalTrades: sorted.length,
    wins: wins.length,
    losses: losses.length,
    breakeven: breakeven.length,
    winRate: sorted.length ? (wins.length / sorted.length) * 100 : 0,
    profitFactor:
      grossLosses > 0 ? grossWins / grossLosses : grossWins > 0 ? null : null,
    avgRR: average(sorted.map((trade) => trade.riskReward)),
    expectancy: average(sorted.map((trade) => trade.pnlR)),
    maxDrawdownR: maxDrawdown,
    longestWinStreak,
    longestLossStreak,
    modelFollowedRate: sorted.length
      ? (sorted.filter((trade) => trade.modelFollowed).length / sorted.length) * 100
      : 0,
  };
}

export type LiveStats = {
  totalTrades: number;
  wins: number;
  losses: number;
  winRate: number;
  profitFactor: number | null;
  avgRR: number | null;
  avgR: number | null;
  expectancy: number | null;
  compliance: number;
};

export function buildBacktestTradeValues(
  direction: "Buy" | "Sell",
  entryPrice: number,
  stopLoss: number,
  takeProfit: number,
  exitPrice: number,
) {
  const risk = Math.abs(entryPrice - stopLoss);
  if (risk <= 0) throw new Error("Stop loss must differ from entry price.");

  const plannedReward = Math.abs(takeProfit - entryPrice);
  const realized =
    direction === "Buy"
      ? (exitPrice - entryPrice) / risk
      : (entryPrice - exitPrice) / risk;

  return {
    riskReward: plannedReward / risk,
    pnlR: realized,
    outcome: realized > 0 ? "Win" : realized < 0 ? "Loss" : "Break Even",
  } as const;
}

export function calculateLiveStats(trades: Trade[]): LiveStats {
  const closed = trades.filter(
    (trade) => trade.status === "Closed" && trade.exitPrice !== null,
  );
  const wins = closed.filter((trade) => (trade.pnl ?? 0) > 0);
  const losses = closed.filter((trade) => (trade.pnl ?? 0) < 0);

  const grossWins = wins.reduce((sum, trade) => sum + (trade.pnl ?? 0), 0);
  const grossLosses = Math.abs(
    losses.reduce((sum, trade) => sum + (trade.pnl ?? 0), 0),
  );

  const rrValues = closed
    .map((trade) => {
      const risk = Math.abs(trade.entryPrice - trade.stopLoss);
      const reward = Math.abs(trade.takeProfit - trade.entryPrice);
      return risk > 0 ? reward / risk : null;
    })
    .filter((value): value is number => value !== null);

  const rValues = closed
    .map((trade) => {
      const risk = Math.abs(trade.entryPrice - trade.stopLoss);
      if (risk <= 0 || trade.exitPrice === null) return null;
      const gross =
        trade.direction === "BUY"
          ? trade.exitPrice - trade.entryPrice
          : trade.entryPrice - trade.exitPrice;
      return gross / risk;
    })
    .filter((value): value is number => value !== null);

  const netPnl = closed.reduce((sum, trade) => sum + (trade.pnl ?? 0), 0);

  return {
    totalTrades: closed.length,
    wins: wins.length,
    losses: losses.length,
    winRate: closed.length ? (wins.length / closed.length) * 100 : 0,
    profitFactor: grossLosses > 0 ? grossWins / grossLosses : null,
    avgRR: average(rrValues),
    avgR: average(rValues),
    expectancy: closed.length ? netPnl / closed.length : null,
    compliance: closed.length
      ? (closed.filter((trade) => trade.compliant).length / closed.length) * 100
      : 0,
  };
}

export function compareModels(
  sessions: BacktestSession[],
  tradesBySession: Record<string, BacktestTrade[]>,
) {
  const grouped = new Map<string, BacktestTrade[]>();

  for (const session of sessions) {
    for (const trade of tradesBySession[session.id] ?? []) {
      const current = grouped.get(session.model) ?? [];
      current.push(trade);
      grouped.set(session.model, current);
    }
  }

  return Array.from(grouped.entries())
    .map(([model, trades]) => ({
      model,
      ...calculateBacktestStats(trades),
    }))
    .sort((a, b) => b.totalTrades - a.totalTrades);
}