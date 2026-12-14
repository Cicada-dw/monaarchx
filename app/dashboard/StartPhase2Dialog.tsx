"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Account } from "../store";
import type { Phase2Input } from "../lib/supabaseData";

const field =
  "mt-1 block min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-400/20";

export default function StartPhase2Dialog({
  account,
  onClose,
  onSave,
  defaultPhase = "Phase 2",
  nextLabel = "Phase 2",
}: {
  account: Account;
  onClose: () => void;
  onSave: (input: Phase2Input) => void | Promise<void>;
  defaultPhase?: string;
  nextLabel?: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const isFundedPhase = /funded/i.test(defaultPhase);
  const [phase, setPhase] = useState(defaultPhase);
  const [program, setProgram] = useState<
    "Evaluation" | "Funded" | "Instant Funded"
  >(isFundedPhase ? "Funded" : "Evaluation");
  const [consistencyRule, setConsistencyRule] = useState("40");
  const [startingBalance, setStartingBalance] = useState(
    String(Math.round(account.balance)),
  );
  const [target, setTarget] = useState(
    account.propFirm?.target != null ? String(account.propFirm.target) : "10",
  );
  const [maxDrawdown, setMaxDrawdown] = useState(
    account.propFirm?.maxDrawdown != null
      ? String(account.propFirm.maxDrawdown)
      : "8",
  );
  const [dailyDrawdown, setDailyDrawdown] = useState(
    account.propFirm?.dailyDrawdown != null
      ? String(account.propFirm.dailyDrawdown)
      : "5",
  );
  const [minTradingDays, setMinTradingDays] = useState(
    account.propFirm?.minTradingDays != null
      ? String(account.propFirm.minTradingDays)
      : "5",
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    if (!dialog.open) dialog.showModal();

    return () => {
      document.body.style.overflow = previousOverflow;
      if (dialog.open) dialog.close();
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const isInstant = program === "Instant Funded";
    const consistency = Number(consistencyRule);
    const nextPhase = isInstant ? "Funded" : phase.trim();
    const start = Number(startingBalance);
    const targetPct = Number(target);
    const max = Number(maxDrawdown);
    const daily = Number(dailyDrawdown);
    const min = Number(minTradingDays);

    if (!nextPhase) {
      setError("Enter a phase name.");
      return;
    }
    if (
      isInstant &&
      (!Number.isFinite(consistency) ||
        consistency <= 0 ||
        consistency >= 100)
    ) {
      setError("Consistency rule must be between 0 and 100.");
      return;
    }
    if (!Number.isFinite(start) || start <= 0) {
      setError("Starting balance must be greater than zero.");
      return;
    }
    if (!Number.isFinite(targetPct) || targetPct <= 0) {
      setError("Target must be greater than zero.");
      return;
    }
    if (
      !Number.isFinite(max) ||
      max <= 0 ||
      !Number.isFinite(daily) ||
      daily <= 0
    ) {
      setError("Drawdown values must be greater than zero.");
      return;
    }
    if (!Number.isFinite(min) || min <= 0) {
      setError("Minimum trading days must be greater than zero.");
      return;
    }

    setSaving(true);
    try {
      await onSave({
        phase: nextPhase,
        startingBalance: start,
        target: targetPct,
        maxDrawdown: max,
        dailyDrawdown: daily,
        minTradingDays: Math.round(min),
        instantFunded: isInstant,
        consistencyRule: isInstant ? consistency : undefined,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start the next phase.");
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="phase2-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 p-0 text-white shadow-2xl backdrop:bg-black/70"
    >
      <form onSubmit={handleSubmit} className="flex max-h-[90dvh] flex-col">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-800 p-4 sm:px-6">
          <div>
            <h2 id="phase2-title" className="text-lg font-semibold sm:text-xl">
              Start {nextLabel}
            </h2>
            <p className="mt-1 text-xs text-slate-400">{account.name}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${nextLabel} form`}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800"
          >
            ✕
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-6">
          <p className="text-xs leading-relaxed text-slate-400">
            This closes {account.propFirm?.phase ?? "this phase"} and creates a
            new account. Existing trades stay on the closed account.
          </p>

          <label className="block text-sm text-slate-300">
            Phase name
            <input
              value={phase}
              onChange={(event) => setPhase(event.target.value)}
              type="text"
              placeholder={nextLabel}
              className={field}
              required
            />
          </label>

          <label className="block text-sm text-slate-300">
            Program
            <select
              value={program}
              onChange={(event) =>
                setProgram(
                  event.target.value as "Evaluation" | "Funded" | "Instant Funded",
                )
              }
              className={field}
            >
              <option value="Evaluation">Evaluation</option>
              <option value="Funded">Funded</option>
              <option value="Instant Funded">Instant Funded</option>
            </select>
          </label>

          {program === "Instant Funded" && (
            <label className="block text-sm text-slate-300">
              Consistency rule (max % from one day)
              <input
                value={consistencyRule}
                onChange={(event) => setConsistencyRule(event.target.value)}
                type="number"
                inputMode="decimal"
                min="0.01"
                max="99.99"
                step="any"
                placeholder="40"
                className={field}
                required
              />
            </label>
          )}

          <label className="block text-sm text-slate-300">
            Starting balance
            <input
              value={startingBalance}
              onChange={(event) => setStartingBalance(event.target.value)}
              type="number"
              inputMode="decimal"
              min="0.01"
              step="any"
              placeholder="100000"
              className={field}
              required
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm text-slate-300">
              Target profit (%)
              <input
                value={target}
                onChange={(event) => setTarget(event.target.value)}
                type="number"
                inputMode="decimal"
                min="0.01"
                max="100"
                step="any"
                placeholder="10"
                className={field}
                required
              />
            </label>

            <label className="block text-sm text-slate-300">
              Max drawdown (%)
              <input
                value={maxDrawdown}
                onChange={(event) => setMaxDrawdown(event.target.value)}
                type="number"
                inputMode="decimal"
                min="0.01"
                max="100"
                step="any"
                placeholder="8"
                className={field}
                required
              />
            </label>

            <label className="block text-sm text-slate-300">
              Daily drawdown (%)
              <input
                value={dailyDrawdown}
                onChange={(event) => setDailyDrawdown(event.target.value)}
                type="number"
                inputMode="decimal"
                min="0.01"
                max="100"
                step="any"
                placeholder="5"
                className={field}
                required
              />
            </label>

            <label className="block text-sm text-slate-300">
              Minimum trading days
              <input
                value={minTradingDays}
                onChange={(event) => setMinTradingDays(event.target.value)}
                type="number"
                inputMode="numeric"
                min="1"
                step="1"
                placeholder="5"
                className={field}
                required
              />
            </label>
          </div>
        </div>

        <footer className="shrink-0 space-y-3 border-t border-slate-800 bg-slate-900 p-4 sm:px-6">
          {error && (
            <p role="alert" className="text-sm text-red-400">
              {error}
            </p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="min-h-11 rounded-lg border border-slate-700 px-4 text-sm font-medium hover:bg-slate-800 disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving}
              className="min-h-11 rounded-lg bg-blue-400 px-4 text-sm font-medium text-black hover:bg-blue-300 disabled:opacity-50"
            >
              {saving ? "Starting..." : program === "Instant Funded" ? "Create instant funded" : "Create funded account"}
            </button>
          </div>
        </footer>
      </form>
    </dialog>
  );
}