import type { Trade, JournalEntry, TradingPlan } from "./store";
import type { Insight } from "./insights";
import { breakdown, tradingBehaviour } from "./stats";

const money = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    n,
  );

type PlanTextField = Exclude<keyof TradingPlan, "version" | "updatedAt">;

export type AIRecommendation = {
  id: string;
  severity: Insight["severity"];
  title: string;
  observation: string;
  weakness: string;
  suggestion: string;
  evidence: string[];
  field: PlanTextField;
  proposedValue: string;
};

function appendRule(current: string, rule: string) {
  const clean = (current ?? "").trim();
  if (!clean) return rule;
  if (clean.includes(rule)) return clean;
  return `${clean}\n\n${rule}`;
}

function tradeEvidence(t: Trade): string {
  const pnlText =
    t.pnl === null ? "Open" : `${t.pnl >= 0 ? "+" : ""}${money(t.pnl)}`;
  const planText = t.compliant ? "plan followed" : "plan broken";
  const session = t.session ? ` · ${t.session}` : "";
  return `${t.date} · ${t.instrument} ${t.direction} · ${pnlText} · ${planText}${session}`;
}

function journalEvidence(e: JournalEntry): string {
  const mistake = e.mistakes ? ` · Mistake: ${e.mistakes}` : "";
  return `${e.date} · ${e.category}: ${e.title}${mistake}`;
}

function today() {
  return new Date().toISOString().split("T")[0];
}

export function applyRecommendationToPlan(
  plan: TradingPlan,
  rec: AIRecommendation,
): TradingPlan {
  const next: TradingPlan = {
    ...plan,
    version: plan.version + 1,
    updatedAt: today(),
  };

  // TypeScript-safe way to update one string field from the recommendation
  (next as unknown as Record<string, string | number>)[rec.field] =
    rec.proposedValue;

  return next;
}

export function generateRecommendations(
  trades: Trade[],
  journal: JournalEntry[],
  plan: TradingPlan,
): AIRecommendation[] {
  const recs: AIRecommendation[] = [];
  const closed = trades.filter((t) => t.status === "Closed" && t.pnl !== null);

  if (closed.length < 3) return recs;

  const version = plan.version;

  // 1. Broken-plan trades that lost money
  const brokenLosses = closed.filter((t) => !t.compliant && (t.pnl ?? 0) < 0);

  if (brokenLosses.length > 0) {
    const totalLoss = Math.abs(
      brokenLosses.reduce((sum, t) => sum + (t.pnl ?? 0), 0),
    );

    const linkedJournal = journal.filter(
      (e) => e.tradeId && brokenLosses.some((t) => t.id === e.tradeId),
    );

    recs.push({
      id: `v${version}-broken-plan-losses`,
      severity: "bad",
      title: "Add a hard confirmation rule before entry",
      observation: `${brokenLosses.length} closed trade(s) broke your plan and lost ${money(totalLoss)} combined.`,
      weakness:
        "Execution is happening before your entry requirements are fully confirmed.",
      suggestion:
        "Append a non-negotiable confirmation rule to Entry Requirements.",
      evidence: [
        ...brokenLosses.slice(0, 4).map(tradeEvidence),
        ...(linkedJournal.length
          ? linkedJournal.slice(0, 2).map(journalEvidence)
          : ["No linked journal entry for these trades."]),
      ],
      field: "entryRequirements",
      proposedValue: appendRule(
        plan.entryRequirements,
        "AI-approved rule: No trade unless HTF bias, liquidity sweep, BOS/CHoCH, minimum 1:2 R:R, and checklist are all confirmed.",
      ),
    });
  }

  const behaviour = tradingBehaviour(trades);

  const sorted = [...closed].sort((a, b) =>
    (a.exitDate ?? a.date).localeCompare(b.exitDate ?? b.date),
  );

  // 2. Possible revenge trading
  const revengeEvidence: string[] = [];

  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const curr = sorted[i];

    if ((prev.pnl ?? 0) < 0 && curr.date === prev.date) {
      revengeEvidence.push(
        `${curr.date}: loss on ${prev.instrument} (${money(prev.pnl ?? 0)}) followed by ${curr.instrument} ${curr.direction}`,
      );
    }
  }

  if (behaviour.revengeCount > 0) {
    recs.push({
      id: `v${version}-revenge-trading`,
      severity: "bad",
      title: "Add a cool-down rule after losses",
      observation: `${behaviour.revengeCount} trade(s) were opened on the same day as a previous loss.`,
      weakness:
        "Same-day re-entry after a loss suggests emotional execution or revenge trading.",
      suggestion: "Add a mandatory pause after losses to Risk Management.",
      evidence: revengeEvidence.slice(0, 4),
      field: "riskManagement",
      proposedValue: appendRule(
        plan.riskManagement,
        "AI-approved rule: After any losing trade, stop for 30 minutes. After two losses, trading is finished for the day.",
      ),
    });
  }

  // 3. Overtrading against the plan limit
  const limit = Number(plan.maxTradesPerDay?.match(/\d+/)?.[0] ?? 0);

  if (limit > 0 && behaviour.maxPerDay > limit) {
    const dayMap = new Map<string, Trade[]>();

    closed.forEach((t) => {
      const list = dayMap.get(t.date) ?? [];
      list.push(t);
      dayMap.set(t.date, list);
    });

    const busiestDay = [...dayMap.entries()].sort(
      (a, b) => b[1].length - a[1].length,
    )[0];

    recs.push({
      id: `v${version}-overtrading`,
      severity: "bad",
      title: "Enforce the daily trade limit",
      observation: `Your busiest day had ${behaviour.maxPerDay} closed trades, above your plan limit of ${limit}.`,
      weakness:
        "The maximum trades rule exists but is not being treated as a hard stop.",
      suggestion: "Add a hard-stop reminder to Maximum Trades Per Day.",
      evidence: busiestDay ? busiestDay[1].slice(0, 4).map(tradeEvidence) : [],
      field: "maxTradesPerDay",
      proposedValue: appendRule(
        plan.maxTradesPerDay,
        `AI-approved rule: Hard stop after ${limit} trades per day. No exceptions after a loss.`,
      ),
    });
  }

  // 4. Bad session
  const sessionRows = breakdown(trades, "session").filter(
    (r) => r.label !== "Unknown" && r.trades >= 2,
  );

  if (sessionRows.length >= 2) {
    const best = sessionRows[0];
    const worst = sessionRows[sessionRows.length - 1];

    if (worst.pnl < 0 && best.label !== worst.label) {
      recs.push({
        id: `v${version}-session-leak`,
        severity: "warning",
        title: `Restrict trading away from ${worst.label}`,
        observation: `${best.label} produced ${money(best.pnl)} while ${worst.label} produced ${money(worst.pnl)}.`,
        weakness: `Your ${worst.label} session is leaking performance.`,
        suggestion: "Add a session-focus rule to Trading Sessions.",
        evidence: closed
          .filter((t) => t.session?.trim() === worst.label)
          .slice(0, 4)
          .map(tradeEvidence),
        field: "tradingSessions",
        proposedValue: appendRule(
          plan.tradingSessions,
          `AI-approved rule: Prioritise ${best.label}. Pause ${worst.label} until 20 reviewed trades show positive expectancy.`,
        ),
      });
    }
  }

  // 5. Worst pair
  const pairRows = breakdown(trades, "instrument").filter((r) => r.trades >= 2);

  if (pairRows.length >= 2) {
    const worstPair = pairRows[pairRows.length - 1];

    if (worstPair.pnl < 0) {
      recs.push({
        id: `v${version}-worst-pair`,
        severity: "warning",
        title: `Pause ${worstPair.label} temporarily`,
        observation: `${worstPair.label} is your weakest instrument: ${money(worstPair.pnl)} over ${worstPair.trades} trades.`,
        weakness: "One instrument is repeatedly reducing overall performance.",
        suggestion:
          "Add a temporary instrument-pause rule to Preferred Instruments.",
        evidence: closed
          .filter((t) => t.instrument === worstPair.label)
          .slice(0, 4)
          .map(tradeEvidence),
        field: "instruments",
        proposedValue: appendRule(
          plan.instruments,
          `AI-approved rule: Pause ${worstPair.label} until 20 reviewed sample trades show positive expectancy.`,
        ),
      });
    }
  }

  // 6. Low discipline scores
  const psych = journal.filter((e) => typeof e.discipline === "number");
  const avgDiscipline = psych.length
    ? psych.reduce((sum, e) => sum + (e.discipline ?? 0), 0) / psych.length
    : null;

  if (avgDiscipline !== null && avgDiscipline < 6) {
    const lowDisciplineEntries = psych
      .filter((e) => (e.discipline ?? 10) < 6)
      .slice(0, 4)
      .map(journalEvidence);

    recs.push({
      id: `v${version}-low-discipline`,
      severity: "bad",
      title: "Protect sessions when discipline is low",
      observation: `Your average discipline score is ${avgDiscipline.toFixed(1)}/10.`,
      weakness:
        "Low discipline ratings often appear before impulsive entries and rule breaks.",
      suggestion: "Add a pre-trade emotional state rule to Risk Management.",
      evidence: lowDisciplineEntries,
      field: "riskManagement",
      proposedValue: appendRule(
        plan.riskManagement,
        "AI-approved rule: If discipline is rated below 6/10 before a trade, do not trade that session.",
      ),
    });
  }

  // 7. Recurring journal mistakes
  const mistakeEntries = journal.filter(
    (e) => e.mistakes && e.mistakes.trim().length > 3,
  );

  if (mistakeEntries.length >= 2) {
    const examples = mistakeEntries
      .slice(0, 2)
      .map((e) => `"${(e.mistakes ?? "").slice(0, 60)}"`)
      .join("; ");

    recs.push({
      id: `v${version}-recurring-mistakes`,
      severity: "warning",
      title: "Turn recurring mistakes into checklist gates",
      observation: `${mistakeEntries.length} journal entries recorded mistakes: ${examples}.`,
      weakness:
        "The same types of mistakes are being noticed after the trade instead of blocked before entry.",
      suggestion: "Add a pre-entry journal-review rule to Entry Requirements.",
      evidence: mistakeEntries.slice(0, 4).map(journalEvidence),
      field: "entryRequirements",
      proposedValue: appendRule(
        plan.entryRequirements,
        "AI-approved rule: Before every entry, review the last 3 journal mistakes and confirm none are present.",
      ),
    });
  }

  return recs.slice(0, 6);
}
