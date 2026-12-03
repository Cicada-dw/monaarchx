"use client";

import { useEffect, useState } from "react";
import { generateInsights, type Insight } from "../insights";
import type { Trade, JournalEntry } from "../store";

const styles: Record<Insight["severity"], { badge: string; label: string }> = {
  good: { badge: "bg-emerald-400/10 text-emerald-400", label: "Strength" },
  warning: { badge: "bg-amber-400/10 text-amber-400", label: "Watch" },
  bad: { badge: "bg-red-400/10 text-red-400", label: "Fix" },
};

export default function InsightsPanel({
  trades,
  journal,
}: {
  trades: Trade[];
  journal: JournalEntry[];
}) {
  const [insights, setInsights] = useState<Insight[]>([]);

  useEffect(() => {
    setInsights(generateInsights(trades, journal));
  }, [trades, journal]);

  return (
    <div className="mt-6 rounded-xl border border-slate-800 bg-slate-900 p-5">
      <h2 className="text-sm font-medium text-slate-300">AI Insights</h2>
      <p className="mt-1 text-xs text-slate-500">
        Generated from the trades and journal entries in this view.
      </p>

      <div className="mt-4 space-y-3">
        {insights.map((insight) => {
          const style = styles[insight.severity];
          return (
            <div key={insight.id} className="rounded-lg bg-slate-950 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${style.badge}`}
                >
                  {style.label}
                </span>
                <p className="text-sm font-medium">{insight.title}</p>
              </div>
              <p className="mt-2 text-sm text-slate-400">{insight.detail}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
