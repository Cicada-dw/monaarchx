"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  journalForMarket,
  tradesForMarket,
  type Account,
  type JournalEntry,
  type Market,
  type Trade,
  type TradingPlan,
} from "../store";
import {
  clearDecisionsFromDb,
  fetchAccounts,
  fetchDecisions,
  fetchJournal,
  fetchTrades,
  saveDecisionToDb,
  savePlanAndDecisionToDb,
  saveRecommendationOutcome,
  type DecisionRecord,
  type RecommendationOutcome,
  type TradeOutcomeMetrics,
} from "../lib/supabaseData";

const money = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    n,
  );

const OUTCOMES: { value: RecommendationOutcome; label: string }[] = [
  { value: "improved", label: "Improved" },
  { value: "no_change", label: "No significant change" },
  { value: "declined", label: "Declined" },
  { value: "insufficient_data", label: "Not enough data" },
];

function outcomeLabel(value?: string | null) {
  switch (value) {
    case "improved":
      return "Improved";
    case "no_change":
      return "No significant change";
    case "declined":
      return "Declined";
    case "insufficient_data":
      return "Not enough data";
    default:
      return null;
  }
}

function suggestOutcome(
  before: TradeOutcomeMetrics,
  after: TradeOutcomeMetrics,
): RecommendationOutcome {
  if (before.trades < 3 || after.trades < 3) return "insufficient_data";

  const winDelta = after.winRate - before.winRate;
  const pnlDelta = after.pnl - before.pnl;

  if (winDelta >= 5 && pnlDelta > 0) return "improved";
  if (winDelta <= -5 && pnlDelta < 0) return "declined";
  return "no_change";
}

function OutcomeMini({
  label,
  metrics,
}: {
  label: string;
  metrics?: TradeOutcomeMetrics | null;
}) {
  return (
    <div className="rounded-lg bg-slate-950 p-3">
      <p className="text-xs uppercase text-slate-500">{label}</p>
      <p className="mt-1 text-sm text-slate-300">
        {metrics
          ? `${metrics.trades} trades · ${metrics.winRate.toFixed(0)}% · ${money(
              metrics.pnl,
            )}`
          : "—"}
      </p>
    </div>
  );
}

function SummaryMini({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
      <p className="text-xs uppercase text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </div>
  );
}

type Severity = "good" | "warning";

type Observation = {
  id: string;
  title: string;
  detail: string;
  severity: Severity;
};

type PlanField =
  | "entryRequirements"
  | "riskManagement"
  | "maxTradesPerDay"
  | "tradingSessions";

type Recommendation = {
  id: string;
  title: string;
  observation: string;
  weakness: string;
  suggestion: string;
  evidence: string[];
  field: PlanField;
  proposedValue: string;
};

const fieldLabels: Record<PlanField, string> = {
  entryRequirements: "Entry Requirements",
  riskManagement: "Risk Management",
  maxTradesPerDay: "Maximum Trades Per Day",
  tradingSessions: "Trading Sessions",
};

const fieldLayers: Record<PlanField, "Model" | "Plan"> = {
  entryRequirements: "Model",
  riskManagement: "Plan",
  maxTradesPerDay: "Plan",
  tradingSessions: "Plan",
};

function errorMessage(problem: unknown): string {
  if (problem instanceof Error) {
    return problem.message;
  }

  return "Something went wrong. Please reload and try again.";
}

function dailyLimit(text: string): number | null {
  const firstLine = text.split(/\r?\n/)[0]?.trim() || "";

  // Supports values such as:
  // "2", "2 trades", "2 trades maximum", "2 trades per day".
  // Ambiguous text is not treated as a confirmed numerical limit.
  const match = firstLine.match(
    /^(\d+)(?:\s+trades?)?(?:\s+(?:maximum|max|per day))?[.!]?$/i,
  );

  if (!match) return null;

  const limit = Number(match[1]);

  return Number.isSafeInteger(limit) && limit >= 0 ? limit : null;
}

function tradeEvidence(trade: Trade, accounts: Account[]): string {
  const currency = accounts.find(
    (account) => account.id === trade.accountId,
  )?.currency;

  // Explicit string type allows both a status and formatted P&L.
  let result: string = trade.status;

  if (trade.pnl !== null) {
    if (currency) {
      try {
        result = new Intl.NumberFormat("en-US", {
          style: "currency",
          currency,
          currencyDisplay: "code",
          signDisplay: "exceptZero",
        }).format(trade.pnl);
      } catch {
        result = `${trade.pnl} (currency unknown)`;
      }
    } else {
      result = `${trade.pnl} (currency unknown)`;
    }
  }

  return `${trade.date} · ${trade.instrument} ${trade.direction} · ${result}`;
}

function journalEvidence(entry: JournalEntry): string {
  const note = entry.mistakes?.trim() || entry.content.trim();

  return `${entry.date} · ${entry.title}: ${note.slice(0, 180)}`;
}

// ─────────────────────────────────────────────
// OBSERVATIONS
// ─────────────────────────────────────────────

function generateObservations(
  trades: Trade[],
  journal: JournalEntry[],
): Observation[] {
  const closed = trades.filter(
    (trade) => trade.status === "Closed" && trade.pnl !== null,
  );

  const broken = closed.filter((trade) => !trade.compliant);

  const lessonCount = journal.filter((entry) =>
    Boolean(entry.lessons?.trim()),
  ).length;

  const observations: Observation[] = [
    {
      id: "sample",
      title: "Available records",
      detail:
        `${closed.length} closed trades and ${journal.length} journal entries ` +
        "are available in this market. Small samples do not establish a reliable trading edge.",
      severity: "warning",
    },
  ];

  if (closed.length > 0) {
    observations.push({
      id: "compliance",
      title: "Self-reported plan compliance",
      detail:
        `${closed.length - broken.length} of ${closed.length} closed trades ` +
        "were marked as following the plan. These labels do not identify which individual rule was followed or broken.",
      severity: broken.length === 0 ? "good" : "warning",
    });
  }

  if (lessonCount > 0) {
    observations.push({
      id: "lessons",
      title: "Lessons recorded",
      detail:
        `${lessonCount} journal entries include a lesson. ` +
        "Review these alongside the relevant trades before changing your plan.",
      severity: "good",
    });
  }

  return observations;
}

// ─────────────────────────────────────────────
// RULES-BASED RECOMMENDATIONS
// ─────────────────────────────────────────────

function generateRecommendations(
  trades: Trade[],
  journal: JournalEntry[],
  accounts: Account[],
  plan: TradingPlan,
  market: Market,
): Recommendation[] {
  const closed = trades.filter(
    (trade) => trade.status === "Closed" && trade.pnl !== null,
  );

  // This is only a display threshold, not statistical validation.
  if (closed.length < 3) return [];

  const recommendations: Recommendation[] = [];

  function addRecommendation(
    kind: string,
    details: Omit<Recommendation, "id" | "proposedValue">,
    rule: string,
  ) {
    const current = plan[details.field].trim();

    // Avoid proposing a rule that is already present.
    if (current.includes(rule)) return;

    recommendations.push({
      ...details,
      id: `${market}-v${plan.version}-${kind}`,
      proposedValue: current ? `${current}\n\n${rule}` : rule,
    });
  }

  // 1. Plan compliance review
  const broken = closed.filter((trade) => !trade.compliant);

  if (broken.length > 0) {
    addRecommendation(
      "review-compliance",
      {
        title: "Review requirements before submitting an order",
        observation: `${broken.length} closed trades were marked as not following the plan.`,
        weakness:
          "The compliance flag identifies a mismatch, but does not tell us which rule was missed or why.",
        suggestion:
          "Add a short pre-entry review using your existing requirements.",
        evidence: broken
          .slice(0, 4)
          .map((trade) => tradeEvidence(trade, accounts)),
        field: "entryRequirements",
      },
      "Before submitting an order, review the entry requirements in my approved plan and document any exception.",
    );
  }

  // 2. Current daily trade limit
  const limit = dailyLimit(plan.maxTradesPerDay);
  const byDay = new Map<string, Trade[]>();

  for (const trade of trades) {
    const key = trade.date.slice(0, 10);
    const records = byDay.get(key) || [];

    records.push(trade);
    byDay.set(key, records);
  }

  const exceeded = [...byDay.entries()].filter(
    ([, records]) => limit !== null && records.length > limit,
  );

  if (limit !== null && exceeded.length > 0) {
    addRecommendation(
      "daily-limit",
      {
        title: "Review days above your current trade limit",
        observation: `${exceeded.length} recorded days exceed the current limit of ${limit} trades.`,
        weakness:
          "This compares historical activity with today's plan. It does not prove the same limit existed on those dates.",
        suggestion:
          "Add a reminder to check the day's entry count before a new order.",
        evidence: exceeded
          .slice(0, 4)
          .map(
            ([date, records]) => `${date}: ${records.length} trades entered`,
          ),
        field: "maxTradesPerDay",
      },
      `Before another entry, check today's executed-trade count against my current limit of ${limit}.`,
    );
  }

  // 3. Recorded journal mistakes
  const mistakes = journal.filter((entry) => Boolean(entry.mistakes?.trim()));

  if (mistakes.length >= 2) {
    addRecommendation(
      "journal-review",
      {
        title: "Bring recorded mistakes into the pre-trade review",
        observation: `${mistakes.length} journal entries contain a recorded mistake.`,
        weakness:
          "Several entries mention mistakes, but this simple check does not establish that they are the same recurring mistake.",
        suggestion:
          "Review recent lessons before entry and identify any relevant checklist changes.",
        evidence: mistakes.slice(0, 4).map(journalEvidence),
        field: "entryRequirements",
      },
      "Before entry, review recent journal mistakes and lessons, and check whether any are relevant to the current setup.",
    );
  }

  // 4. Self-rated discipline
  const rated = journal.filter(
    (entry) =>
      typeof entry.discipline === "number" &&
      Number.isFinite(entry.discipline) &&
      entry.discipline >= 1 &&
      entry.discipline <= 10,
  );

  const averageDiscipline = rated.length
    ? rated.reduce((sum, entry) => sum + (entry.discipline ?? 0), 0) /
      rated.length
    : null;

  if (
    rated.length >= 3 &&
    averageDiscipline !== null &&
    averageDiscipline < 6
  ) {
    addRecommendation(
      "discipline-review",
      {
        title: "Add a pre-session discipline check",
        observation: `Average self-rated discipline is ${averageDiscipline.toFixed(1)}/10 across ${rated.length} entries.`,
        weakness:
          "These are subjective ratings, not evidence that discipline caused a particular loss.",
        suggestion:
          "Record your readiness to follow the plan before starting a session.",
        evidence: rated
          .slice(0, 4)
          .map(
            (entry) =>
              `${entry.date} · ${entry.title} · Discipline ${entry.discipline}/10`,
          ),
        field: "riskManagement",
      },
      "Before the session, record my emotional state and readiness to follow the plan, then review whether I should trade.",
    );
  }

  // 5. Multiple entries on dates containing a realized loss.
  // Date-only records cannot establish the order of these events.
  const lossDates = new Set(
    closed
      .filter((trade) => (trade.pnl ?? 0) < 0)
      .map((trade) => (trade.exitDate || trade.date).slice(0, 10)),
  );

  const busyLossDates = [...byDay.entries()].filter(
    ([date, records]) => records.length > 1 && lossDates.has(date),
  );

  if (busyLossDates.length > 0) {
    addRecommendation(
      "post-loss-review",
      {
        title: "Consider a brief review after a loss",
        observation: `${busyLossDates.length} dates contain both a realized loss and multiple trade entries.`,
        weakness:
          "Dates alone cannot show whether the entries happened after the loss or whether they were emotional.",
        suggestion:
          "Consider documenting a post-loss review before deciding on another setup.",
        evidence: busyLossDates
          .slice(0, 4)
          .map(
            ([date, records]) =>
              `${date}: ${records.length} entries; at least one loss closed that day`,
          ),
        field: "riskManagement",
      },
      "After a loss, write a brief review of plan compliance before deciding whether to take another setup.",
    );
  }

  // 6. Session review
  const sessionGroups = new Map<string, Trade[]>();

  for (const trade of closed) {
    const session = trade.session?.trim();
    if (!session) continue;

    const records = sessionGroups.get(session) || [];

    records.push(trade);
    sessionGroups.set(session, records);
  }

  const reviewSession = [...sessionGroups.entries()].find(
    ([, records]) =>
      records.length >= 5 &&
      records.filter((trade) => (trade.pnl ?? 0) < 0).length >
        records.filter((trade) => (trade.pnl ?? 0) > 0).length,
  );

  if (reviewSession) {
    const [session, records] = reviewSession;

    addRecommendation(
      "session-review",
      {
        title: `Review execution during ${session}`,
        observation: `${session} has more losing than winning trades in a sample of ${records.length}.`,
        weakness:
          "Win/loss counts do not account for trade size or payoff. This does not establish that the session is unprofitable.",
        suggestion:
          "Review the session's setups and execution before deciding whether its rules should change.",
        evidence: records
          .slice(0, 4)
          .map((trade) => tradeEvidence(trade, accounts)),
        field: "tradingSessions",
      },
      `Review ${session} setups, execution and risk-adjusted results before changing my allowed trading sessions.`,
    );
  }

  return recommendations;
}

// ─────────────────────────────────────────────
// COMPONENT
// ─────────────────────────────────────────────

export default function AIImprovements({
  market,
  plan,
  onPlanUpdated,
}: {
  market: Market;
  plan: TradingPlan;
  onPlanUpdated: (updatedPlan: TradingPlan) => void;
}) {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [journal, setJournal] = useState<JournalEntry[]>([]);
  const [decisions, setDecisions] = useState<Record<string, DecisionRecord>>(
    {},
  );

  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [message, setMessage] = useState("");
  const [reload, setReload] = useState(0);

  const busyRef = useRef(false);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setLoadError("");

      try {
        const [allAccounts, allTrades, allJournal, savedDecisions] =
          await Promise.all([
            fetchAccounts(),
            fetchTrades(),
            fetchJournal(),
            fetchDecisions(market),
          ]);

        if (!active) return;

        setAccounts(allAccounts);
        setTrades(tradesForMarket(allTrades, market));
        setJournal(journalForMarket(allJournal, market));
        setDecisions(savedDecisions);
      } catch (problem) {
        if (active) {
          setLoadError(errorMessage(problem));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [market, plan.version, reload]);

  const observations = useMemo(
    () => generateObservations(trades, journal),
    [trades, journal],
  );

  const recommendations = useMemo(
    () => generateRecommendations(trades, journal, accounts, plan, market),
    [trades, journal, accounts, plan, market],
  );

  const history = Object.values(decisions).sort(
    (a, b) =>
      b.decidedAt.localeCompare(a.decidedAt) ||
      (b.createdVersion ?? 0) - (a.createdVersion ?? 0),
  );

  const accepted = history.filter((decision) => decision.status === "accepted");
  const outcomeCounts = {
    improved: accepted.filter((d) => d.outcome === "improved").length,
    declined: accepted.filter((d) => d.outcome === "declined").length,
    no_change: accepted.filter((d) => d.outcome === "no_change").length,
    insufficient_data: accepted.filter(
      (d) => d.outcome === "insufficient_data",
    ).length,
  };
  const pendingOutcomes =
    accepted.length -
    (outcomeCounts.improved +
      outcomeCounts.declined +
      outcomeCounts.no_change +
      outcomeCounts.insufficient_data);

  async function handleAccept(rec: Recommendation) {
    if (busyRef.current || decisions[rec.id]) return;

    const confirmed = window.confirm(
      `Apply "${rec.title}" to your ${market} plan?\n\nThis creates a new plan version.`,
    );

    if (!confirmed) return;

    busyRef.current = true;
    setBusyId(rec.id);
    setActionError("");
    setMessage("");

    try {
      // The database function saves both records in one transaction.
      const saved = await savePlanAndDecisionToDb(
        {
          ...plan,
          [rec.field]: rec.proposedValue,
          version: plan.version + 1,
          updatedAt: new Date().toISOString().slice(0, 10),
        },
        market,
        {
          id: rec.id,
          title: rec.title,
        },
      );

      setDecisions((previous) => ({
        ...previous,
        [rec.id]: {
          id: rec.id,
          title: rec.title,
          status: "accepted",
          decidedAt: saved.updatedAt,
          createdVersion: saved.version,
        },
      }));

      setMessage(`Accepted. Plan version ${saved.version} was saved.`);

      onPlanUpdated(saved);
    } catch (problem) {
      setActionError(
        `${errorMessage(problem)} Reload the page before retrying so you can check the latest saved plan and decisions.`,
      );
    } finally {
      busyRef.current = false;
      setBusyId("");
    }
  }

  async function handleReject(rec: Recommendation) {
    if (busyRef.current || decisions[rec.id]) return;

    busyRef.current = true;
    setBusyId(rec.id);
    setActionError("");
    setMessage("");

    const decision: DecisionRecord = {
      id: rec.id,
      title: rec.title,
      status: "rejected",
      decidedAt: new Date().toISOString().slice(0, 10),
    };

    try {
      await saveDecisionToDb(market, decision);

      setDecisions((previous) => ({
        ...previous,
        [rec.id]: decision,
      }));

      setMessage("Recommendation rejected. Your plan was not changed.");
    } catch (problem) {
      setActionError(
        `${errorMessage(problem)} Reload the page to check the saved decision before retrying.`,
      );
    } finally {
      busyRef.current = false;
      setBusyId("");
    }
  }

  function outcomeMetrics(
    from: string,
    side: "before" | "after",
  ): TradeOutcomeMetrics {
    const closed = trades.filter(
      (trade) =>
        trade.status === "Closed" &&
        trade.pnl !== null &&
        (side === "before" ? trade.date < from : trade.date >= from),
    );
    const wins = closed.filter((trade) => (trade.pnl ?? 0) > 0).length;

    return {
      trades: closed.length,
      winRate: closed.length > 0 ? (wins / closed.length) * 100 : 0,
      pnl: closed.reduce((sum, trade) => sum + (trade.pnl ?? 0), 0),
    };
  }

  function buildSummary(
    outcome: RecommendationOutcome,
    before: TradeOutcomeMetrics,
    after: TradeOutcomeMetrics,
  ) {
    if (outcome === "insufficient_data") {
      return "Not enough trades on either side to judge this recommendation.";
    }

    return [
      `${before.trades} → ${after.trades} closed trades`,
      `win rate ${before.winRate.toFixed(0)}% → ${after.winRate.toFixed(0)}%`,
      `net ${money(before.pnl)} → ${money(after.pnl)}`,
    ].join(" · ");
  }

  async function handleOutcome(
    rec: Recommendation,
    decision: DecisionRecord,
    outcome: RecommendationOutcome,
  ) {
    if (busyRef.current) return;

    busyRef.current = true;
    setBusyId(rec.id);
    setActionError("");
    setMessage("");

    try {
      const before = outcomeMetrics(decision.decidedAt, "before");
      const after = outcomeMetrics(decision.decidedAt, "after");
      const summary = buildSummary(outcome, before, after);

      await saveRecommendationOutcome(
        market,
        rec.id,
        outcome,
        before,
        after,
        summary,
      );

      setDecisions((previous) => ({
        ...previous,
        [rec.id]: {
          ...decision,
          outcome,
          measuredAt: new Date().toISOString().slice(0, 10),
          baseline: before,
          followup: after,
          summary,
        },
      }));
      setMessage("Outcome saved.");
    } catch (problem) {
      setActionError(errorMessage(problem));
    } finally {
      busyRef.current = false;
      setBusyId("");
    }
  }

  async function handleClearHistory() {
    if (busyRef.current) return;

    const confirmed = window.confirm(
      `Clear ${market} recommendation decisions?\n\nYour saved trading plan versions will remain.`,
    );

    if (!confirmed) return;

    busyRef.current = true;
    setBusyId("clear");
    setActionError("");
    setMessage("");

    try {
      await clearDecisionsFromDb(market);

      setDecisions({});
      setMessage("Decision history cleared. Plan versions were not deleted.");
    } catch (problem) {
      setActionError(errorMessage(problem));
    } finally {
      busyRef.current = false;
      setBusyId("");
    }
  }

  if (loading) {
    return (
      <p role="status" className="mt-6 text-sm text-slate-400">
        Loading {market} review data...
      </p>
    );
  }

  if (loadError) {
    return (
      <div
        role="alert"
        className="mt-6 rounded-xl border border-red-400/30 bg-slate-900 p-4"
      >
        <p className="text-sm text-red-400">{loadError}</p>

        <button
          type="button"
          onClick={() => setReload((value) => value + 1)}
          className="mt-3 min-h-11 rounded-lg bg-blue-400 px-4 text-sm font-medium text-black hover:bg-blue-300"
        >
          Retry loading
        </button>
      </div>
    );
  }

  const busy = busyId !== "";

  return (
    <div className="mt-6 space-y-6" aria-busy={busy}>
      <div className="rounded-xl border border-blue-400/20 bg-blue-400/5 p-4">
        <h2 className="font-medium text-blue-400">
          {market} rules-based review
        </h2>

        <p className="mt-2 text-sm leading-relaxed text-slate-300">
          This uses programmed checks, not an AI model yet. It reads this
          market&apos;s Supabase records. Suggestions never change your plan
          without your approval.
        </p>
      </div>

      {actionError && (
        <div role="alert" className="rounded-lg border border-red-400/30 p-4">
          <p className="text-sm text-red-400">{actionError}</p>

          <button
            type="button"
            disabled={busy}
            onClick={() => window.location.reload()}
            className="mt-3 min-h-11 rounded-lg border border-slate-700 px-4 text-sm hover:bg-slate-800 disabled:opacity-50"
          >
            Reload page
          </button>
        </div>
      )}

      {message && (
        <p role="status" className="text-sm text-emerald-400">
          {message}
        </p>
      )}

      {/* Observations */}
      <section>
        <h2 className="text-lg font-semibold">Performance observations</h2>

        <div className="mt-4 space-y-3">
          {observations.map((observation) => (
            <article
              key={observation.id}
              className="rounded-xl border border-slate-800 bg-slate-900 p-4"
            >
              <h3
                className={`font-medium ${
                  observation.severity === "good"
                    ? "text-emerald-400"
                    : "text-blue-400"
                }`}
              >
                {observation.title}
              </h3>

              <p className="mt-2 text-sm leading-relaxed text-slate-400">
                {observation.detail}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Recommendations */}
      <section>
        <h2 className="text-lg font-semibold">Suggested improvements</h2>

        <p className="mt-1 text-sm text-slate-400">
          Review the proposed text and supporting records before accepting.
        </p>

        {recommendations.length === 0 && (
          <p className="mt-4 rounded-xl border border-slate-800 bg-slate-900 p-4 text-sm leading-relaxed text-slate-400">
            No suggestions match the current checks. Trade-based suggestions
            require at least three closed trades; this is only a display
            threshold, not proof that the sample is sufficient.
          </p>
        )}

        <div className="mt-4 space-y-4">
          {recommendations.map((rec) => {
            const decision = decisions[rec.id];

            return (
              <article
                key={rec.id}
                className="rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold">{rec.title}</h3>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs ${
                        rec.field === "entryRequirements"
                          ? "bg-purple-400/10 text-purple-300"
                          : "bg-blue-400/10 text-blue-300"
                      }`}
                      title={
                        rec.field === "entryRequirements"
                          ? "How you trade"
                          : "How you manage trading"
                      }
                    >
                      {fieldLayers[rec.field]}
                    </span>
                  </div>

                  {decision && (
                    <span className="rounded-full bg-slate-800 px-3 py-1 text-xs text-blue-400">
                      {decision.status === "accepted"
                        ? `Accepted · Version ${decision.createdVersion}`
                        : "Rejected"}
                    </span>
                  )}
                </div>

                <p className="mt-3 text-sm text-slate-300">{rec.observation}</p>

                <p className="mt-2 text-sm text-slate-400">
                  <span className="font-medium text-slate-300">
                    Review point:{" "}
                  </span>
                  {rec.weakness}
                </p>

                <p className="mt-2 text-sm text-slate-400">{rec.suggestion}</p>

                <div className="mt-4 grid gap-4 lg:grid-cols-2">
                  <div className="min-w-0 rounded-lg bg-slate-950 p-4">
                    <p className="text-xs font-semibold uppercase text-blue-400">
                      Proposed {fieldLabels[rec.field]}
                    </p>

                    <p className="mt-2 whitespace-pre-wrap wrap-break-word text-sm text-slate-300">
                      {rec.proposedValue}
                    </p>
                  </div>

                  <div className="min-w-0 rounded-lg bg-slate-950 p-4">
                    <p className="text-xs font-semibold uppercase text-blue-400">
                      Supporting records
                    </p>

                    <ul className="mt-2 list-disc space-y-2 pl-5 text-sm text-slate-400">
                      {rec.evidence.map((item, index) => (
                        <li key={index} className="wrap-break-word">
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {!decision && (
                                  <div className="mt-4 flex flex-wrap gap-3">
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => void handleAccept(rec)}
                                      className="min-h-11 rounded-lg bg-blue-400 px-4 text-sm font-medium text-black hover:bg-blue-300 disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                      {busyId === rec.id
                                        ? "Saving..."
                                        : "Accept & Create Version"}
                                    </button>

                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => void handleReject(rec)}
                                      className="min-h-11 rounded-lg border border-slate-700 px-4 text-sm hover:bg-slate-800 disabled:opacity-50"
                                    >
                                      Reject
                                    </button>
                                  </div>
                                )}

                                {decision?.status === "accepted" && (
                                  <div className="mt-4 rounded-lg border border-blue-400/20 bg-blue-400/5 p-4">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <p className="text-sm font-medium text-blue-300">
                                        {decision.outcome
                                          ? "Outcome recorded"
                                          : "Tracking this recommendation"}
                                      </p>
                                      <p className="text-xs text-slate-400">
                                        Since {decision.decidedAt}
                                        {decision.measuredAt
                                          ? ` · measured ${decision.measuredAt}`
                                          : ""}
                                      </p>
                                    </div>

                                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                                                          <OutcomeMini
                                                            label="Before"
                                                            metrics={
                                                              decision.baseline ??
                                                              outcomeMetrics(decision.decidedAt, "before")
                                                            }
                                                          />
                                                          <OutcomeMini
                                                            label="After"
                                                            metrics={
                                                              decision.followup ??
                                                              outcomeMetrics(decision.decidedAt, "after")
                                                            }
                                                          />
                                                        </div>

                                                        {!decision.outcome && (
                                                          <p className="mt-2 text-xs text-slate-500">
                                                            Live numbers update as you close trades.
                                                          </p>
                                                        )}

                                    {decision.outcome ? (
                                      <p className="mt-3 text-sm text-slate-300">
                                        {decision.summary ?? "Outcome recorded."}
                                      </p>
                                    ) : (
                                      <>
                                        <p className="mt-3 text-xs text-slate-400">
                                          Compare trades before and after the change. You need
                                          a few trades on each side before the result means
                                          much.
                                        </p>
                                        <div className="mt-3 flex flex-wrap gap-2">
                                                                  <button
                                                                    type="button"
                                                                    disabled={busy}
                                                                    onClick={() => {
                                                                      const before = outcomeMetrics(
                                                                        decision.decidedAt,
                                                                        "before",
                                                                      );
                                                                      const after = outcomeMetrics(
                                                                        decision.decidedAt,
                                                                        "after",
                                                                      );
                                                                      void handleOutcome(
                                                                        rec,
                                                                        decision,
                                                                        suggestOutcome(before, after),
                                                                      );
                                                                    }}
                                                                    className="min-h-9 rounded-lg bg-blue-400/15 px-3 text-sm font-medium text-blue-300 hover:bg-blue-400/25 disabled:opacity-50"
                                                                  >
                                                                    {busyId === rec.id ? "Saving..." : "Auto-evaluate"}
                                                                  </button>

                                                                  {OUTCOMES.map((option) => (
                                            <button
                                              key={option.value}
                                              type="button"
                                              disabled={busy}
                                              onClick={() =>
                                                void handleOutcome(rec, decision, option.value)
                                              }
                                              className="min-h-9 rounded-lg border border-slate-700 px-3 text-sm text-slate-300 hover:bg-slate-800 disabled:opacity-50"
                                            >
                                              {busyId === rec.id ? "Saving..." : option.label}
                                            </button>
                                          ))}
                                        </div>
                                      </>
                                    )}
                                  </div>
                                )}
                              </article>
            );
          })}
        </div>
      </section>

      {/* Outcome summary */}
      <section>
        <h2 className="text-lg font-semibold">Outcome summary</h2>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <SummaryMini label="Accepted" value={String(accepted.length)} />
          <SummaryMini label="Improved" value={String(outcomeCounts.improved)} />
          <SummaryMini label="Declined" value={String(outcomeCounts.declined)} />
          <SummaryMini label="No change" value={String(outcomeCounts.no_change)} />
        </div>

        <p className="mt-2 text-xs text-slate-500">
          {outcomeCounts.insufficient_data} recommendation(s) marked not enough
          data. {pendingOutcomes} accepted recommendation(s) not yet measured.
        </p>
      </section>

      {/* Decision history */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Decision history</h2>

          {history.length > 0 && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleClearHistory()}
              className="min-h-11 rounded-lg border border-slate-700 px-3 text-sm hover:bg-slate-800 disabled:opacity-50"
            >
              {busyId === "clear" ? "Clearing..." : "Clear decisions"}
            </button>
          )}
        </div>

        <p className="mt-1 text-xs text-slate-400">
          Saved to your Supabase account for {market}.
        </p>

        <div className="mt-4 space-y-3">
          {history.length === 0 && (
            <p className="text-sm text-slate-400">No decisions yet.</p>
          )}

          {history.map((decision) => (
            <article
              key={decision.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900 p-4"
            >
              <div className="min-w-0">
                <p className="wrap-break-word text-sm font-medium">
                  {decision.title}
                </p>

                <p className="mt-1 text-xs text-slate-400">
                  {decision.decidedAt}
                </p>

                {decision.outcome && (
                  <p className="mt-1 text-xs text-slate-400">
                    {outcomeLabel(decision.outcome)}
                    {decision.measuredAt ? ` · ${decision.measuredAt}` : ""}
                  </p>
                )}
              </div>

              <span
                className={`text-xs ${
                  decision.status === "accepted"
                    ? "text-emerald-400"
                    : "text-slate-400"
                }`}
              >
                {decision.status === "accepted"
                  ? `Accepted · Version ${decision.createdVersion}`
                  : "Rejected"}
              </span>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}