import { userGet, userSet, userRemove } from "./userStorage";

export const MARKETS = [
  "Forex",
  "Synthetic Indices",
  "Cryptocurrency",
  "Stocks",
  "Meme coins",
] as const;

export type Market = (typeof MARKETS)[number];

const MARKET_KEY = "monaarchx_market";

export function getMarket(): Market | null {
  if (typeof window === "undefined") return null;
  const saved = userGet(MARKET_KEY);
  return MARKETS.find((m) => m === saved) ?? null;
}

export function saveMarket(market: Market) {
  userSet(MARKET_KEY, market);
}

// ─────────────────────────────────────────────
// ACCOUNTS & TRADES
// ─────────────────────────────────────────────

export type Account = {
  id: string;
  name: string;
  type: string;
  broker: string;
  market?: Market;
  currency: string;
  number: string;
  balance: number;
  equity: number;
  initial: number;
  status?: "Open" | "Closed";
  dailyCommission?: number;
  lastCommissionDate?: string;
  propFirm: null | {
    phase: string;
    current: number;
    target: number;
    maxDrawdown?: number;
    dailyDrawdown?: number;
    minTradingDays?: number;
    instantFunded?: boolean;
    consistencyRule?: number;
    result?: "Passed" | "Failed" | "Funded" | null;
  };
};

export type TradeScreenshots = {
  before?: string[];
  during?: string[];
  after?: string[];
};

export type Trade = {
  id: string;
  accountId: string;
  accountName: string;
  assetClass: string;
  instrument: string;
  direction: "BUY" | "SELL";
  entryPrice: number;
  exitPrice: number | null;
  stopLoss: number;
  takeProfit: number;
  lotSize: number;
  riskPct: number;
  riskAmount?: number;
  entryTime?: string;
  pnl: number | null;
  status: "Open" | "Closed";
  date: string;
  exitDate?: string;
  compliant: boolean;
  timeframe?: string;
  session?: string;
  setup?: string;
  lessons?: string;
  screenshots?: TradeScreenshots;
  psychology?: string;
  mistakes?: string;
  explanation?: string;
};

export const starterAccounts: Account[] = [
  {
    id: "1",
    name: "Personal Live",
    type: "Personal",
    broker: "IC Markets",
    market: "Forex",
    currency: "USD",
    number: "•• 4821",
    balance: 10847,
    equity: 10847,
    initial: 10000,
    propFirm: null,
  },
  {
    id: "2",
    name: "FTMO Challenge",
    type: "Challenge",
    broker: "FTMO",
    market: "Forex",
    currency: "USD",
    number: "100k Eval",
    balance: 102340,
    equity: 102340,
    initial: 100000,
    propFirm: { phase: "Phase 1", current: 2.34, target: 10 },
  },
  {
    id: "3",
    name: "Demo Practice",
    type: "Demo",
    broker: "MetaQuotes",
    market: "Forex",
    currency: "USD",
    number: "DEMO 7725",
    balance: 4210,
    equity: 4210,
    initial: 5000,
    propFirm: null,
  },
];

export const starterTrades: Trade[] = [
  {
    id: "t1",
    accountId: "1",
    accountName: "Personal Live",
    assetClass: "Forex",
    instrument: "GBPUSD",
    direction: "BUY",
    entryPrice: 1.264,
    exitPrice: 1.271,
    stopLoss: 1.261,
    takeProfit: 1.271,
    lotSize: 0.5,
    riskPct: 1,
    pnl: 350,
    status: "Closed",
    date: "2025-05-01",
    compliant: true,
  },
  {
    id: "t2",
    accountId: "2",
    accountName: "FTMO Challenge",
    assetClass: "Forex",
    instrument: "XAUUSD",
    direction: "SELL",
    entryPrice: 2345.5,
    exitPrice: 2352.0,
    stopLoss: 2352.0,
    takeProfit: 2325.0,
    lotSize: 1.0,
    riskPct: 0.5,
    pnl: -650,
    status: "Closed",
    date: "2025-05-02",
    compliant: false,
  },
  {
    id: "t3",
    accountId: "2",
    accountName: "FTMO Challenge",
    assetClass: "Forex",
    instrument: "EURUSD",
    direction: "BUY",
    entryPrice: 1.072,
    exitPrice: null,
    stopLoss: 1.069,
    takeProfit: 1.081,
    lotSize: 2.0,
    riskPct: 1,
    pnl: null,
    status: "Open",
    date: "2025-05-03",
    compliant: true,
  },
];

const ACCOUNTS_KEY = "monaarchx_accounts";
const TRADES_KEY = "monaarchx_trades";

export function getAccounts(): Account[] {
  if (typeof window === "undefined") return [];
  const saved = userGet(ACCOUNTS_KEY);
  return saved ? JSON.parse(saved) : [];
}

export function saveAccounts(accounts: Account[]) {
  userSet(ACCOUNTS_KEY, JSON.stringify(accounts));
}

export function getTrades(): Trade[] {
  if (typeof window === "undefined") return [];
  const saved = userGet(TRADES_KEY);
  return saved ? JSON.parse(saved) : [];
}

export function saveTrades(trades: Trade[]) {
  userSet(TRADES_KEY, JSON.stringify(trades));
}

// ─────────────────────────────────────────────
// JOURNAL
// ─────────────────────────────────────────────

export type JournalCategory = "Pre-Market" | "Trade Review" | "Psychology";

export type JournalEntry = {
  id: string;
  category: JournalCategory;
  title: string;
  date: string;
  tradeId?: string;
  market?: Market;
  content: string;
  emotion?: string;
  confidence?: number;
  discipline?: number;
  mistakes?: string;
  lessons?: string;
  screenshots?: string[];
};

export const starterJournal: JournalEntry[] = [
  {
    id: "j1",
    category: "Pre-Market",
    title: "London session plan",
    date: "2025-05-01",
    market: "Forex",
    content:
      "GBPUSD bullish on H4. Waiting for a sweep of Asian lows before looking for buys.",
    confidence: 7,
  },
  {
    id: "j2",
    category: "Trade Review",
    title: "XAUUSD sell got stopped out",
    date: "2025-05-02",
    tradeId: "t2",
    market: "Forex",
    content:
      "Entered before confirmation. Price swept my stop before moving in my direction.",
    emotion: "Impatient",
    confidence: 4,
    discipline: 3,
    mistakes: "Entered without a break of structure.",
    lessons: "Wait for BOS on the entry timeframe before executing.",
  },
  {
    id: "j3",
    category: "Psychology",
    title: "Felt pressure after the loss",
    date: "2025-05-02",
    market: "Forex",
    content:
      "Wanted to win the money back immediately. Closed the charts instead.",
    emotion: "Frustrated",
    discipline: 8,
  },
];

const JOURNAL_KEY = "monaarchx_journal";

export function getJournal(): JournalEntry[] {
  if (typeof window === "undefined") return [];
  const saved = userGet(JOURNAL_KEY);
  return saved ? JSON.parse(saved) : [];
}

export function saveJournal(entries: JournalEntry[]) {
  userSet(JOURNAL_KEY, JSON.stringify(entries));
}

// ─────────────────────────────────────────────
// TRADING PLAN (PER MARKET)
// ─────────────────────────────────────────────

export type TradingPlan = {
  version: number;
  updatedAt: string;
  planName: string;
  tradingStyle: string;
  summary: string;
  instruments: string;
  timeframes: string;
  riskPerTrade: string;
  methodology: string;
  marketStructure: string;
  directionalBias: string;
  keyLevels: string;
  liquidityConcepts: string;
  entryModels: string;
  exitModels: string;
  maxDailyLoss: string;
  maxTradesPerDay: string;
  tradingSessions: string;
  entryRequirements: string;
  exitRequirements: string;
  riskManagement: string;
};

export const starterPlan: TradingPlan = {
  version: 1,
  updatedAt: "2025-05-01",
  planName: "Forex Liquidity & Structure Plan",
  tradingStyle: "Intraday / Smart Money Concepts",
  summary:
    "Trade with higher-timeframe order flow after liquidity sweeps during London and New York sessions.",
  instruments: "GBPUSD, EURUSD, XAUUSD",
  timeframes: "H4 (Bias), M15 (Structure), M5 (Entry)",
  riskPerTrade: "1% max per trade",
  methodology: "Smart Money Concepts (SMC) + Market Structure",
  marketStructure:
    "Identify H4 swing highs/lows and wait for clear Break of Structure (BOS).",
  directionalBias:
    "Only buy in bullish H4 structure and sell in bearish H4 structure.",
  keyLevels:
    "Daily highs/lows, H4 order blocks, and unmitigated Fair Value Gaps (FVG).",
  liquidityConcepts:
    "Wait for Asian high/low or equal highs/lows to be swept before looking for entries.",
  entryModels:
    "Sweep of liquidity → M5 Change of Character (CHoCH) → Retest of FVG or Order Block.",
  exitModels:
    "Take partials at 1:2 R:R, move stop loss to breakeven, target opposing liquidity.",
  maxDailyLoss: "2% (or 2 losing trades)",
  maxTradesPerDay: "2 trades maximum",
  tradingSessions: "London (7am–11am GMT) & New York (1pm–4pm GMT)",
  entryRequirements:
    "HTF bias aligned, liquidity swept, BOS/CHoCH confirmed, minimum 1:2 R:R, no high-impact news in 30 mins.",
  exitRequirements:
    "Do not close early out of fear. Exit only at TP, SL, or if M15 structure breaks against the trade.",
  riskManagement:
    "Never move stop loss wider. Risk 1% on A+ setups, 0.5% on funded/challenge accounts.",
};

export function splitEntryModels(value: string): string[] {
  return value
    .split("\n")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

export const drSystemPlan: TradingPlan = {
  version: 1,
  updatedAt: new Date().toISOString().slice(0, 10),
  planName: "The DR System",
  tradingStyle: "Intraday / Market Structure & Liquidity",
  summary:
    "A structured intraday method: direction on the higher timeframe, rejection at a fresh key level, a type 1 breakout of the pre-rejection level, a fresh zone (QM → Apex → OCL), refinement into the imbalance, stop beyond it, and target at the nearest liquidity. Models 1, 4 and 14B cover the cases where the basic system does not fire.",
  instruments:
    "GBPUSD, EURUSD, XAUUSD, GER40, USDJPY, GBPJPY, major indices and crypto",
  timeframes:
    "D1/W1 (bias), H4 (main), H1 (aggressive/refinement), M15/M5/M1 (entry)",
  riskPerTrade: "1% max per trade, fixed from the stop; size = risk / stop distance",
  methodology:
    "The DR System: basic system + Model 1 + Model 4 + 14B. Freshness on two timeframes; type 1 breakout for permanent bias; external breakout only for 14B; target the last key level in 14B.",
  marketStructure:
    "Mark key levels (V/A/OCL), rejections vs breaks, the fresh/mitigated lifecycle, QM, apex, OCL, internal vs external breaks, and structural liquidity.",
  directionalBias:
    "Higher-timeframe direction is decided once and not renegotiated. Daily/weekly rejection sets bias; H4 breakout is the default; H1 is aggressive. No trade between two key levels or against the HTF storyline.",
  keyLevels:
    "Daily/weekly key levels, H4 pre-rejection support/resistance, fresh QM/apex/OCL, Asian high/low, the last key level, and internal vs external levels.",
  liquidityConcepts:
    "Internal/external liquidity, FVGs/imbalance, low-hanging fruit, nearest liquidity, and the next fresh key level. Stop beyond the imbalance candle; target nearest liquidity or the last key level.",
  entryModels: [
    "Basic system — rejection, type 1 breakout, fresh QM/Apex/OCL, entry inside the imbalance, stop beyond it, nearest liquidity; 1:3 minimum.",
    "Model 1 — price leaves without a pullback; 15m type 1 break inside a fresh H4 level; entry on the pullback into the H4 level; stop beyond the level; 1:3 minimum.",
    "Model 4 — two consecutive H4 candles and an OCL; next candle returns; 15m/30m structure complete before the return; enter inside the H4 imbalance/OCL; stop beyond OCL/swing.",
    "14B — completed trend; reject a fresh H1 apex; external breakout of last support; new apex; trade the second bounce; stop beyond the new apex; target the last key level, never the new apex.",
  ].join("\n"),
  exitModels:
    "Target nearest liquidity or the last key level (14B); no early close out of fear; exit at TP, SL, or HTF structure break. In 14B the target is the last key level, never the new apex.",
  maxDailyLoss: "2% or 2 losing trades, or the lower account-firm limit",
  maxTradesPerDay: "2 trades maximum",
  tradingSessions:
    "London and New York; avoid trading through the Asian sweep unless planned. 14B is common in gold during the Asian session.",
  entryRequirements:
    "Fresh key level on two timeframes; clean rejection (wick through, close back); type 1 breakout same day or next; fresh zone; 15m/30m structure for Models 1/4; external breakout for 14B; target at least 1:2 and preferably 1:3; no Asian high/low between entry and stop.",
  exitRequirements:
    "Target nearest liquidity or the last key level; stop beyond the zone, imbalance candle, or new apex; never move the stop wider; one entry per level/staircase; no re-entry after a stop-out.",
  riskManagement:
    "Risk 1% per trade (or the firm limit), fixed from the stop; position size = risk / stop distance; one entry per level; log every trade in R; run a 30-trade test without rule changes; use the checklist before entry.",
};

export function starterPlanForMarket(market: Market): TradingPlan {
  if (market === "Forex") return { ...drSystemPlan };

  const presets: Record<Exclude<Market, "Forex">, Partial<TradingPlan>> = {
    "Synthetic Indices": {
      planName: "Synthetic Indices Structure Plan",
      tradingStyle: "Intraday / Price Action & Structure",
      summary:
        "Trade clean structure breaks and retests on synthetic indices during focused 2-hour windows.",
      instruments: "Volatility 75, Boom 1000, Crash 500",
      tradingSessions:
        "24/7 market — trade only two planned 2-hour windows per day",
      entryRequirements:
        "HTF structure aligned, key level tapped, M5 confirmation candle, minimum 1:2 R:R.",
    },
    Cryptocurrency: {
      planName: "Crypto Momentum & Liquidity Plan",
      tradingStyle: "Intraday / Swing Structure",
      summary:
        "Trade BTC and major alts around key session opens and liquidity sweeps.",
      instruments: "BTCUSD, ETHUSD, SOLUSD",
      timeframes: "D1/H4 (Bias), H1 (Structure), M15 (Entry)",
      tradingSessions: "NY Open & Daily Close windows",
      entryRequirements:
        "BTC bias aligned, funding/volatility normal, key level reclaim or sweep, minimum 1:2 R:R.",
    },
    Stocks: {
      planName: "Stocks Liquidity & Structure Plan",
      tradingStyle: "Intraday / Swing Structure",
      summary:
        "Trade liquid large-cap names around support, resistance and session opens.",
      instruments: "AAPL, MSFT, NVDA, SPY",
      timeframes: "D1/H4 (Bias), H1 (Structure), M15 (Entry)",
      tradingSessions: "Pre-Market Open / Close and US session midday",
      entryRequirements:
        "HTF bias aligned, clean level reclaim or sweep, volume expansion, minimum 1:2 R:R.",
    },
    "Meme coins": {
      planName: "Meme Coin Risk & Momentum Plan",
      tradingStyle: "Intraday / Momentum",
      summary:
        "Trade high-volatility community tokens with strict size and fast exits.",
      instruments: "High-liquidity meme tokens only",
      timeframes: "D1/H4 (Bias), H1 (Structure), M5 (Entry)",
      tradingSessions: "24/7 — one planned 2-hour window per day",
      entryRequirements:
        "Token liquidity healthy, momentum or reclaim confirmed, minimum 1:2 R:R, small size only.",
    },
  };

  return {
    ...starterPlan,
    ...presets[market],
  };
}

function planKeyForMarket(market: Market) {
  return market === "Forex"
    ? "monaarchx_plan_versions"
    : `monaarchx_plan_versions_${market}`;
}

export function getPlanVersions(market?: Market | null): TradingPlan[] {
  const target: Market = market ?? getMarket() ?? "Forex";
  const fallback = [starterPlanForMarket(target)];

  if (typeof window === "undefined") return fallback;

  const saved = userGet(planKeyForMarket(target));
  return saved ? JSON.parse(saved) : fallback;
}

export function getTradingPlan(market?: Market | null): TradingPlan {
  const target: Market = market ?? getMarket() ?? "Forex";
  const versions = getPlanVersions(target);

  return versions[versions.length - 1] ?? starterPlanForMarket(target);
}

export function saveTradingPlan(plan: TradingPlan, market?: Market | null) {
  const target: Market = market ?? getMarket() ?? "Forex";
  const versions = getPlanVersions(target);

  versions.push(plan);
  userSet(planKeyForMarket(target), JSON.stringify(versions));
}

// ─────────────────────────────────────────────
// AI DECISIONS
// ─────────────────────────────────────────────

export type AIDecisionStatus = "accepted" | "rejected";

export type AIDecision = {
  id: string;
  title: string;
  status: AIDecisionStatus;
  decidedAt: string;
  createdVersion?: number;
};

const AI_DECISIONS_KEY = "monaarchx_ai_decisions";

export function getAIDecisions(): Record<string, AIDecision> {
  if (typeof window === "undefined") return {};
  const saved = userGet(AI_DECISIONS_KEY);

  try {
    return saved ? JSON.parse(saved) : {};
  } catch {
    return {};
  }
}

export function saveAIDecision(decision: AIDecision) {
  const decisions = getAIDecisions();
  decisions[decision.id] = decision;
  userSet(AI_DECISIONS_KEY, JSON.stringify(decisions));
}

export function clearAIDecisions() {
  userRemove(AI_DECISIONS_KEY);
}

// ─────────────────────────────────────────────
// PROFILE
// ─────────────────────────────────────────────

export type Profile = {
  name: string;
  email: string;
  tradingStyle: string;
  bio: string;
  createdAt: string;
  currency: string;
  timezone: string;
  notifyInsights: boolean;
  notifyTradeAlerts: boolean;
};

export const starterProfile: Profile = {
  name: "Trader",
  email: "trader@monaarchx.app",
  tradingStyle: "SMC / Market Structure",
  bio: "",
  createdAt: "2025-05-01",
  currency: "USD",
  timezone: "UTC",
  notifyInsights: true,
  notifyTradeAlerts: true,
};

const PROFILE_KEY = "monaarchx_profile";

/**
 * Reads the profile that used to live in localStorage.
 *
 * Only the database profile load calls this, to carry the old value across
 * on first login. Nothing writes here any more.
 */
export function getProfile(): Profile {
  if (typeof window === "undefined") return starterProfile;
  const saved = userGet(PROFILE_KEY);
  return saved ? JSON.parse(saved) : starterProfile;
}

// ─────────────────────────────────────────────
// MARKET FILTERS
// ─────────────────────────────────────────────

export function tradesForMarket(
  trades: Trade[],
  market: Market | null,
): Trade[] {
  if (!market) return [];

  return trades.filter(
    (trade) => (trade.assetClass?.trim() || "Forex") === market,
  );
}

export function accountsForMarket(
  accounts: Account[],
  market: Market | null,
): Account[] {
  if (!market) return [];

  return accounts.filter(
    (account) => (account.market?.trim() || "Forex") === market,
  );
}

export function journalForMarket(
  entries: JournalEntry[],
  market: Market | null,
): JournalEntry[] {
  if (!market) return [];

  return entries.filter(
    (entry) => (entry.market?.trim() || "Forex") === market,
  );
}
