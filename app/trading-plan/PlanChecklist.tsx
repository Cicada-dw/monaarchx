"use client";

import { useState } from "react";
import type { TradingPlan } from "../store";

export default function PlanChecklist({ plan }: { plan: TradingPlan }) {
  const [checked, setChecked] = useState<Record<string, boolean>>({});

  const sections = [
    {
      title: "Pre-Market Checklist",
      items: [
        { label: "Trading sessions", value: plan.tradingSessions },
        { label: "Preferred instruments", value: plan.instruments },
        { label: "Timeframes", value: plan.timeframes },
      ],
    },
    {
      title: "Market Analysis Checklist",
      items: [
        { label: "Market structure", value: plan.marketStructure },
        { label: "Directional bias", value: plan.directionalBias },
        { label: "Key levels", value: plan.keyLevels },
        { label: "Liquidity concepts", value: plan.liquidityConcepts },
      ],
    },
    {
      title: "Entry Checklist",
      items: [
        { label: "Entry models", value: plan.entryModels },
        { label: "Entry requirements", value: plan.entryRequirements },
      ],
    },
    {
      title: "Risk Management Checklist",
      items: [
        { label: "Risk per trade", value: plan.riskPerTrade },
        { label: "Maximum daily loss", value: plan.maxDailyLoss },
        { label: "Maximum trades per day", value: plan.maxTradesPerDay },
        { label: "Risk management", value: plan.riskManagement },
      ],
    },
    {
      title: "Post-Trade Checklist",
      items: [
        { label: "Review exit models", value: plan.exitModels },
        { label: "Review exit requirements", value: plan.exitRequirements },
      ],
    },
  ];

  return (
    <div className="mt-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Execution Checklist</h2>
          <p className="mt-1 text-sm text-slate-400">
            Based on saved plan version {plan.version}.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setChecked({})}
          className="rounded-lg border border-slate-700 px-3 py-2 text-sm hover:bg-slate-800"
        >
          Clear checks
        </button>
      </div>

      <p className="text-sm text-slate-500">
        Checkmarks are temporary. They reset when you leave this tab, refresh,
        or save a new plan version.
      </p>

      {sections.map((section) => {
        const items = section.items.filter((item) => item.value?.trim());

        return (
          <section
            key={section.title}
            className="rounded-xl border border-slate-800 bg-slate-900 p-5"
          >
            <h3 className="font-semibold text-blue-400">{section.title}</h3>

            {items.length === 0 && (
              <p className="mt-3 text-sm text-slate-500">
                No details for this section yet. Use Edit Plan to add them.
              </p>
            )}

            <div className="mt-3 space-y-4">
              {items.map((item) => (
                <label key={item.label} className="flex gap-3">
                  <input
                    type="checkbox"
                    checked={Boolean(checked[item.label])}
                    onChange={() =>
                      setChecked((previous) => ({
                        ...previous,
                        [item.label]: !previous[item.label],
                      }))
                    }
                    className="mt-1 h-4 w-4 shrink-0 accent-blue-400"
                  />

                  <span>
                    <span className="block text-sm font-medium text-slate-200">
                      {item.label}
                    </span>
                    <span className="mt-1 block whitespace-pre-wrap text-sm text-slate-400">
                      {item.value}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
