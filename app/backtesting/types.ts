export type BacktestSession = {
  id: string;
  name: string;
  strategy: string;
  instrument: string;
  timeframe: string;
  startDate: string | null;
  endDate: string | null;
  model: string;
  plannedTrades: number;
  notes: string | null;
  reviewWorked: string | null;
  reviewFailed: string | null;
  reviewBest: string | null;
  reviewPatterns: string | null;
  reviewImprovements: string | null;
  createdAt: string;
};

export type BacktestTrade = {
  id: string;
  sessionId: string;
  instrument: string;
  direction: "Buy" | "Sell";
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  exitPrice: number;
  riskReward: number;
  pnlR: number;
  outcome: "Win" | "Loss" | "Break Even";
  reason: string | null;
  modelFollowed: boolean;
  entryScreenshot: string | null;
  exitScreenshot: string | null;
  tradedAt: string;
};

export type BacktestStats = {
  totalTrades: number;
  wins: number;
  losses: number;
  breakeven: number;
  winRate: number;
  profitFactor: number | null;
  avgRR: number | null;
  expectancy: number | null;
  maxDrawdownR: number;
  longestWinStreak: number;
  longestLossStreak: number;
  modelFollowedRate: number;
};