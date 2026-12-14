export type AIInsightSeverity = "good" | "warning" | "bad";

export type AIInsight = {
  title: string;
  detail: string;
  severity: AIInsightSeverity;
  evidence: string[];
  action?: string;
};

export type AIAnalysis = {
  summary: string;
  insights: AIInsight[];
  provider: string;
  model: string;
};

export type AIEvidence = {
  scope: "account" | "all";
  accountName: string;
  market: string;
  generatedAt: string;
  stats: {
    totalTrades: number;
    closedTrades: number;
    winRate: number;
    netPnl: number;
    profitFactor: number | null;
    avgWin: number | null;
    avgLoss: number | null;
    expectancy: number | null;
  };
  behaviour: {
    revengeCount: number;
    maxPerDay: number;
    avgPerDay: number;
    tradingDays: number;
  };
  compliance: {
    compliant: number;
    nonCompliant: number;
    rate: number;
    compliantPnl: number;
    nonCompliantPnl: number;
  };
  topSetups: {
    label: string;
    trades: number;
    winRate: number;
    netPnl: number;
  }[];
  topInstruments: {
    label: string;
    trades: number;
    winRate: number;
    netPnl: number;
  }[];
  recentTrades: {
    id: string;
    date: string;
    instrument: string;
    direction: string;
    setup?: string;
    pnl: number | null;
    compliant: boolean;
    mistakes?: string;
    explanation?: string;
  }[];
  journalEntries: {
    id: string;
    date: string;
    title: string;
    mistakes?: string;
    lessons?: string;
    emotion?: string;
    discipline?: number;
  }[];
  recommendations: {
    id: string;
    title: string;
    status: "accepted" | "rejected";
    outcome?: string | null;
    measuredAt?: string;
  }[];
};