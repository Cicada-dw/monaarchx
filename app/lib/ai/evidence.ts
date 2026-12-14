import type { AIEvidence } from "./types";

export type EvidenceAccount = {
  id: string;
  name: string;
  type: string;
  broker: string;
  market?: string | null;
  number?: string | null;
  initial: number;
  balance: number;
};

export type EvidenceTrade = {
  id: string;
  accountId: string;
  instrument: string;
  direction: string;
  setup?: string | null;
  session?: string | null;
  timeframe?: string | null;
  pnl: number | null;
  status: string;
  compliant: boolean;
  date: string;
  exitDate?: string | null;
  mistakes?: string | null;
  explanation?: string | null;
};

export type EvidenceJournalEntry = {
  id: string;
  date: string;
  title: string;
  mistakes?: string | null;
  lessons?: string | null;
  emotion?: string | null;
  discipline?: number | null;
};

export type EvidenceRecommendation = {
  id: string;
  title: string;
  status: "accepted" | "rejected";
  outcome?: string | null;
  measuredAt?: string | null;
};

export type BuildEvidenceInput = {
  accounts: EvidenceAccount[];
  trades: EvidenceTrade[];
  journal: EvidenceJournalEntry[];
  recommendations: EvidenceRecommendation[];
  accountId: string | null;
  scope: "account" | "all";
  market?: string | null;
};

const round = (value: number, digits = 2) => Number(value.toFixed(digits));

const sum = (values: number[]) => values.reduce((sum, value) => sum + value, 0);

function aggregate(
  trades: EvidenceTrade[],
  key: "setup" | "instrument",
) {
  const map = new Map<
    string,
    { trades: number; wins: number; pnl: number }
  >();

  for (const trade of trades) {
    const label =
      key === "setup"
        ? trade.setup?.trim() || "Not specified"
        : trade.instrument;

    const row = map.get(label) ?? { trades: 0, wins: 0, pnl: 0 };
    row.trades += 1;
    if ((trade.pnl ?? 0) > 0) row.wins += 1;
    row.pnl += trade.pnl ?? 0;
    map.set(label, row);
  }

  return [...map.entries()]
    .map(([label, row]) => ({
      label,
      trades: row.trades,
      winRate: (row.wins / row.trades) * 100,
      netPnl: round(row.pnl),
    }))
    .sort((a, b) => b.netPnl - a.netPnl);
}

export function buildEvidence(input: BuildEvidenceInput): AIEvidence | null {
  const { accounts, trades, journal, recommendations, accountId, scope, market } =
    input;

  const account =
    scope === "account" ? accounts.find((item) => item.id === accountId) : null;

  if (scope === "account" && !account) return null;

  const scopedTrades = trades.filter((trade) =>
    scope === "all" ? true : trade.accountId === accountId,
  );

  const closed = scopedTrades.filter(
    (trade) => trade.status === "Closed" && trade.pnl !== null,
  );

  const wins = closed.filter((trade) => (trade.pnl ?? 0) > 0);
  const losses = closed.filter((trade) => (trade.pnl ?? 0) < 0);

  const grossProfit = sum(wins.map((trade) => trade.pnl ?? 0));
  const grossLoss = Math.abs(sum(losses.map((trade) => trade.pnl ?? 0)));
  const netPnl = grossProfit - grossLoss;

  const winRate = closed.length ? (wins.length / closed.length) * 100 : 0;
  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : null;

  const avgWin = wins.length ? grossProfit / wins.length : null;
  const avgLoss = losses.length ? grossLoss / losses.length : null;
  const expectancy = closed.length ? netPnl / closed.length : null;

  const sorted = [...closed].sort((a, b) =>
    (a.exitDate ?? a.date).localeCompare(b.exitDate ?? b.date),
  );

  const perDay = new Map<string, number>();
  for (const trade of sorted) {
    const day = trade.date;
    perDay.set(day, (perDay.get(day) ?? 0) + 1);
  }

  const dayCounts = [...perDay.values()];
  const tradingDays = dayCounts.length;
  const maxPerDay = tradingDays ? Math.max(...dayCounts) : 0;
  const avgPerDay = tradingDays
    ? dayCounts.reduce((sum, value) => sum + value, 0) / tradingDays
    : 0;

  let revengeCount = 0;
  for (let index = 1; index < sorted.length; index += 1) {
    const previous = sorted[index - 1];
    const current = sorted[index];
    if ((previous.pnl ?? 0) < 0 && current.date === previous.date) {
      revengeCount += 1;
    }
  }

  const compliant = closed.filter((trade) => trade.compliant);
  const nonCompliant = closed.filter((trade) => !trade.compliant);
  const compliantPnl = sum(compliant.map((trade) => trade.pnl ?? 0));
  const nonCompliantPnl = sum(nonCompliant.map((trade) => trade.pnl ?? 0));

  return {
    scope,
    accountName: account?.name ?? "All accounts",
    market: account?.market ?? market ?? "Unknown",
    generatedAt: new Date().toISOString(),
    stats: {
      totalTrades: scopedTrades.length,
      closedTrades: closed.length,
      winRate: round(winRate),
      netPnl: round(netPnl),
      profitFactor: profitFactor === null ? null : round(profitFactor),
      avgWin: avgWin === null ? null : round(avgWin),
      avgLoss: avgLoss === null ? null : round(avgLoss),
      expectancy: expectancy === null ? null : round(expectancy),
    },
    behaviour: {
      revengeCount,
      maxPerDay,
      avgPerDay: round(avgPerDay, 1),
      tradingDays,
    },
    compliance: {
      compliant: compliant.length,
      nonCompliant: nonCompliant.length,
      rate: round(closed.length ? (compliant.length / closed.length) * 100 : 0),
      compliantPnl: round(compliantPnl),
      nonCompliantPnl: round(nonCompliantPnl),
    },
    topSetups: aggregate(closed, "setup").slice(0, 5),
    topInstruments: aggregate(closed, "instrument").slice(0, 5),
    recentTrades: scopedTrades
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 20)
      .map((trade) => ({
        id: trade.id,
        date: trade.date,
        instrument: trade.instrument,
        direction: trade.direction,
        setup: trade.setup ?? undefined,
        pnl: trade.pnl,
        compliant: trade.compliant,
        mistakes: trade.mistakes ?? undefined,
        explanation: trade.explanation ?? undefined,
      })),
    journalEntries: journal
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 20)
      .map((entry) => ({
        id: entry.id,
        date: entry.date,
        title: entry.title,
        mistakes: entry.mistakes ?? undefined,
        lessons: entry.lessons ?? undefined,
        emotion: entry.emotion ?? undefined,
        discipline: entry.discipline ?? undefined,
      })),
    recommendations: recommendations.slice(0, 20).map((recommendation) => ({
      id: recommendation.id,
      title: recommendation.title,
      status: recommendation.status,
      outcome: recommendation.outcome ?? null,
      measuredAt: recommendation.measuredAt ?? undefined,
    })),
  };
}