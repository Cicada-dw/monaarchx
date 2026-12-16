"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Account } from "../store";

const field =
  "mt-1 block min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-400/20";

const money2 = (n: number, currency = "USD") =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);

export default function AccountCommissionDialog({
  account,
  onClose,
  onSave,
}: {
  account: Account;
  onClose: () => void;
  onSave: (dailyCommission: number) => void | Promise<void>;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [amount, setAmount] = useState(
    account.dailyCommission != null
      ? String(account.dailyCommission)
      : "0",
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

    const value = Number(amount);
    if (!Number.isFinite(value) || value < 0) {
      setError("Enter a daily commission of 0 or more.");
      return;
    }

    setSaving(true);
    try {
      await onSave(Number(value.toFixed(2)));
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the commission.");
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="commission-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 p-0 text-white shadow-2xl backdrop:bg-black/70"
    >
      <form onSubmit={handleSubmit} className="flex max-h-[90dvh] flex-col">
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-800 p-4 sm:px-6">
          <div className="min-w-0">
            <h2
              id="commission-title"
              className="text-lg font-semibold sm:text-xl"
            >
              Daily commission
            </h2>
            <p className="mt-1 text-xs text-slate-400">{account.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close commission form"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800"
          >
            ✕
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-6">
          <p className="text-xs leading-relaxed text-slate-400">
            Enter the amount the prop firm removes from this account each day.
            Use 0 if there is no daily charge. Amounts are saved to 2 decimal
            places. The app applies it once per day when you open or close a
            trade on this account, or keeps checking while this page is open.
          </p>

          <label className="block text-sm text-slate-300">
            Daily commission ({account.currency || "USD"})
            <input
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              className={field}
              required
            />
          </label>

          <div className="rounded-lg border border-white/10 bg-slate-950 p-3 text-sm">
            <p className="text-xs text-slate-400">Current balance</p>
            <p className="mt-1 font-semibold tabular-nums">
              {money2(account.balance, account.currency || "USD")}
            </p>
            <p className="mt-2 text-xs text-slate-500">
              Last deducted:{" "}
              {account.lastCommissionDate
                ? new Date(`${account.lastCommissionDate}T00:00:00`).toLocaleDateString(
                    "en-US",
                  )
                : "Not yet"}
            </p>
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
              {saving ? "Saving..." : "Save commission"}
            </button>
          </div>
        </footer>
      </form>
    </dialog>
  );
}