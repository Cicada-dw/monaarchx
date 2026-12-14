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
  | "Risk & Limits"
  | "Sessions"
  | "Checklist"
  | "AI Improvements"
  | "Version History";

const tabs: Tab[] = [
  "Overview",
  "Risk & Limits",
  "Sessions",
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

  async function restoreVersion(source: TradingPlan) {
    const selectedMarket = market;

    if (!selectedMarket) {
      window.alert("Please choose a market first.");
      return;
    }

    const confirmed = window.confirm(
      `Restore version ${source.version}? This creates a new version; the current one stays in history.`,
    );

    if (!confirmed) return;

    const restored: TradingPlan = {
      ...source,
      version: plan.version + 1,
      updatedAt: new Date().toISOString().slice(0, 10),
    };

    try {
      const saved = await savePlanToDb(restored, selectedMarket);

      setPlan(saved);
      setVersions((previous) =>
        [
          ...previous.filter((item) => item.version !== saved.version),
          saved,
        ].sort((a, b) => a.version - b.version),
      );

      window.alert(`Restored version ${source.version} as version ${saved.version}.`);
    } catch (error) {
      window.alert(
        error instanceof Error
          ? `Could not restore version: ${error.message}`
          : "Could not restore the version. Refresh to check your plan.",
      );
    }
  }

  return (
    <AppShell title={`${market} Trading Plan`}>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-slate-400">
          Your active {market} operating rules: how you manage risk, trades and
          sessions.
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
            <InfoCard label="Risk per Trade" value={plan.riskPerTrade} />
            <InfoCard label="Maximum Daily Loss" value={plan.maxDailyLoss} />
            <InfoCard
              label="Maximum Trades Per Day"
              value={plan.maxTradesPerDay}
            />
            <InfoCard label="Trading Sessions" value={plan.tradingSessions} />
          </div>

          <Link
            href="/trading-model"
            className="block rounded-xl border border-slate-800 bg-slate-900 p-5 text-sm text-slate-400 hover:border-blue-400/40"
          >
            <span className="font-medium text-slate-200">Trading Model</span> —{" "}
            your strategy, market analysis, entry and exit conditions.
          </Link>
        </div>
      )}

      {tab === "Risk & Limits" && (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <InfoCard label="Risk per Trade" value={plan.riskPerTrade} />
          <InfoCard label="Maximum Daily Loss" value={plan.maxDailyLoss} />
          <InfoCard
            label="Maximum Trades Per Day"
            value={plan.maxTradesPerDay}
          />
          <InfoCard label="Risk Management" value={plan.riskManagement} />
        </div>
      )}

      {tab === "Sessions" && (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <InfoCard label="Trading Sessions" value={plan.tradingSessions} />
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
            <p className="text-xs font-medium uppercase tracking-wider text-blue-400">
              Reminder
            </p>
            <p className="mt-2 text-sm text-slate-300">
              Session and daily limits are used by analytics and the AI review
              to flag overtrading and plan breaks.
            </p>
          </div>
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

              <div className="flex items-center gap-2">
                {v.version === plan.version ? (
                  <span className="rounded-full bg-blue-400/10 px-3 py-1 text-xs font-medium text-blue-400">
                    Active
                  </span>
                ) : (
                  <span className="text-xs text-slate-600">Archived</span>
                )}

                {v.version !== plan.version && (
                  <button
                    type="button"
                    onClick={() => restoreVersion(v)}
                    className="rounded-lg border border-slate-700 px-3 py-1 text-xs hover:bg-slate-800"
                  >
                    Restore
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <PlanForm
          plan={plan}
          scope="plan"
          market={market}
          onSave={handleSavePlan}
          onClose={() => setShowForm(false)}
        />
      )}
    </AppShell>
  );
}
