"use client";

import { useState } from "react";
import type { TradingPlan } from "../store";

export default function PlanChecklist({ plan }: { plan: TradingPlan }) {
  const managementSignature = [
    plan.riskPerTrade,
    plan.maxDailyLoss,
    plan.maxTradesPerDay,
    plan.tradingSessions,
    plan.riskManagement,
  ].join("||");

  const storageKey = `monaarchx_checklist_${managementSignature}`;

  const [checked, setChecked] = useState<Record<string, boolean>>(() => {
    if (typeof window === "undefined") return {};
    try {
      const saved = window.localStorage.getItem(storageKey);
      return saved ? (JSON.parse(saved) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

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

  const total = sections.reduce(
    (sum, section) =>
      sum + section.items.filter((item) => item.value?.trim()).length,
    0,
  );
  const done = Object.values(checked).filter(Boolean).length;

  function toggle(label: string) {
    const next = { ...checked, [label]: !checked[label] };
    setChecked(next);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Storage can be full or unavailable; the check still applies this session.
    }
  }

  function clearChecks() {
    setChecked({});
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      // Ignore.
    }
  }

  return (
    <div className="mt-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Execution Checklist</h2>
          <p className="mt-1 text-sm text-slate-400">
            Based on saved plan version {plan.version}. {done} of {total} checked.
          </p>
        </div>

        <button
          type="button"
          onClick={clearChecks}
          className="rounded-lg border border-slate-700 px-3 py-2 text-sm hover:bg-slate-800"
        >
          Clear checks
        </button>
      </div>

      <div className="h-2 overflow-hidden rounded-full bg-slate-800">
        <div
          className="h-full rounded-full bg-blue-400 transition-all"
          style={{ width: `${total > 0 ? (done / total) * 100 : 0}%` }}
        />
      </div>

      <p className="text-sm text-slate-500">
        Checks are saved for your current risk and session rules. Change those
        and the checklist starts fresh.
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
                    onChange={() => toggle(item.label)}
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
