import type { Account, JournalEntry, Trade } from "../../store";
import {
  averageWinLoss,
  calculateStats,
  expectancy,
  maxDrawdown,
  tradingBehaviour,
} from "../../stats";

export type CoachScope = "account" | "all";
export type Severity = "good" | "warning" | "bad";
export type CoachCategory =
  | "performance"
  | "weakness"
  | "strategy"
  | "behavior"
  | "risk"
  | "recommendation";
export type SampleSize = "small" | "moderate" | "strong";

export type CoachBaseline = {
  trades: number;
  winRate: number;
  expectancy: number;
  profitFactor: number | null;
};

export type CoachRecommendation = {
  id: string;
  scope: CoachScope;
  accountId: string | null;
  category: CoachCategory;
  severity: Severity;
  title: string;
  detail: string;
  evidence: string[];
  expectedImpact: string;
  baseline: CoachBaseline;
  createdAt: string;
  resolvedAt?: string;
  status: "tracked" | "dismissed" | "applied";
};

export type GroupStat = {
  key: string;
  label: string;
  trades: number;
  wins: number;
  losses: number;
  winRate: number;
  netPnl: number;
  profitFactor: number | null;
  expectancy: number;
  avgRR: number | null;
  sampleSize: SampleSize;
};

export type AccountCoachAnalysis = {
  account: Account;
  trades: Trade[];
  closed: Trade[];
  journal: JournalEntry[];
  stats: ReturnType<typeof calculateStats>;
  avgWin: number | null;
  avgLoss: number | null;
  exp: number | null;
  maxDD: number;
  behaviour: ReturnType<typeof tradingBehaviour>;
  strategies: GroupStat[];
  bySession: GroupStat[];
  byInstrument: GroupStat[];
  byTimeframe: GroupStat[];
  bestSetup: GroupStat | null;
  worstSetup: GroupStat | null;
  bestSession: GroupStat | null;
  worstSession: GroupStat | null;
  bestInstrument: GroupStat | null;
  worstInstrument: GroupStat | null;
  journalMistakes: string[];
  journalLessons: string[];
  avgDiscipline: number | null;
  disciplineCount: number;
  lowDisciplineEntries: number;
  topEmotion: { label: string; count: number } | null;
  highRiskTrades: Trade[];
  brokenTrades: Trade[];
  complianceRate: number;
  revengeEvidence: string[];
  busiestDays: { date: string; count: number }[];
  recommendations: CoachRecommendation[];
};

export type CrossAccountStrategy = {
  key: string;
  label: string;
  accounts: number;
  trades: number;
  netPnl: number;
  accountResults: {
    accountId: string;
    account: string;
    trades: number;
    winRate: number;
    netPnl: number;
  }[];
  repeated: boolean;
};

export type AllCoachAnalysis = {
  accounts: Account[];
  accountAnalyses: AccountCoachAnalysis[];
  closed: Trade[];
  journal: JournalEntry[];
  marketGroups: {
    market: string;
    accounts: Account[];
    analyses: AccountCoachAnalysis[];
    trades: number;
    netPnl: number;
  }[];
  crossStrategies: CrossAccountStrategy[];
  comparison: { account: Account; analysis: AccountCoachAnalysis }[];
  bestAccount: { account: Account; analysis: AccountCoachAnalysis } | null;
  worstAccount: { account: Account; analysis: AccountCoachAnalysis } | null;
  recommendations: CoachRecommendation[];
  summary: string[];
  totalClosed: number;
  totalNetPnl: number;
  behaviorAccounts: number;
  repeatedSetupCount: number;
};

const closedTrades = (trades: Trade[]) =>
  trades.filter((t) => t.status === "Closed" && t.pnl !== null);

const money = (n: number, currency: string) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(n);

const sampleSize = (trades: number): SampleSize =>
  trades < 10 ? "small" : trades < 20 ? "moderate" : "strong";

const profitFactor = (trades: Trade[]) => {
  const grossProfit = trades
    .filter((t) => (t.pnl ?? 0) > 0)
    .reduce((sum, t) => sum + (t.pnl ?? 0), 0);
  const grossLoss = Math.abs(
    trades
      .filter((t) => (t.pnl ?? 0) < 0)
      .reduce((sum, t) => sum + (t.pnl ?? 0), 0),
  );
  return grossLoss > 0 ? grossProfit / grossLoss : null;
};

const avgRR = (trades: Trade[]) => {
  const values = trades
    .map((t) => {
      const risk = Math.abs(t.entryPrice - t.stopLoss);
      const reward = Math.abs(t.takeProfit - t.entryPrice);
      return risk > 0 ? reward / risk : null;
    })
    .filter((n): n is number => n !== null);
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
};

const groupLabel = (trade: Trade, key: string) => {
  switch (key) {
    case "instrument":
      return trade.instrument;
    case "session":
      return trade.session?.trim() || "Unknown";
    case "timeframe":
      return trade.timeframe?.trim() || "Unknown";
    case "setup":
      return trade.setup?.trim() || "Unspecified";
    case "direction":
      return trade.direction;
    case "day":
      return new Date(`${trade.date}T00:00:00`).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });
    default:
      return trade.instrument;
  }
};

const groupStats = (
  trades: Trade[],
  key: "setup" | "session" | "instrument" | "timeframe" | "direction" | "day",
): GroupStat[] => {
  const map = new Map<string, Trade[]>();

  for (const trade of closedTrades(trades)) {
    const label = groupLabel(trade, key);
    const rows = map.get(label) ?? [];
    rows.push(trade);
    map.set(label, rows);
  }

  return [...map.entries()]
    .map(([label, rows]) => {
      const wins = rows.filter((t) => (t.pnl ?? 0) > 0).length;
      const losses = rows.filter((t) => (t.pnl ?? 0) < 0).length;
      const netPnl = rows.reduce((sum, t) => sum + (t.pnl ?? 0), 0);
      return {
        key: label,
        label,
        trades: rows.length,
        wins,
        losses,
        winRate: rows.length ? (wins / rows.length) * 100 : 0,
        netPnl,
        profitFactor: profitFactor(rows),
        expectancy: rows.length ? netPnl / rows.length : 0,
        avgRR: avgRR(rows),
        sampleSize: sampleSize(rows.length),
      };
    })
    .sort((a, b) => b.trades - a.trades || b.netPnl - a.netPnl);
};

const bestWorst = (
  rows: GroupStat[],
  minTrades = 2,
): { best: GroupStat | null; worst: GroupStat | null } => {
  const eligible = rows.filter((row) => row.trades >= minTrades);
  if (eligible.length === 0) return { best: null, worst: null };
  const best = eligible.reduce((a, b) => (b.netPnl > a.netPnl ? b : a));
  const worst = eligible.reduce((a, b) => (b.netPnl < a.netPnl ? b : a));
  return { best, worst };
};

const journalForAccount = (
  account: Account,
  trades: Trade[],
  journal: JournalEntry[],
): JournalEntry[] => {
  const ids = new Set(trades.filter((t) => t.accountId === account.id).map((t) => t.id));
  return journal.filter(
    (entry) =>
      (entry.tradeId ? ids.has(entry.tradeId) : entry.market === account.market),
  );
};

const tradeLine = (trade: Trade, currency: string) => {
  const pnl =
    trade.pnl === null
      ? "open"
      : `${trade.pnl >= 0 ? "+" : ""}${money(trade.pnl, currency)}`;
  return `${trade.date} · ${trade.instrument} ${trade.direction} · ${pnl}`;
};

const revengeEvidenceFor = (closed: Trade[]) => {
  const sorted = [...closed].sort((a, b) =>
    (a.exitDate ?? a.date).localeCompare(b.exitDate ?? b.date),
  );
  const evidence: string[] = [];
  for (let i = 1; i < sorted.length; i += 1) {
    const prev = sorted[i - 1];
    const curr = sorted[i];
    if ((prev.pnl ?? 0) < 0 && curr.date === prev.date) {
      evidence.push(`${prev.date} · ${prev.instrument} → ${curr.instrument}`);
    }
  }
  return evidence;
};

const busiestDaysFor = (closed: Trade[]) => {
  const perDay = new Map<string, number>();
  for (const trade of closed) {
    perDay.set(trade.date, (perDay.get(trade.date) ?? 0) + 1);
  }
  return [...perDay.entries()]
    .map(([date, count]) => ({ date, count }))
    .sort((a, b) => b.count - a.count || a.date.localeCompare(b.date))
    .slice(0, 5);
};

type NewRecommendation = {
  key: string;
  category: CoachCategory;
  severity: Severity;
  title: string;
  detail: string;
  evidence: string[];
  expectedImpact: string;
};

export function analyzeAccount(
  account: Account,
  allTrades: Trade[],
  allJournal: JournalEntry[],
): AccountCoachAnalysis {
  const trades = allTrades.filter((trade) => trade.accountId === account.id);
  const closed = closedTrades(trades);
  const journal = journalForAccount(account, trades, allJournal);

  const stats = calculateStats(closed);
  const { avgWin, avgLoss } = averageWinLoss(closed);
  const exp = expectancy(closed);
  const maxDD = maxDrawdown(closed, account.initial);
  const behaviour = tradingBehaviour(trades);

  const strategies = groupStats(trades, "setup");
  const bySession = groupStats(trades, "session");
  const byInstrument = groupStats(trades, "instrument");
  const byTimeframe = groupStats(trades, "timeframe");

  const bestSetup = bestWorst(strategies, 2).best;
  const worstSetup = bestWorst(strategies, 2).worst;
  const bestSession = bestWorst(bySession, 2).best;
  const worstSession = bestWorst(bySession, 2).worst;
  const bestInstrument = bestWorst(byInstrument, 2).best;
  const worstInstrument = bestWorst(byInstrument, 2).worst;

  const journalMistakes = journal
    .filter((entry) => entry.mistakes && entry.mistakes.trim().length > 3)
    .map((entry) => entry.mistakes!.trim());
  const journalLessons = journal
    .filter((entry) => entry.lessons && entry.lessons.trim().length > 3)
    .map((entry) => entry.lessons!.trim());

  const disciplineValues = journal
    .map((entry) => entry.discipline)
    .filter((value): value is number => typeof value === "number");
  const avgDiscipline = disciplineValues.length
    ? disciplineValues.reduce((sum, value) => sum + value, 0) / disciplineValues.length
    : null;
  const lowDisciplineEntries = disciplineValues.filter((value) => value < 6).length;

  const emotionCounts = new Map<string, number>();
  for (const entry of journal) {
    if (entry.emotion) {
      emotionCounts.set(entry.emotion, (emotionCounts.get(entry.emotion) ?? 0) + 1);
    }
  }
  const topEmotionEntry = [...emotionCounts.entries()].sort(
    (a, b) => b[1] - a[1],
  )[0];
  const topEmotion = topEmotionEntry
    ? { label: topEmotionEntry[0], count: topEmotionEntry[1] }
    : null;

  const highRiskTrades = closed.filter((trade) => trade.riskPct > 1);
  const brokenTrades = closed.filter((trade) => !trade.compliant);
  const complianceRate = closed.length
    ? ((closed.length - brokenTrades.length) / closed.length) * 100
    : 0;

  const revengeEvidence = revengeEvidenceFor(closed);
  const busiestDays = busiestDaysFor(closed);

  const recs: CoachRecommendation[] = [];
  const push = (rec: NewRecommendation) => {
    recs.push({
      id: `coach:v1:account:${account.id}:${rec.key}`,
      scope: "account",
      accountId: account.id,
      category: rec.category,
      severity: rec.severity,
      title: rec.title,
      detail: rec.detail,
      evidence: rec.evidence,
      expectedImpact: rec.expectedImpact,
      baseline: {
        trades: closed.length,
        winRate: stats.winRate,
        expectancy: exp ?? 0,
        profitFactor: stats.profitFactor,
      },
      createdAt: new Date().toISOString().slice(0, 10),
      status: "tracked",
    });
  };

  const brokenLosses = closed.filter(
    (trade) => !trade.compliant && (trade.pnl ?? 0) < 0,
  );
  if (brokenLosses.length > 0) {
    const loss = Math.abs(
      brokenLosses.reduce((sum, trade) => sum + (trade.pnl ?? 0), 0),
    );
    const compliantPnl = closed
      .filter((trade) => trade.compliant)
      .reduce((sum, trade) => sum + (trade.pnl ?? 0), 0);
    push({
      key: "broken-plan",
      category: "weakness",
      severity: "bad",
      title: "Enforce a pre-entry checklist",
      detail: `${brokenLosses.length} plan-breaking trade(s) lost ${money(
        loss,
        account.currency,
      )}; compliant trades netted ${money(compliantPnl, account.currency)}.`,
      evidence: brokenLosses.slice(0, 3).map((trade) =>
        tradeLine(trade, account.currency),
      ),
      expectedImpact:
        "Zero plan-breaking trades is the first target; the checklist should enforce your entry conditions before size is considered.",
    });
  }

  if (revengeEvidence.length > 0) {
    push({
      key: "revenge",
      category: "behavior",
      severity: "bad",
      title: "Add a mandatory cooldown after a loss",
      detail: `${revengeEvidence.length} same-day re-entrant trade(s) followed a loss.`,
      evidence: revengeEvidence.slice(0, 4),
      expectedImpact:
        "A cooldown and a two-loss daily stop reduce emotional re-entries; the exact minutes should fit your plan.",
    });
  }

  if (behaviour.maxPerDay > 3) {
    push({
      key: "overtrading",
      category: "behavior",
      severity: "warning",
      title: "Cap your daily trade count",
      detail: `Busiest day: ${behaviour.maxPerDay} closed trades; average ${behaviour.avgPerDay.toFixed(
        1,
      )}/day over ${behaviour.tradingDays} days.`,
      evidence: busiestDays.slice(0, 3).map(
        (day) => `${day.date}: ${day.count} trades`,
      ),
      expectedImpact:
        "Fewer low-quality entries; set a daily cap that fits your plan and stop after it.",
    });
  }

  if (highRiskTrades.length > 0) {
    const combinedRisk = highRiskTrades.reduce(
      (sum, trade) => sum + trade.riskPct,
      0,
    );
    push({
      key: "high-risk",
      category: "risk",
      severity: "warning",
      title: "Cap risk per trade",
      detail: `${highRiskTrades.length} closed trade(s) exceeded 1% risk; combined risk ${combinedRisk.toFixed(
        1,
      )}% of the account.`,
      evidence: highRiskTrades.slice(0, 3).map(
        (trade) => `${trade.date} · ${trade.instrument} · ${trade.riskPct}% risk`,
      ),
      expectedImpact:
        "Sizing discipline; align per-trade risk with your plan and avoid averaging into a loss.",
    });
  }

  if (worstSetup && worstSetup.trades >= 3 && worstSetup.netPnl < 0) {
    push({
      key: "worst-setup",
      category: "strategy",
      severity: "bad",
      title: "Review or pause the weakest setup",
      detail: `${worstSetup.label}: ${worstSetup.trades} trades, ${worstSetup.winRate.toFixed(
        0,
      )}% win rate, ${money(worstSetup.netPnl, account.currency)} net.`,
      evidence: [
        `${worstSetup.trades} closed trades`,
        `${worstSetup.winRate.toFixed(0)}% win rate`,
        `${money(worstSetup.netPnl, account.currency)} net`,
      ],
      expectedImpact:
        "Pause the setup until it has a positive expectancy over a larger sample, or rewrite the entry rules.",
    });
  }

  if (bestSetup && bestSetup.trades >= 3 && bestSetup.netPnl > 0) {
    push({
      key: "best-setup",
      category: "strategy",
      severity: "good",
      title: "Scale the setup that works",
      detail: `${bestSetup.label}: ${bestSetup.trades} trades, ${bestSetup.winRate.toFixed(
        0,
      )}% win rate, ${money(bestSetup.netPnl, account.currency)} net.`,
      evidence: [
        `${bestSetup.trades} closed trades`,
        `${bestSetup.winRate.toFixed(0)}% win rate`,
        `${money(bestSetup.netPnl, account.currency)} net`,
      ],
      expectedImpact:
        "Keep the rules and consider a modest size increase within your risk limits; do not change the setup mid-sample.",
    });
  }

  if (
    bestSession &&
    worstSession &&
    bestSession.label !== worstSession.label &&
    bestSession.trades >= 3 &&
    worstSession.trades >= 3 &&
    bestSession.netPnl > 0 &&
    worstSession.netPnl < 0
  ) {
    push({
      key: "session-edge",
      category: "strategy",
      severity: "warning",
      title: "Trade your best session, stop leaking in the worst",
      detail: `${bestSession.label}: ${money(
        bestSession.netPnl,
        account.currency,
      )} across ${bestSession.trades} trades; ${worstSession.label}: ${money(
        worstSession.netPnl,
        account.currency,
      )} across ${worstSession.trades}.`,
      evidence: [
        `${bestSession.label}: ${bestSession.trades} trades, ${money(bestSession.netPnl, account.currency)}`,
        `${worstSession.label}: ${worstSession.trades} trades, ${money(worstSession.netPnl, account.currency)}`,
      ],
      expectedImpact:
        "Restrict new entries to the strongest session while you review the weakest; do not assume the session is the cause without checking the setups.",
    });
  }

  if (journalMistakes.length >= 3) {
    push({
      key: "journal-mistakes",
      category: "weakness",
      severity: "warning",
      title: "Turn recurring journal mistakes into a checklist",
      detail: `${journalMistakes.length} journal entries recorded a mistake. Examples: ${journalMistakes
        .slice(0, 2)
        .map((mistake) => `"${mistake.slice(0, 60)}"`)
        .join("; ")}.`,
      evidence: journalMistakes.slice(0, 3),
      expectedImpact:
        "Fewer repeated execution errors; the checklist makes the fix explicit before entry.",
    });
  }

  if (avgDiscipline !== null && avgDiscipline < 6) {
    push({
      key: "discipline",
      category: "behavior",
      severity: "warning",
      title: "Add a pre-trade discipline check",
      detail: `Average discipline is ${avgDiscipline.toFixed(
        1,
      )} across ${disciplineValues.length} journal entries; ${lowDisciplineEntries} scored below 6.`,
      evidence: [
        `Average discipline ${avgDiscipline.toFixed(1)}/10`,
        `${lowDisciplineEntries} entries below 6`,
      ],
      expectedImpact:
        "A pre-trade pause and smaller size on low-discipline days; review the pattern weekly.",
    });
  }

  if (brokenTrades.length === 0 && closed.length > 0) {
    push({
      key: "compliance",
      category: "behavior",
      severity: "good",
      title: "Protect your compliance streak",
      detail: `All ${closed.length} closed trades followed your plan.`,
      evidence: [`${closed.length} closed trades, all compliant`],
      expectedImpact:
        "Maintain the rules before increasing size; compliance is the foundation for a larger sample.",
    });
  }

  if (
    closed.length >= 5 &&
    stats.winRate < 40 &&
    stats.profitFactor !== null &&
    stats.profitFactor > 1.5 &&
    (exp ?? 0) > 0
  ) {
    push({
      key: "payout-edge",
      category: "performance",
      severity: "good",
      title: "Your edge is in payout, not hit rate",
      detail: `Win rate is ${stats.winRate.toFixed(
        0,
      )}% with a profit factor of ${stats.profitFactor.toFixed(
        2,
      )}; the few winners are carrying the account.`,
      evidence: [
        `${stats.winRate.toFixed(0)}% win rate`,
        `PF ${stats.profitFactor.toFixed(2)}`,
        `${money(exp ?? 0, account.currency)} expectancy`,
      ],
      expectedImpact:
        "Protect the large winners; don't cut R:R to chase more wins.",
    });
  }

  if (
    closed.length >= 5 &&
    stats.winRate > 60 &&
    (stats.profitFactor === null || stats.profitFactor < 1.2) &&
    (exp ?? 0) > 0
  ) {
    push({
      key: "hit-rate",
      category: "performance",
      severity: "warning",
      title: "High hit rate, small payoff",
      detail: `Win rate is ${stats.winRate.toFixed(
        0,
      )}% but the profit factor is ${
        stats.profitFactor === null ? "—" : stats.profitFactor.toFixed(2)
      }; average wins may be too small.`,
      evidence: [
        `${stats.winRate.toFixed(0)}% win rate`,
        `PF ${
          stats.profitFactor === null ? "—" : stats.profitFactor.toFixed(2)
        }`,
        `${money(exp ?? 0, account.currency)} expectancy`,
      ],
      expectedImpact:
        "Check average win vs average loss and your R:R; a few larger winners may be needed.",
    });
  }

  const severityRank: Record<Severity, number> = {
    bad: 0,
    warning: 1,
    good: 2,
  };

  return {
    account,
    trades,
    closed,
    journal,
    stats,
    avgWin,
    avgLoss,
    exp,
    maxDD,
    behaviour,
    strategies,
    bySession,
    byInstrument,
    byTimeframe,
    bestSetup,
    worstSetup,
    bestSession,
    worstSession,
    bestInstrument,
    worstInstrument,
    journalMistakes,
    journalLessons,
    avgDiscipline,
    disciplineCount: disciplineValues.length,
    lowDisciplineEntries,
    topEmotion,
    highRiskTrades,
    brokenTrades,
    complianceRate,
    revengeEvidence,
    busiestDays,
    recommendations: recs.sort(
      (a, b) => severityRank[a.severity] - severityRank[b.severity],
    ),
  };
}

function buildCrossStrategies(
  closed: Trade[],
  accountAnalyses: AccountCoachAnalysis[],
): CrossAccountStrategy[] {
  const map = new Map<
    string,
    { trades: Trade[]; accountIds: Set<string> }
  >();

  for (const trade of closedTrades(closed)) {
    const label = trade.setup?.trim() || "Unspecified";
    const entry = map.get(label) ?? { trades: [], accountIds: new Set<string>() };
    entry.trades.push(trade);
    entry.accountIds.add(trade.accountId);
    map.set(label, entry);
  }

  return [...map.entries()]
    .map(([label, entry]) => {
      const accountResults = accountAnalyses
        .map((analysis) => {
          const rows = entry.trades.filter(
            (trade) => trade.accountId === analysis.account.id,
          );
          if (rows.length === 0) return null;
          const wins = rows.filter((trade) => (trade.pnl ?? 0) > 0).length;
          const netPnl = rows.reduce(
            (sum, trade) => sum + (trade.pnl ?? 0),
            0,
          );
          return {
            accountId: analysis.account.id,
            account: analysis.account.name,
            trades: rows.length,
            winRate: (wins / rows.length) * 100,
            netPnl,
          };
        })
        .filter((result): result is NonNullable<typeof result> => result !== null);

      return {
        key: label,
        label,
        accounts: entry.accountIds.size,
        trades: entry.trades.length,
        netPnl: entry.trades.reduce(
          (sum, trade) => sum + (trade.pnl ?? 0),
          0,
        ),
        accountResults,
        repeated: entry.accountIds.size >= 2,
      };
    })
    .sort(
      (a, b) => b.trades - a.trades || b.netPnl - a.netPnl,
    );
}

function buildAllRecommendations(input: {
  accountAnalyses: AccountCoachAnalysis[];
  crossStrategies: CrossAccountStrategy[];
  closed: Trade[];
  journal: JournalEntry[];
  best: AccountCoachAnalysis | null;
  worst: AccountCoachAnalysis | null;
}): CoachRecommendation[] {
  const { accountAnalyses, crossStrategies, closed, journal, best, worst } = input;
  const recs: CoachRecommendation[] = [];
  const push = (rec: NewRecommendation & { key: string }) => {
    const closedAll = closedTrades(closed);
    const wins = closedAll.filter((trade) => (trade.pnl ?? 0) > 0).length;
    const netPnl = closedAll.reduce((sum, trade) => sum + (trade.pnl ?? 0), 0);
    const grossProfit = closedAll
      .filter((trade) => (trade.pnl ?? 0) > 0)
      .reduce((sum, trade) => sum + (trade.pnl ?? 0), 0);
    const grossLoss = Math.abs(
      closedAll
        .filter((trade) => (trade.pnl ?? 0) < 0)
        .reduce((sum, trade) => sum + (trade.pnl ?? 0), 0),
    );
    recs.push({
      id: `coach:v1:all:${rec.key}`,
      scope: "all",
      accountId: null,
      category: rec.category,
      severity: rec.severity,
      title: rec.title,
      detail: rec.detail,
      evidence: rec.evidence,
      expectedImpact: rec.expectedImpact,
      baseline: {
        trades: closedAll.length,
        winRate: closedAll.length ? (wins / closedAll.length) * 100 : 0,
        expectancy: closedAll.length ? netPnl / closedAll.length : 0,
        profitFactor: grossLoss > 0 ? grossProfit / grossLoss : null,
      },
      createdAt: new Date().toISOString().slice(0, 10),
      status: "tracked",
    });
  };

  if (best && worst && best.account.id !== worst.account.id) {
    const worstNegative = (worst.exp ?? 0) < 0;
    push({
      key: "best-worst-account",
      category: "performance",
      severity: worstNegative ? "warning" : "good",
      title: "Compare your strongest and weakest accounts",
      detail: `${best.account.name}: ${best.closed.length} trades, ${best.stats.winRate.toFixed(
        0,
      )}% win rate, ${money(best.stats.netPnl, "USD")} net, expectancy ${money(
        best.exp ?? 0,
        "USD",
      )}. ${worst.account.name}: ${worst.closed.length} trades, ${worst.stats.winRate.toFixed(
        0,
      )}% win rate, ${money(worst.stats.netPnl, "USD")} net.`,
      evidence: [
        `${best.account.name}: ${best.closed.length} trades, ${money(best.stats.netPnl, "USD")} net`,
        `${worst.account.name}: ${worst.closed.length} trades, ${money(worst.stats.netPnl, "USD")} net`,
      ],
      expectedImpact:
        "Compare like with like; use the strongest account's rules as a reference, not a copy-paste, especially across different markets.",
    });
  }

  const repeatedLosing = crossStrategies
    .filter((row) => row.repeated && row.netPnl < 0)
    .sort((a, b) => a.netPnl - b.netPnl)[0];
  if (repeatedLosing) {
    push({
      key: "repeated-losing-setup",
      category: "strategy",
      severity: "warning",
      title: `"${repeatedLosing.label}" loses across accounts`,
      detail: `${repeatedLosing.accounts} accounts, ${repeatedLosing.trades} trades, ${money(
        repeatedLosing.netPnl,
        "USD",
      )} net.`,
      evidence: repeatedLosing.accountResults
        .slice(0, 4)
        .map((result) => `${result.account}: ${result.trades} trades, ${money(
          result.netPnl,
          "USD",
        )}`),
      expectedImpact:
        "Check whether the setup rules/instruments are comparable across accounts; do not apply one account's setup to another without validation.",
    });
  }

  const flagged = accountAnalyses.filter(
    (analysis) =>
      analysis.behaviour.revengeCount > 0 ||
      analysis.behaviour.maxPerDay > 3 ||
      analysis.highRiskTrades.length > 0 ||
      analysis.brokenTrades.length > 0,
  );
  if (flagged.length >= 2) {
    push({
      key: "repeated-behavior",
      category: "behavior",
      severity: "warning",
      title: "Behavioral risk repeats across accounts",
      detail: `${flagged.length} accounts have at least one behavior flag: ${flagged
        .map((analysis) => analysis.account.name)
        .join(", ")}.`,
      evidence: flagged.slice(0, 4).map((analysis) => {
        const parts = [
          `${analysis.behaviour.revengeCount} re-entr${
            analysis.behaviour.revengeCount === 1 ? "y" : "ies"
          }`,
          `${analysis.behaviour.maxPerDay} max/day`,
          `${analysis.highRiskTrades.length} high-risk`,
          `${analysis.brokenTrades.length} broken-plan`,
        ];
        return `${analysis.account.name}: ${parts.join(", ")}`;
      }),
      expectedImpact:
        "Address the common behavior with per-account rules/limits; a single account's fix may not transfer.",
    });
  }

  const brokenTotal = accountAnalyses.reduce(
    (sum, analysis) => sum + analysis.brokenTrades.length,
    0,
  );
  if (brokenTotal > 0) {
    push({
      key: "compliance-leak",
      category: "weakness",
      severity: "bad",
      title: "Plan compliance is a cross-account leak",
      detail: `${brokenTotal} closed trade(s) across accounts broke the plan.`,
      evidence: accountAnalyses
        .filter((analysis) => analysis.brokenTrades.length > 0)
        .map((analysis) => `${analysis.account.name}: ${analysis.brokenTrades.length} broken`),
      expectedImpact:
        "Fix the entry checklist once and apply it to every account; plan-breaking trades are the highest-cost recurring mistake.",
    });
  }

  const mistakeEntries = journal.filter(
    (entry) => entry.mistakes && entry.mistakes.trim().length > 3,
  ).length;
  if (mistakeEntries >= 3) {
    push({
      key: "journal-mistakes-all",
      category: "weakness",
      severity: "warning",
      title: "Journal mistakes repeat across accounts",
      detail: `${mistakeEntries} journal entries recorded a mistake.`,
      evidence: journal
        .filter((entry) => entry.mistakes && entry.mistakes.trim().length > 3)
        .slice(0, 3)
        .map((entry) => `${entry.date} · ${entry.title}`),
      expectedImpact:
        "Turn the recurring mistakes into a pre-trade checklist for each account.",
    });
  }

  const markets = new Set(
    accountAnalyses.map((analysis) => analysis.account.market ?? "Unspecified"),
  );
  if (markets.size > 1) {
    push({
      key: "compare-like",
      category: "recommendation",
      severity: "good",
      title: "Compare like with like",
      detail: `The accounts span ${markets.size} markets. Cross-account numbers are directional; the same setup label may not mean the same strategy.`,
      evidence: [...markets].map(
        (market) =>
          `${market}: ${accountAnalyses.filter(
            (analysis) => (analysis.account.market ?? "Unspecified") === market,
          ).length} account(s)`,
      ),
      expectedImpact:
        "Evaluate within market/strategy groups before changing one account's plan.",
    });
  }

  const differentEdges = accountAnalyses
    .filter((analysis) => analysis.bestSetup)
    .map((analysis) => `${analysis.account.name}: ${analysis.bestSetup!.label}`);
  if (new Set(differentEdges).size >= 2) {
    push({
      key: "different-edges",
      category: "strategy",
      severity: "good",
      title: "Each account has a different edge",
      detail: differentEdges.slice(0, 4).join("; "),
      evidence: differentEdges.slice(0, 4),
      expectedImpact:
        "Don't copy one account's best setup to another; validate the setup on the account's instruments and risk limits.",
    });
  }

  const severityRank: Record<Severity, number> = {
    bad: 0,
    warning: 1,
    good: 2,
  };

  return recs.sort(
    (a, b) => severityRank[a.severity] - severityRank[b.severity],
  );
}

function buildAllSummary(input: {
  accountAnalyses: AccountCoachAnalysis[];
  crossStrategies: CrossAccountStrategy[];
  best: AccountCoachAnalysis | null;
  worst: AccountCoachAnalysis | null;
  behaviorAccounts: number;
  repeatedSetupCount: number;
}): string[] {
  const { accountAnalyses, crossStrategies, best, worst, behaviorAccounts, repeatedSetupCount } =
    input;
  const summary: string[] = [];

  if (best) {
    summary.push(
      `Strongest account: ${best.account.name} — ${best.closed.length} trades, ${best.stats.winRate.toFixed(
        0,
      )}% win rate, ${money(best.stats.netPnl, "USD")} net.`,
    );
  }
  if (worst && worst.account.id !== best?.account.id) {
    summary.push(
      `Weakest account: ${worst.account.name} — ${worst.closed.length} trades, ${worst.stats.winRate.toFixed(
        0,
      )}% win rate, ${money(worst.stats.netPnl, "USD")} net.`,
    );
  }

  const topSetup = crossStrategies[0];
  if (topSetup) {
    summary.push(
      `${topSetup.label} is the most common setup (${topSetup.trades} trades across ${topSetup.accounts} account${
        topSetup.accounts === 1 ? "" : "s"
      }), with ${money(topSetup.netPnl, "USD")} net.`,
    );
  }
  if (repeatedSetupCount > 0) {
    summary.push(
      `${repeatedSetupCount} setup label${
        repeatedSetupCount === 1 ? " appears" : "s appear"
      } in more than one account; verify the rules and instruments are comparable.`,
    );
  }
  if (behaviorAccounts > 0) {
    summary.push(
      `${behaviorAccounts} account${
        behaviorAccounts === 1 ? " has" : "s have"
      } at least one behavior flag (re-entry, overtrading, high risk or broken plan).`,
    );
  }
  if (accountAnalyses.length > 1) {
    summary.push(
      "Cross-account results are directional, not a single blended edge; markets and setups differ.",
    );
  }

  return summary;
}

export function analyzeAll(
  accounts: Account[],
  accountAnalyses: AccountCoachAnalysis[],
  allTrades: Trade[],
  allJournal: JournalEntry[],
): AllCoachAnalysis {
  const closed = closedTrades(allTrades);

  const marketMap = new Map<
    string,
    {
      accounts: Account[];
      analyses: AccountCoachAnalysis[];
      trades: number;
      netPnl: number;
    }
  >();

  for (const analysis of accountAnalyses) {
    const market = analysis.account.market ?? "Unspecified";
    const group = marketMap.get(market) ?? {
      accounts: [],
      analyses: [],
      trades: 0,
      netPnl: 0,
    };
    group.accounts.push(analysis.account);
    group.analyses.push(analysis);
    group.trades += analysis.closed.length;
    group.netPnl += analysis.stats.netPnl;
    marketMap.set(market, group);
  }

  const marketGroups = [...marketMap.entries()]
    .map(([market, group]) => ({ market, ...group }))
    .sort((a, b) => {
      if (a.market === "Unspecified") return 1;
      if (b.market === "Unspecified") return -1;
      return a.market.localeCompare(b.market);
    });

  const crossStrategies = buildCrossStrategies(closed, accountAnalyses);
  const comparison = accountAnalyses.map((analysis) => ({
    account: analysis.account,
    analysis,
  }));

  const eligible = accountAnalyses.filter((analysis) => analysis.closed.length >= 10);
  const pool = eligible.length > 0 ? eligible : accountAnalyses;
  const best =
    pool.length > 0
      ? pool.reduce((a, b) =>
          (b.exp ?? -Infinity) > (a.exp ?? -Infinity) ? b : a,
        )
      : null;
  const worst =
    pool.length > 0
      ? pool.reduce((a, b) =>
          (b.exp ?? Infinity) < (a.exp ?? Infinity) ? b : a,
        )
      : null;

  const behaviorAccounts = accountAnalyses.filter(
    (analysis) =>
      analysis.behaviour.revengeCount > 0 ||
      analysis.behaviour.maxPerDay > 3 ||
      analysis.highRiskTrades.length > 0 ||
      analysis.brokenTrades.length > 0,
  ).length;

  const recommendations = buildAllRecommendations({
    accountAnalyses,
    crossStrategies,
    closed,
    journal: allJournal,
    best,
    worst,
  });

  const summary = buildAllSummary({
    accountAnalyses,
    crossStrategies,
    best,
    worst,
    behaviorAccounts,
    repeatedSetupCount: crossStrategies.filter((row) => row.repeated).length,
  });

  return {
    accounts,
    accountAnalyses,
    closed,
    journal: allJournal,
    marketGroups,
    crossStrategies,
    comparison,
    bestAccount: best ? { account: best.account, analysis: best } : null,
    worstAccount: worst ? { account: worst.account, analysis: worst } : null,
    recommendations,
    summary,
    totalClosed: closed.length,
    totalNetPnl: closed.reduce((sum, trade) => sum + (trade.pnl ?? 0), 0),
    behaviorAccounts,
    repeatedSetupCount: crossStrategies.filter((row) => row.repeated).length,
  };
}

export type CoachFollowUp = {
  trades: number;
  winRate: number;
  expectancy: number;
  profitFactor: number | null;
  netPnl: number;
  days: number;
  enough: boolean;
};

export function getFollowUp(
  rec: CoachRecommendation,
  trades: Trade[],
): CoachFollowUp {
  const start = new Date(`${(rec.resolvedAt ?? rec.createdAt)}T00:00:00`).getTime();
  const after = trades.filter((trade) => {
    const date = (trade.exitDate ?? trade.date).slice(0, 10);
    return new Date(`${date}T00:00:00`).getTime() > start;
  });
  const closed = after.filter(
    (trade) => trade.status === "Closed" && trade.pnl !== null,
  );
  const wins = closed.filter((trade) => (trade.pnl ?? 0) > 0).length;
  const netPnl = closed.reduce((sum, trade) => sum + (trade.pnl ?? 0), 0);
  const grossProfit = closed
    .filter((trade) => (trade.pnl ?? 0) > 0)
    .reduce((sum, trade) => sum + (trade.pnl ?? 0), 0);
  const grossLoss = Math.abs(
    closed
      .filter((trade) => (trade.pnl ?? 0) < 0)
      .reduce((sum, trade) => sum + (trade.pnl ?? 0), 0),
  );
  const days = Math.max(
    0,
    Math.floor((Date.now() - start) / 86400000),
  );

  return {
    trades: closed.length,
    winRate: closed.length ? (wins / closed.length) * 100 : 0,
    expectancy: closed.length ? netPnl / closed.length : 0,
    profitFactor: grossLoss > 0 ? grossProfit / grossLoss : null,
    netPnl,
    days,
    enough: closed.length >= 20 && days >= 14,
  };
}