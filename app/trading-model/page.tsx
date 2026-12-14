"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AppShell from "../AppShell";
import {
  getMarket,
  drSystemPlan,
  splitEntryModels,
  starterPlan,
  starterPlanForMarket,
  type Market,
  type TradingPlan,
} from "../store";
import { fetchPlans, savePlanToDb } from "../lib/supabaseData";
import PlanForm from "../trading-plan/PlanForm";

type Tab = "Overview" | "Strategy" | "Entry & Exit" | "Version History";

const tabs: Tab[] = ["Overview", "Strategy", "Entry & Exit", "Version History"];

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

function EntryModelsCard({ value }: { value: string }) {
  const entries = splitEntryModels(value);

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
      <p className="text-xs font-medium uppercase tracking-wider text-blue-400">
        Entry Models
      </p>
      {entries.length === 0 ? (
        <p className="mt-2 text-sm text-slate-500">—</p>
      ) : (
        <ul className="mt-2 space-y-3">
          {entries.map((entry, index) => (
            <li key={`${index}-${entry.slice(0, 24)}`} className="rounded-lg border border-slate-800 bg-slate-950/50 p-3">
              <p className="text-xs font-medium text-blue-400">
                Model {index + 1}
              </p>
              <p className="mt-1 whitespace-pre-line text-sm text-slate-200">
                {entry}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function TradingModelPage() {
  const [market, setMarket] = useState<Market | null | undefined>(undefined);
  const [plan, setPlan] = useState<TradingPlan>(starterPlan);
  const [versions, setVersions] = useState<TradingPlan[]>([starterPlan]);
  const [tab, setTab] = useState<Tab>("Overview");
  const [showForm, setShowForm] = useState(false);
  const [formPlan, setFormPlan] = useState<TradingPlan>(plan);
  const [importMode, setImportMode] = useState(false);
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
          console.error("Failed to load trading model", error);
          const fallback = [starterPlanForMarket(currentMarket)];
          setVersions(fallback);
          setPlan(fallback[0]);
        }
      }
      setLoading(false);
    }
    load();
  }, []);

  function openEditor(mode: "edit" | "import") {
    setFormPlan(mode === "import" ? drSystemPlan : plan);
    setImportMode(mode === "import");
    setShowForm(true);
  }

  if (market === undefined || loading) {
    return (
      <AppShell title="Trading Model">
        <p className="mt-4 text-slate-400">Loading trading model...</p>
      </AppShell>
    );
  }

  if (!market) {
    return (
      <AppShell title="Trading Model">
        <Link
          href="/select-market"
          className="mt-4 inline-block text-blue-400 underline"
        >
          Choose a market to view its trading model
        </Link>
      </AppShell>
    );
  }

  async function handleSavePlan(updated: TradingPlan) {
    const selectedMarket = market;

    if (!selectedMarket) {
      window.alert("Please choose a market before saving your model.");
      return;
    }

    const newVersion: TradingPlan = {
      ...updated,
      version: plan.version + 1,
      updatedAt: new Date().toISOString().slice(0, 10),
    };

    try {
      const savedPlan = await savePlanToDb(newVersion, selectedMarket);

      setPlan(savedPlan);

      setVersions((previous) =>
        [
          ...previous.filter((item) => item.version !== savedPlan.version),
          savedPlan,
        ].sort((a, b) => a.version - b.version),
      );

      setShowForm(false);
    } catch (error) {
      window.alert(
        error instanceof Error
          ? `Could not save your model: ${error.message}`
          : "Could not confirm the save. Refresh to check your model.",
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
          : "Could not restore the version. Refresh to check your model.",
      );
    }
  }

  return (
    <AppShell title={`${market} Trading Model`}>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-slate-400">
          Your active {market} methodology: how you identify and execute trades.
        </p>

        <div className="flex items-center gap-3">
          <span className="rounded-full bg-blue-400/10 px-3 py-1 text-xs font-medium text-blue-400">
            Version {plan.version} · Updated {plan.updatedAt}
          </span>

          <button
            onClick={() => openEditor("edit")}
            className="rounded-lg bg-blue-400 px-4 py-2 text-sm font-medium text-black hover:bg-blue-300"
          >
            Edit Model
          </button>
          <button
            onClick={() => openEditor("import")}
            className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800"
          >
            Import DR System
          </button>
        </div>
      </div>

      {plan.planName !== "The DR System" && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/20 bg-amber-400/5 px-4 py-3">
            <p className="text-sm text-amber-200">
              Your active model is “{plan.planName}”. Import The DR System as a
              new version to use the PDF model.
            </p>
            <button
              type="button"
              onClick={() => openEditor("import")}
              className="min-h-10 rounded-lg bg-amber-300 px-3 text-sm font-medium text-black hover:bg-amber-200"
            >
              Import DR System
            </button>
          </div>
        )}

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
              Active {market} Model
            </p>
            <h2 className="mt-1 text-2xl font-semibold">{plan.planName}</h2>
            <p className="mt-2 text-sm text-slate-300">{plan.summary}</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <InfoCard label="Trading Style" value={plan.tradingStyle} />
            <InfoCard label="Preferred Instruments" value={plan.instruments} />
            <InfoCard label="Timeframes" value={plan.timeframes} />
          </div>

          <Link
            href="/trading-plan"
            className="block rounded-xl border border-slate-800 bg-slate-900 p-5 text-sm text-slate-400 hover:border-blue-400/40"
          >
            <span className="font-medium text-slate-200">
              Trading Plan
            </span>{" "}
            — manage risk per trade, daily loss limits, trade counts and
            sessions.
          </Link>
        </div>
      )}

      {tab === "Strategy" && (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <InfoCard label="Trading Methodology" value={plan.methodology} />
          <InfoCard label="Market Structure" value={plan.marketStructure} />
          <InfoCard label="Directional Bias" value={plan.directionalBias} />
          <InfoCard label="Key Levels" value={plan.keyLevels} />
          <InfoCard
            label="Liquidity Concepts"
            value={plan.liquidityConcepts}
          />
        </div>
      )}

      {tab === "Entry & Exit" && (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <EntryModelsCard value={plan.entryModels} />
          <InfoCard label="Exit Models" value={plan.exitModels} />
          <InfoCard
            label="Entry Requirements"
            value={plan.entryRequirements}
          />
          <InfoCard label="Exit Requirements" value={plan.exitRequirements} />
        </div>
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
          plan={formPlan}
          importMode={importMode}
          scope="model"
          market={market}
          onSave={handleSavePlan}
          onClose={() => setShowForm(false)}
        />
      )}
    </AppShell>
  );
}