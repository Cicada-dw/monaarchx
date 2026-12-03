import type { Trade, JournalEntry } from "./store";
import { breakdown, tradingBehaviour } from "./stats";

const money = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);

export type Insight = {
  id: string;
  severity: "good" | "warning" | "bad";
  title: string;
  detail: string;
};

export function generateInsights(
  trades: Trade[],
  journal: JournalEntry[]
): Insight[] {
  const insights: Insight[] = [];
  const closed = trades.filter((t) => t.status === "Closed" && t.pnl !== null);

  if (closed.length < 3) {
    return [
      {
        id: "not-enough-data",
        severity: "warning",
        title: "Not enough data yet",
        detail: `Close at least 3 trades and write journal entries. You currently have ${closed.length} closed trade(s) and ${journal.length} journal entr${journal.length === 1 ? "y" : "ies"}.`,
      },
    ];
  }

  // 1. Plan compliance vs profit
  const compliant = closed.filter((t) => t.compliant);
  const broken = closed.filter((t) => !t.compliant);
  const compliantPnl = compliant.reduce((s, t) => s + (t.pnl ?? 0), 0);
  const brokenPnl = broken.reduce((s, t) => s + (t.pnl ?? 0), 0);

  if (broken.length > 0 && brokenPnl < 0) {
    insights.push({
      id: "compliance-cost",
      severity: "bad",
      title: "Breaking your plan is costing you money",
      detail: `${broken.length} closed trade(s) broke your plan and lost ${money(Math.abs(brokenPnl))} combined. Trades that followed your plan netted ${compliantPnl >= 0 ? "+" : ""}${money(compliantPnl)}.`,
    });
  } else if (broken.length > 0) {
    insights.push({
      id: "compliance-warning",
      severity: "warning",
      title: "Broken-plan trades happened to be profitable",
      detail: `${broken.length} trade(s) broke your plan but still made ${money(brokenPnl)}. Profit from breaking rules reinforces bad habits — treat this as luck, not skill.`,
    });
  } else {
    insights.push({
      id: "compliance-good",
      severity: "good",
      title: "Clean execution",
      detail: `All ${compliant.length} closed trades followed your trading plan. Protect this streak.`,
    });
  }

  // 2. Recurring mistakes in journal
  const mistakeEntries = journal.filter(
    (e) => e.mistakes && e.mistakes.trim().length > 3
  );
  if (mistakeEntries.length >= 2) {
    const examples = mistakeEntries
      .slice(0, 3)
      .map((e) => `"${e.mistakes!.slice(0, 60)}"`)
      .join(", ");
    insights.push({
      id: "recurring-mistakes",
      severity: "warning",
      title: "Recurring mistakes in your journal",
      detail: `${mistakeEntries.length} entries recorded a mistake: ${examples}. Turn the fixes into explicit checklist items so they're enforced before entry.`,
    });
  }

  // 3. Lessons being captured
  const lessons = journal.filter(
    (e) => e.lessons && e.lessons.trim().length > 3
  );
  if (lessons.length >= 3) {
    insights.push({
      id: "lessons",
      severity: "good",
      title: "You're extracting lessons consistently",
      detail: `${lessons.length} journal entries include a lesson. Review them weekly — if the same lesson repeats, the problem is still unsolved.`,
    });
  }

  // 4. Low discipline trend
  const psych = journal.filter((e) => typeof e.discipline === "number");
  const avgDiscipline = psych.length
    ? psych.reduce((s, e) => s + (e.discipline ?? 0), 0) / psych.length
    : null;
  if (avgDiscipline !== null && avgDiscipline < 6) {
    insights.push({
      id: "discipline",
      severity: "bad",
      title: "Discipline scores are low",
      detail: `Your average discipline rating is ${avgDiscipline.toFixed(1)}/10 across ${psych.length} entries. Low discipline usually precedes losing streaks — consider cutting size or stopping for the day after a loss.`,
    });
  }

  // 5. Dominant negative emotion
  const emotionCounts = new Map<string, number>();
  journal.forEach((e) => {
    if (e.emotion)
      emotionCounts.set(e.emotion, (emotionCounts.get(e.emotion) ?? 0) + 1);
  });
  const negative = ["Impatient", "Frustrated", "Fearful", "Greedy"];
  const topEmotion = [...emotionCounts.entries()].sort(
    (a, b) => b[1] - a[1]
  )[0];
  if (topEmotion && negative.includes(topEmotion[0]) && topEmotion[1] >= 2) {
    insights.push({
      id: "emotion",
      severity: "warning",
      title: `"${topEmotion[0]}" is your most logged emotion`,
      detail: `It appears ${topEmotion[1]} times in your journal. Note what triggered it each time — the pattern usually points to a specific market condition or time of day.`,
    });
  }

  // 6. Revenge trading
  const behaviour = tradingBehaviour(trades);
  if (behaviour.revengeCount > 0) {
    insights.push({
      id: "revenge",
      severity: "bad",
      title: "Possible revenge trading detected",
      detail: `${behaviour.revengeCount} trade(s) were opened on the same day as a previous loss. Consider a mandatory cool-down rule after any loss.`,
    });
  }

  // 7. Session edge
  const sessions = breakdown(trades, "session").filter(
    (r) => r.label !== "Unknown" && r.trades >= 2
  );
  if (sessions.length >= 2) {
    const best = sessions[0];
    const worst = sessions[sessions.length - 1];
    if (worst.pnl < 0) {
      insights.push({
        id: "session",
        severity: "warning",
        title: `${best.label} is your edge, ${worst.label} is leaking`,
        detail: `${best.label}: +${money(best.pnl)} over ${best.trades} trades (${best.winRate.toFixed(0)}% win rate). ${worst.label}: ${money(worst.pnl)} over ${worst.trades} trades. Consider restricting your plan to your best session.`,
      });
    }
  }

  // 8. Problem pair
  const pairs = breakdown(trades, "instrument");
  const worstPair = pairs[pairs.length - 1];
  if (pairs.length >= 2 && worstPair.pnl < 0 && worstPair.trades >= 2) {
    insights.push({
      id: "pair",
      severity: "warning",
      title: `${worstPair.label} is your worst pair`,
      detail: `${money(worstPair.pnl)} over ${worstPair.trades} trades (${worstPair.winRate.toFixed(0)}% win rate). Either study it separately or drop it from your instruments list.`,
    });
  }

  return insights;
}