import { supabase } from "./supabase";
import {
  starterPlanForMarket,
  getProfile,
  starterProfile,
  type Account,
  type Market,
  type Trade,
  type TradingPlan,
  type JournalEntry,
  type Profile,
} from "../store";

type AccountRow = {
  id: string;
  name: string;
  type: string;
  broker: string;
  market: string | null;
  currency: string;
  number: string | null;
  balance: number | string;
  equity: number | string;
  initial: number | string;
  prop_firm: {
    phase: string;
    current: number | string;
    target: number | string;
    maxDrawdown?: number;
    dailyDrawdown?: number;
    minTradingDays?: number;
    closed?: boolean;
  } | null;
  status?: "Open" | "Closed";
};

type TradeRow = {
  id: string;
  account_id: string;
  account_name: string;
  asset_class: string;
  instrument: string;
  direction: "BUY" | "SELL";
  entry_price: number | string;
  exit_price: number | string | null;
  stop_loss: number | string | null;
  take_profit: number | string | null;
  lot_size: number | string;
  risk_pct: number | string;
  pnl: number | string | null;
  status: "Open" | "Closed";
  date: string;
  exit_date: string | null;
  compliant: boolean;
  timeframe: string | null;
  session: string | null;
  setup: string | null;
  screenshots: { before?: string; during?: string; after?: string } | null;
};

export function mapAccount(row: AccountRow): Account {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    broker: row.broker,
    market: (row.market as Market) || undefined,
    currency: row.currency || "USD",
    number: row.number || "",
    balance: Number(row.balance),
    equity: Number(row.equity),
    initial: Number(row.initial),
    status:
      row.prop_firm && "closed" in row.prop_firm
        ? row.prop_firm.closed
          ? "Closed"
          : "Open"
        : row.status ?? "Open",
    propFirm: row.prop_firm
      ? {
          phase: row.prop_firm.phase,
          current: Number(row.prop_firm.current),
          target: Number(row.prop_firm.target),
          maxDrawdown:
            row.prop_firm.maxDrawdown != null
              ? Number(row.prop_firm.maxDrawdown)
              : undefined,
          dailyDrawdown:
            row.prop_firm.dailyDrawdown != null
              ? Number(row.prop_firm.dailyDrawdown)
              : undefined,
          minTradingDays:
            row.prop_firm.minTradingDays != null
              ? Number(row.prop_firm.minTradingDays)
              : undefined,
        }
      : null,
  };
}

export function mapTrade(row: TradeRow): Trade {
  return {
    id: row.id,
    accountId: row.account_id,
    accountName: row.account_name,
    assetClass: row.asset_class,
    instrument: row.instrument,
    direction: row.direction,
    entryPrice: Number(row.entry_price),
    exitPrice: row.exit_price != null ? Number(row.exit_price) : null,
    stopLoss: row.stop_loss != null ? Number(row.stop_loss) : 0,
    takeProfit: row.take_profit != null ? Number(row.take_profit) : 0,
    lotSize: Number(row.lot_size),
    riskPct: Number(row.risk_pct),
    pnl: row.pnl != null ? Number(row.pnl) : null,
    status: row.status,
    date: row.date,
    exitDate: row.exit_date || undefined,
    compliant: row.compliant,
    timeframe: row.timeframe || undefined,
    session: row.session || undefined,
    setup: row.setup || undefined,
    screenshots: row.screenshots || undefined,
  };
}

export async function fetchAccounts(): Promise<Account[]> {
  const { data, error } = await supabase
    .from("accounts")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return ((data || []) as AccountRow[]).map(mapAccount);
}

export async function fetchTrades(): Promise<Trade[]> {
  const { data, error } = await supabase
    .from("trades")
    .select("*")
    .order("date", { ascending: false });
  if (error) throw error;
  return ((data || []) as TradeRow[]).map(mapTrade);
}

export async function createAccount(
  data: {
    name: string;
    number?: string;
    broker: string;
    type: string;
    currency: string;
    initialBalance: number;
    propFirm: {
      phase: string;
      target: number;
      maxDrawdown: number;
      dailyDrawdown: number;
      minTradingDays: number;
    } | null;
  },
  market: Market,
): Promise<Account> {
  const { data: userData } = await supabase.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) throw new Error("Not logged in");

  const { data: inserted, error } = await supabase
    .from("accounts")
    .insert({
      user_id: userId,
      name: data.name,
      type: data.type,
      broker: data.broker,
      market,
      currency: data.currency,
      number: data.number?.trim() || "•• " + Math.floor(1000 + Math.random() * 9000),
      balance: data.initialBalance,
      equity: data.initialBalance,
      initial: data.initialBalance,
      prop_firm: data.propFirm
        ? {
            phase: data.propFirm.phase,
            current: 0,
            target: data.propFirm.target,
            maxDrawdown: data.propFirm.maxDrawdown,
            dailyDrawdown: data.propFirm.dailyDrawdown,
            minTradingDays: data.propFirm.minTradingDays,
            closed: false,
          }
        : null,
    })
    .select()
    .single();

  if (error) throw error;
  return mapAccount(inserted as AccountRow);
}

export async function updateAccountLimits(
  id: string,
  limits: {
    maxDrawdown: number;
    dailyDrawdown: number;
    minTradingDays: number;
  },
): Promise<Account> {
  const { data: currentRow, error: selectError } = await supabase
    .from("accounts")
    .select("prop_firm")
    .eq("id", id)
    .single();
  if (selectError) throw selectError;

  const existing = (currentRow?.prop_firm ?? {}) as Record<string, unknown>;
  const { data: updated, error } = await supabase
    .from("accounts")
    .update({
      prop_firm: {
        ...existing,
        maxDrawdown: limits.maxDrawdown,
        dailyDrawdown: limits.dailyDrawdown,
        minTradingDays: limits.minTradingDays,
      },
    })
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return mapAccount(updated as AccountRow);
}

export async function updateAccountStatus(
  id: string,
  status: "Open" | "Closed",
): Promise<Account> {
  const { data: currentRow, error: selectError } = await supabase
    .from("accounts")
    .select("prop_firm")
    .eq("id", id)
    .single();
  if (selectError) throw selectError;

  const existing = (currentRow?.prop_firm ?? {}) as Record<string, unknown>;
  const { data: updated, error } = await supabase
    .from("accounts")
    .update({
      prop_firm: { ...existing, closed: status === "Closed" },
    })
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return mapAccount(updated as AccountRow);
}

export async function syncAccountStatuses(): Promise<Account[]> {
  const accounts = await fetchAccounts();
  const passed = accounts.filter(
    (a) =>
      a.status === "Open" &&
      a.propFirm != null &&
      a.propFirm.current >= a.propFirm.target,
  );
  if (passed.length === 0) return accounts;

  const results = await Promise.allSettled(
    passed.map((a) => updateAccountStatus(a.id, "Closed")),
  );
  const byId = new Map<string, Account>();
  for (const result of results) {
    if (result.status === "fulfilled") {
      byId.set(result.value.id, result.value);
    }
  }
  return accounts.map((a) => byId.get(a.id) ?? a);
}

export type Phase2Input = {
  phase: string;
  startingBalance: number;
  target: number;
  maxDrawdown: number;
  dailyDrawdown: number;
  minTradingDays: number;
};

export async function startPhase2Account(
  account: Account,
  input: Phase2Input,
): Promise<Account> {
  await updateAccountStatus(account.id, "Closed");

  return createAccount(
    {
      name: `${account.name} · ${input.phase}`,
      broker: account.broker,
      type: account.type,
      currency: account.currency,
      initialBalance: input.startingBalance,
      propFirm: {
        phase: input.phase,
        target: input.target,
        maxDrawdown: input.maxDrawdown,
        dailyDrawdown: input.dailyDrawdown,
        minTradingDays: input.minTradingDays,
      },
    },
    account.market ?? "Forex",
  );
}

export async function removeAccount(id: string) {
  const { error } = await supabase.from("accounts").delete().eq("id", id);
  if (error) throw error;
}

export async function createTrade(trade: Trade): Promise<Trade> {
  const { data: userData } = await supabase.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) throw new Error("Not logged in");

  const { data: inserted, error } = await supabase
    .from("trades")
    .insert({
      user_id: userId,
      account_id: trade.accountId,
      account_name: trade.accountName,
      asset_class: trade.assetClass,
      instrument: trade.instrument,
      direction: trade.direction,
      entry_price: trade.entryPrice,
      exit_price: trade.exitPrice,
      stop_loss: trade.stopLoss,
      take_profit: trade.takeProfit,
      lot_size: trade.lotSize,
      risk_pct: trade.riskPct,
      pnl: trade.pnl,
      status: trade.status,
      date: trade.date,
      exit_date: trade.exitDate ?? null,
      compliant: trade.compliant,
      timeframe: trade.timeframe || null,
      session: trade.session || null,
      setup: trade.setup || null,
      screenshots: trade.screenshots || null,
    })
    .select()
    .single();

  if (error) throw error;
  return mapTrade(inserted as TradeRow);
}

export async function seedTestTrades(account: Account): Promise<void> {
  const { data: userData } = await supabase.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) throw new Error("Not logged in");

  // Replace any previous test run instead of stacking another set.
  await supabase
    .from("trades")
    .delete()
    .eq("account_id", account.id)
    .in("setup", ["Test data"]);

  // Remove the earlier 16-trade test set (EURUSD / Breakout / 1% risk).
  await supabase
    .from("trades")
    .delete()
    .eq("account_id", account.id)
    .eq("instrument", "EURUSD")
    .eq("setup", "Breakout")
    .eq("risk_pct", 1)
    .eq("lot_size", 0.1)
    .gte("date", "2026-12-07")
    .lte("date", "2026-12-18");

  const days: {
    date: string;
    instrument: string;
    direction: "BUY" | "SELL";
    entry: number;
    exit: number;
    stop: number;
    take: number;
    lot: number;
    pnl: number;
  }[] = [
    {
      date: "2026-11-25",
      instrument: "EURUSD",
      direction: "BUY",
      entry: 1.1,
      exit: 1.12,
      stop: 1.095,
      take: 1.12,
      lot: 1,
      pnl: 2000,
    },
    {
      date: "2026-11-26",
      instrument: "GBPUSD",
      direction: "BUY",
      entry: 1.27,
      exit: 1.265,
      stop: 1.265,
      take: 1.29,
      lot: 1,
      pnl: -500,
    },
    {
      date: "2026-11-27",
      instrument: "USDJPY",
      direction: "SELL",
      entry: 157,
      exit: 155,
      stop: 157.5,
      take: 155,
      lot: 1,
      pnl: 2000,
    },
    {
      date: "2026-11-30",
      instrument: "USDCHF",
      direction: "SELL",
      entry: 0.88,
      exit: 0.885,
      stop: 0.885,
      take: 0.86,
      lot: 1,
      pnl: -500,
    },
    {
      date: "2026-12-01",
      instrument: "AUDUSD",
      direction: "BUY",
      entry: 0.65,
      exit: 0.67,
      stop: 0.645,
      take: 0.67,
      lot: 1,
      pnl: 2000,
    },
    {
      date: "2026-12-02",
      instrument: "USDCAD",
      direction: "BUY",
      entry: 1.36,
      exit: 1.38,
      stop: 1.355,
      take: 1.38,
      lot: 1,
      pnl: 2000,
    },
    {
      date: "2026-12-03",
      instrument: "NZDUSD",
      direction: "SELL",
      entry: 0.55,
      exit: 0.555,
      stop: 0.555,
      take: 0.53,
      lot: 1,
      pnl: -500,
    },
    {
      date: "2026-12-04",
      instrument: "EURGBP",
      direction: "BUY",
      entry: 0.85,
      exit: 0.87,
      stop: 0.845,
      take: 0.87,
      lot: 1,
      pnl: 2000,
    },
  ];

  const rows = days.map((day) => ({
    user_id: userId,
    account_id: account.id,
    account_name: account.name,
    asset_class: "Forex",
    instrument: day.instrument,
    direction: day.direction,
    entry_price: day.entry,
    exit_price: day.exit,
    stop_loss: day.stop,
    take_profit: day.take,
    lot_size: day.lot,
    risk_pct: 0.5,
    pnl: day.pnl,
    status: "Closed",
    date: day.date,
    exit_date: day.date,
    compliant: true,
    timeframe: "H1",
    session: "London",
    setup: "Test data",
  }));

  const { error } = await supabase.from("trades").insert(rows);
  if (error) throw error;

  const pnlSum = rows.reduce((sum, row) => sum + row.pnl, 0);
  const newBalance = account.balance + pnlSum;
  const newCurrent = Math.min(
    100,
    ((newBalance - account.initial) / account.initial) * 100,
  );

  const passed = !!(
    account.propFirm && newCurrent >= account.propFirm.target
  );

  const { error: updateError } = await supabase
    .from("accounts")
    .update({
      balance: newBalance,
      equity: newBalance,
      prop_firm: account.propFirm
        ? { ...account.propFirm, current: newCurrent, closed: passed }
        : { phase: "Phase 1", current: newCurrent, target: 10, closed: passed },
    })
    .eq("id", account.id);
  if (updateError) throw updateError;
}
export async function closeTradeInDb(
  tradeId: string,
  exitPrice: number,
  pnl: number,
  exitDate: string,
  screenshots?: { before?: string; during?: string; after?: string },
) {
  const { error } = await supabase
    .from("trades")
    .update({
      exit_price: exitPrice,
      pnl,
      status: "Closed",
      exit_date: exitDate,
      screenshots: screenshots || null,
    })
    .eq("id", tradeId);
  if (error) throw error;
}

export async function removeTrade(id: string) {
  const { error } = await supabase.from("trades").delete().eq("id", id);
  if (error) throw error;
}

export async function updateAccountBalance(
  accountId: string,
  balance: number,
  equity: number,
  propFirm: { phase: string; current: number; target: number } | null,
) {
  const { error } = await supabase
    .from("accounts")
    .update({ balance, equity, prop_firm: propFirm })
    .eq("id", accountId);
  if (error) throw error;
}

export async function uploadScreenshotIfNeeded(
  dataUrl: string | undefined,
  pathBase: string,
): Promise<string | undefined> {
  if (!dataUrl) return undefined;
  if (!dataUrl.startsWith("data:")) return dataUrl;

  const { data: userData } = await supabase.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) throw new Error("Not logged in");

  const blob = await (await fetch(dataUrl)).blob();
  const ext =
    blob.type === "image/png"
      ? "png"
      : blob.type === "image/webp"
        ? "webp"
        : "jpg";
  const path = `${userId}/${pathBase}.${ext}`;

  const { error } = await supabase.storage
    .from("monaarchx-uploads")
    .upload(path, blob, { upsert: true, contentType: blob.type });

  if (error) throw error;
  return path;
}

export async function getScreenshotUrl(path: string): Promise<string> {
  if (path.startsWith("data:")) return path;
  const { data, error } = await supabase.storage
    .from("monaarchx-uploads")
    .createSignedUrl(path, 3600);
  if (error || !data?.signedUrl) return path;
  return data.signedUrl;
}

// ─────────────────────────────────────────────
// JOURNAL
// ─────────────────────────────────────────────

type JournalRow = {
  id: string;
  category: string;
  title: string;
  date: string;
  trade_id: string | null;
  market: string | null;
  content: string;
  emotion: string | null;
  confidence: number | null;
  discipline: number | null;
  mistakes: string | null;
  lessons: string | null;
  screenshots: string[] | null;
};

export function mapJournal(row: JournalRow): JournalEntry {
  return {
    id: row.id,
    category: row.category as JournalEntry["category"],
    title: row.title,
    date: row.date,
    tradeId: row.trade_id || undefined,
    market: (row.market as Market) || undefined,
    content: row.content,
    emotion: row.emotion || undefined,
    confidence: row.confidence ?? undefined,
    discipline: row.discipline ?? undefined,
    mistakes: row.mistakes || undefined,
    lessons: row.lessons || undefined,
    screenshots: row.screenshots || undefined,
  };
}

export async function fetchJournal(): Promise<JournalEntry[]> {
  const { data, error } = await supabase
    .from("journal_entries")
    .select("*")
    .order("date", { ascending: false });
  if (error) throw error;
  return ((data || []) as JournalRow[]).map(mapJournal);
}

export async function createJournal(
  entry: JournalEntry,
): Promise<JournalEntry> {
  const { data: userData } = await supabase.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) throw new Error("Not logged in");

  const { data: inserted, error } = await supabase
    .from("journal_entries")
    .insert({
      id: entry.id,
      user_id: userId,
      category: entry.category,
      title: entry.title,
      date: entry.date,
      trade_id: entry.tradeId || null,
      market: entry.market || "Forex",
      content: entry.content,
      emotion: entry.emotion || null,
      confidence: entry.confidence ?? null,
      discipline: entry.discipline ?? null,
      mistakes: entry.mistakes || null,
      lessons: entry.lessons || null,
      screenshots: entry.screenshots?.length ? entry.screenshots : null,
    })
    .select()
    .single();

  if (error) throw error;
  return mapJournal(inserted as JournalRow);
}

export async function removeJournal(id: string) {
  const { error } = await supabase
    .from("journal_entries")
    .delete()
    .eq("id", id);
  if (error) throw error;
}

// ─────────────────────────────────────────────
// TRADING PLANS
// ─────────────────────────────────────────────

type PlanRow = {
  version: number;
  updated_at: string;
  plan_name: string;
  trading_style: string | null;
  summary: string | null;
  instruments: string | null;
  timeframes: string | null;
  risk_per_trade: string | null;
  methodology: string | null;
  market_structure: string | null;
  directional_bias: string | null;
  key_levels: string | null;
  liquidity_concepts: string | null;
  entry_models: string | null;
  exit_models: string | null;
  max_daily_loss: string | null;
  max_trades_per_day: string | null;
  trading_sessions: string | null;
  entry_requirements: string | null;
  exit_requirements: string | null;
  risk_management: string | null;
};

export function mapPlan(row: PlanRow): TradingPlan {
  return {
    version: row.version,
    updatedAt: row.updated_at,
    planName: row.plan_name,
    tradingStyle: row.trading_style || "",
    summary: row.summary || "",
    instruments: row.instruments || "",
    timeframes: row.timeframes || "",
    riskPerTrade: row.risk_per_trade || "",
    methodology: row.methodology || "",
    marketStructure: row.market_structure || "",
    directionalBias: row.directional_bias || "",
    keyLevels: row.key_levels || "",
    liquidityConcepts: row.liquidity_concepts || "",
    entryModels: row.entry_models || "",
    exitModels: row.exit_models || "",
    maxDailyLoss: row.max_daily_loss || "",
    maxTradesPerDay: row.max_trades_per_day || "",
    tradingSessions: row.trading_sessions || "",
    entryRequirements: row.entry_requirements || "",
    exitRequirements: row.exit_requirements || "",
    riskManagement: row.risk_management || "",
  };
}

export async function fetchPlans(market: Market): Promise<TradingPlan[]> {
  const { data, error } = await supabase
    .from("trading_plans")
    .select("*")
    .eq("market", market)
    .order("version", { ascending: true });

  if (error) throw error;
  if (!data || data.length === 0) return [starterPlanForMarket(market)];
  return (data as PlanRow[]).map(mapPlan);
}

export async function savePlanToDb(
  plan: TradingPlan,
  market: Market,
): Promise<TradingPlan> {
  const { data: userData } = await supabase.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) throw new Error("Not logged in");

  const { error } = await supabase.from("trading_plans").insert({
    user_id: userId,
    market,
    version: plan.version,
    updated_at: plan.updatedAt,
    plan_name: plan.planName,
    trading_style: plan.tradingStyle,
    summary: plan.summary,
    instruments: plan.instruments,
    timeframes: plan.timeframes,
    risk_per_trade: plan.riskPerTrade,
    methodology: plan.methodology,
    market_structure: plan.marketStructure,
    directional_bias: plan.directionalBias,
    key_levels: plan.keyLevels,
    liquidity_concepts: plan.liquidityConcepts,
    entry_models: plan.entryModels,
    exit_models: plan.exitModels,
    max_daily_loss: plan.maxDailyLoss,
    max_trades_per_day: plan.maxTradesPerDay,
    trading_sessions: plan.tradingSessions,
    entry_requirements: plan.entryRequirements,
    exit_requirements: plan.exitRequirements,
    risk_management: plan.riskManagement,
  });

  if (error) throw error;
  return plan;
}

// ─────────────────────────────────────────────
// AI DECISIONS
// ─────────────────────────────────────────────

export type DecisionRecord = {
  id: string;
  title: string;
  status: "accepted" | "rejected";
  decidedAt: string;
  createdVersion?: number;
};

export async function fetchDecisions(
  market: Market,
): Promise<Record<string, DecisionRecord>> {
  const { data, error } = await supabase
    .from("ai_decisions")
    .select("*")
    .eq("market", market);

  if (error) throw error;

  const result: Record<string, DecisionRecord> = {};
  (data || []).forEach((row: any) => {
    result[row.rec_id] = {
      id: row.rec_id,
      title: row.title,
      status: row.status,
      decidedAt: row.decided_at,
      createdVersion: row.created_version ?? undefined,
    };
  });
  return result;
}

export async function saveDecisionToDb(
  market: Market,
  decision: DecisionRecord,
) {
  const { data: userData } = await supabase.auth.getUser();
  const userId = userData.user?.id;
  if (!userId) throw new Error("Not logged in");

  const { error } = await supabase.from("ai_decisions").upsert(
    {
      user_id: userId,
      market,
      rec_id: decision.id,
      title: decision.title,
      status: decision.status,
      decided_at: decision.decidedAt,
      created_version: decision.createdVersion ?? null,
    },
    { onConflict: "user_id,market,rec_id" },
  );

  if (error) throw error;
}

export async function clearDecisionsFromDb(market: Market) {
  const { error } = await supabase
    .from("ai_decisions")
    .delete()
    .eq("market", market);
  if (error) throw error;
}

export async function savePlanAndDecisionToDb(
  plan: import("../store").TradingPlan,
  market: import("../store").Market,
  decision: {
    id: string;
    title: string;
  },
): Promise<import("../store").TradingPlan> {
  const { data: authData, error: authError } = await supabase.auth.getUser();

  if (authError) {
    throw new Error(authError.message);
  }

  if (!authData.user) {
    throw new Error("Please log in again.");
  }

  if (!Number.isInteger(plan.version) || plan.version < 1) {
    throw new Error("Invalid new plan version.");
  }

  if (!decision.id.trim()) {
    throw new Error("The recommendation ID is missing.");
  }

  // The database function saves the plan and acceptance record
  // together, in a single transaction.
  const { data, error } = await supabase
    .rpc("save_plan_version", {
      p_market: market,
      p_expected_version: plan.version - 1,

      p_plan: {
        plan_name: plan.planName,
        trading_style: plan.tradingStyle,
        summary: plan.summary,
        instruments: plan.instruments,
        timeframes: plan.timeframes,
        risk_per_trade: plan.riskPerTrade,
        methodology: plan.methodology,
        market_structure: plan.marketStructure,
        directional_bias: plan.directionalBias,
        key_levels: plan.keyLevels,
        liquidity_concepts: plan.liquidityConcepts,
        entry_models: plan.entryModels,
        exit_models: plan.exitModels,
        max_daily_loss: plan.maxDailyLoss,
        max_trades_per_day: plan.maxTradesPerDay,
        trading_sessions: plan.tradingSessions,
        entry_requirements: plan.entryRequirements,
        exit_requirements: plan.exitRequirements,
        risk_management: plan.riskManagement,
      },

      p_rec_id: decision.id,
      p_rec_title: decision.title,
    })
    .single<{
      version: number;
      updated_at: string;
      plan_name: string;
    }>();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    throw new Error(
      "The saved plan was not returned. Refresh to check whether it saved.",
    );
  }

  return {
    ...plan,
    version: Number(data.version),
    updatedAt: data.updated_at,
    planName: data.plan_name,
  };
}

// ─────────────────────────────────────────────
// PROFILE
// ─────────────────────────────────────────────

type ProfileRow = {
  id: string;
  name: string;
  email: string | null;
  trading_style: string | null;
  bio: string | null;
  created_at: string;
};

const PROFILE_COLUMNS = "id, name, email, trading_style, bio, created_at";

export function mapProfile(row: ProfileRow): Profile {
  return {
    name: row.name || "Trader",
    email: row.email || "",
    tradingStyle: row.trading_style || "",
    bio: row.bio || "",
    createdAt: row.created_at,
  };
}

async function currentUser(): Promise<{ id: string; email: string }> {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw new Error(error.message);
  if (!data.user) throw new Error("Please log in again.");

  return { id: data.user.id, email: data.user.email ?? "" };
}

export async function fetchProfile(): Promise<Profile> {
  const user = await currentUser();

  const { data, error } = await supabase
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .eq("id", user.id)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (data) return mapProfile(data as ProfileRow);

  // No database profile yet: carry over whatever was saved before the
  // profile lived in localStorage, so nothing is lost on the switch.
  const local = getProfile();
  const isDefault =
    local.name === starterProfile.name &&
    local.tradingStyle === starterProfile.tradingStyle &&
    local.bio === starterProfile.bio;

  const { data: inserted, error: insertError } = await supabase
    .from("profiles")
    .insert({
      id: user.id,
      name: isDefault ? "Trader" : local.name,
      email: user.email,
      trading_style: isDefault
        ? starterProfile.tradingStyle
        : local.tradingStyle,
      bio: isDefault ? starterProfile.bio : local.bio,
    })
    .select(PROFILE_COLUMNS)
    .single();

  if (insertError) throw new Error(insertError.message);
  return mapProfile(inserted as ProfileRow);
}

export async function saveProfileToDb(profile: Profile): Promise<Profile> {
  const user = await currentUser();

  // Email always comes from the login, never from the form, so the row cannot
  // drift away from the address the account actually uses.
  const { data, error } = await supabase
    .from("profiles")
    .upsert(
      {
        id: user.id,
        name: profile.name.trim() || "Trader",
        email: user.email,
        trading_style: profile.tradingStyle,
        bio: profile.bio,
      },
      { onConflict: "id" },
    )
    .select(PROFILE_COLUMNS)
    .single();

  if (error) throw new Error(error.message);
  return mapProfile(data as ProfileRow);
}
