"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Account } from "../store";

const field =
  "mt-1 block min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-400/20";

export default function AccountLimitsDialog({
  account,
  onClose,
  onSave,
}: {
  account: Account;
  onClose: () => void;
  onSave: (limits: {
    maxDrawdown: number;
    dailyDrawdown: number;
    minTradingDays: number;
  }) => void | Promise<void>;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [maxDrawdown, setMaxDrawdown] = useState(
    account.propFirm?.maxDrawdown != null
      ? String(account.propFirm.maxDrawdown)
      : "",
  );
  const [dailyDrawdown, setDailyDrawdown] = useState(
    account.propFirm?.dailyDrawdown != null
      ? String(account.propFirm.dailyDrawdown)
      : "",
  );
  const [minTradingDays, setMinTradingDays] = useState(
    account.propFirm?.minTradingDays != null
      ? String(account.propFirm.minTradingDays)
      : "",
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

    const max = Number(maxDrawdown);
    const daily = Number(dailyDrawdown);
    const min = Number(minTradingDays);

    if (
      !Number.isFinite(max) ||
      !Number.isFinite(daily) ||
      !Number.isFinite(min) ||
      max <= 0 ||
      daily <= 0 ||
      min <= 0
    ) {
      setError("Enter positive numbers for drawdown and minimum trading days.");
      return;
    }

    setSaving(true);
    try {
      await onSave({
        maxDrawdown: max,
        dailyDrawdown: daily,
        minTradingDays: Math.round(min),
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the limits.");
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="limits-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 p-0 text-white shadow-2xl backdrop:bg-black/70"
    >
      <form onSubmit={handleSubmit} className="flex max-h-[90dvh] flex-col">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-800 p-4 sm:px-6">
          <div>
            <h2 id="limits-title" className="text-lg font-semibold sm:text-xl">
              Account limits
            </h2>
            <p className="mt-1 text-xs text-slate-400">{account.name}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close limits form"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800"
          >
            ✕
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-6">
          <p className="text-xs leading-relaxed text-slate-400">
            These are used for the Max Loss and Max Daily Loss cards, and for
            the minimum trading days count on challenge accounts. Percentages
            are of the initial balance.
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm text-slate-300">
              Maximum drawdown (%)
              <input
                value={maxDrawdown}
                onChange={(event) => setMaxDrawdown(event.target.value)}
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
              Daily drawdown (%)
              <input
                value={dailyDrawdown}
                onChange={(event) => setDailyDrawdown(event.target.value)}
                type="number"
                inputMode="decimal"
                min="0.01"
                max="100"
                step="any"
                placeholder="2"
                className={field}
                required
              />
            </label>
          </div>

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
              {saving ? "Saving..." : "Save limits"}
            </button>
          </div>
        </footer>
      </form>
    </dialog>
  );
}