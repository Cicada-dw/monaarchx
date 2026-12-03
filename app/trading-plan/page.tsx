"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AppShell from "../AppShell";
import {
  getMarket,
  starterPlan,
  starterPlanForMarket,
  type Market,
  type TradingPlan,
} from "../store";
import { fetchPlans, savePlanToDb } from "../lib/supabaseData";
import PlanForm from "./PlanForm";
import PlanChecklist from "./PlanChecklist";
import AIImprovements from "./AIImprovements";

type Tab =
  | "Overview"
  | "My Strategy"
  | "Trading Rules"
  | "Checklist"
  | "AI Improvements"
  | "Version History";

const tabs: Tab[] = [
  "Overview",
  "My Strategy",
  "Trading Rules",
  "Checklist",
  "AI Improvements",
  "Version History",
];

function InfoCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
      <p className="text-xs font-medium uppercase tracking-wider text-blue-400">
        {label}
      </p>
      <p className="mt-2 whitespace-pre-line text-sm text-slate-200">
        {value || "—"}
      </p>
    </div>
  );
}

export default function TradingPlanPage() {
  const [market, setMarket] = useState<Market | null | undefined>(undefined);
  const [plan, setPlan] = useState<TradingPlan>(starterPlan);
  const [versions, setVersions] = useState<TradingPlan[]>([starterPlan]);
  const [tab, setTab] = useState<Tab>("Overview");
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const currentMarket = getMarket();
      setMarket(currentMarket);

      if (currentMarket) {
        try {
          const v = await fetchPlans(currentMarket);
          setVersions(v);
          setPlan(v[v.length - 1] ?? starterPlanForMarket(currentMarket));
        } catch (error) {
          console.error("Failed to load plan", error);
          const fallback = [starterPlanForMarket(currentMarket)];
          setVersions(fallback);
          setPlan(fallback[0]);
        }
      }
      setLoading(false);
    }
    load();
  }, []);

  if (market === undefined || loading) {
    return (
      <AppShell title="Trading Plan">
        <p className="mt-4 text-slate-400">Loading trading plan...</p>
      </AppShell>
    );
  }

  if (!market) {
    return (
      <AppShell title="Trading Plan">
        <Link
          href="/select-market"
          className="mt-4 inline-block text-blue-400 underline"
        >
          Choose a market to view its trading plan
        </Link>
      </AppShell>
    );
  }

  async function handleSavePlan(updated: TradingPlan) {
    const selectedMarket = market;

    if (!selectedMarket) {
      window.alert("Please choose a market before saving your plan.");
      return;
    }

    const newVersion: TradingPlan = {
      ...updated,
      version: plan.version + 1,
      updatedAt: new Date().toISOString().slice(0, 10),
    };

    try {
      const savedPlan = await savePlanToDb(
        newVersion,
        selectedMarket
      );

      setPlan(savedPlan);

      setVersions((previous) =>
        [
          ...previous.filter(
            (item) => item.version !== savedPlan.version
          ),
          savedPlan,
        ].sort((a, b) => a.version - b.version)
      );

      setShowForm(false);
    } catch (error) {
      window.alert(
        error instanceof Error
          ? `Could not save plan: ${error.message}`
          : "Could not confirm the save. Refresh to check your plan."
      );
    }
  }

  return (
    <AppShell title={`${market} Trading Plan`}>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-slate-400">
          Your active {market} methodology, rules, and execution standards.
        </p>

        <div className="flex items-center gap-3">
          <span className="rounded-full bg-blue-400/10 px-3 py-1 text-xs font-medium text-blue-400">
            Version {plan.version} · Updated {plan.updatedAt}
          </span>

          <button
            onClick={() => setShowForm(true)}
            className="rounded-lg bg-blue-400 px-4 py-2 text-sm font-medium text-black hover:bg-blue-300"
          >
            Edit Plan
          </button>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
              tab === t
                ? "bg-blue-400 text-black"
                : "bg-slate-900 text-slate-300 hover:bg-slate-800"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "Overview" && (
        <div className="mt-6 space-y-4">
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-6">
            <p className="text-xs uppercase tracking-wider text-blue-400">
              Active {market} Plan
            </p>
            <h2 className="mt-1 text-2xl font-semibold">{plan.planName}</h2>
            <p className="mt-2 text-sm text-slate-300">{plan.summary}</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <InfoCard label="Trading Style" value={plan.tradingStyle} />
            <InfoCard label="Preferred Instruments" value={plan.instruments} />
            <InfoCard label="Timeframes" value={plan.timeframes} />
            <InfoCard label="Risk Parameters" value={plan.riskPerTrade} />
          </div>
        </div>
      )}

      {tab === "My Strategy" && (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <InfoCard label="Trading Methodology" value={plan.methodology} />
          <InfoCard label="Market Structure" value={plan.marketStructure} />
          <InfoCard label="Directional Bias" value={plan.directionalBias} />
          <InfoCard label="Key Levels" value={plan.keyLevels} />
          <InfoCard label="Liquidity Concepts" value={plan.liquidityConcepts} />
          <InfoCard label="Entry Models" value={plan.entryModels} />
          <InfoCard label="Exit Models" value={plan.exitModels} />
        </div>
      )}

      {tab === "Trading Rules" && (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <InfoCard label="Maximum Daily Loss" value={plan.maxDailyLoss} />
          <InfoCard
            label="Maximum Trades Per Day"
            value={plan.maxTradesPerDay}
          />
          <InfoCard label="Trading Sessions" value={plan.tradingSessions} />
          <InfoCard label="Risk Management" value={plan.riskManagement} />
          <InfoCard label="Entry Requirements" value={plan.entryRequirements} />
          <InfoCard label="Exit Requirements" value={plan.exitRequirements} />
        </div>
      )}

      {tab === "Checklist" && (
        <PlanChecklist key={`${market}-${plan.version}`} plan={plan} />
      )}

      {tab === "AI Improvements" && (
        <AIImprovements
          market={market}
          plan={plan}
          onPlanUpdated={(updatedPlan: TradingPlan) => {
            setPlan(updatedPlan);
            setVersions((prev) => [...prev, updatedPlan]);
          }}
        />
      )}

      {tab === "Version History" && (
        <div className="mt-6 space-y-3">
          <p className="text-sm text-slate-400">
            Every manual edit or accepted AI recommendation creates a new{" "}
            {market} version. Older versions are kept, never overwritten.
          </p>

          {[...versions].reverse().map((v) => (
            <div
              key={v.version}
              className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900 p-4"
            >
              <div>
                <p className="font-medium">
                  Version {v.version} — {v.planName}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Updated {v.updatedAt}
                </p>
              </div>

              {v.version === plan.version ? (
                <span className="rounded-full bg-blue-400/10 px-3 py-1 text-xs font-medium text-blue-400">
                  Active
                </span>
              ) : (
                <span className="text-xs text-slate-600">Archived</span>
              )}
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <PlanForm
          plan={plan}
          onSave={handleSavePlan}
          onClose={() => setShowForm(false)}
        />
      )}
    </AppShell>
  );
}
