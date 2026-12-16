"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Account } from "../store";
import { createPayout, type PayoutStatus } from "../lib/supabaseData";
import { payoutAccountType } from "../payouts/accountType";

const field =
  "mt-1 block min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-400/20";

function todayISO() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function WithdrawDialog({
  account,
  onClose,
  onSaved,
}: {
  account: Account;
  onClose: () => void;
  onSaved: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [amount, setAmount] = useState("");
  const [dateRequested, setDateRequested] = useState(todayISO());
  const [dateReceived, setDateReceived] = useState("");
  const [status, setStatus] = useState<PayoutStatus>("Pending");
  const [reference, setReference] = useState("");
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

    const amountNumber = Number(amount);

    if (!Number.isFinite(amountNumber) || amountNumber <= 0) {
      setError("Enter a withdrawal amount greater than zero.");
      return;
    }
    if (!dateRequested) {
      setError("Enter the date the withdrawal was requested.");
      return;
    }
    if (status === "Paid") {
      if (!dateReceived) {
        setError("Add the date the money was received.");
        return;
      }
      if (amountNumber > account.balance + 1e-9) {
        setError("This withdrawal is larger than the current account balance.");
        return;
      }
    }

    setSaving(true);
    try {
      await createPayout({
        accountId: account.id,
        accountName: account.name,
        accountType: payoutAccountType(account),
        payoutType: "Personal Withdrawal",
        notes: null,
        amount: amountNumber,
        currency: account.currency,
        dateRequested,
        dateReceived: status === "Paid" ? dateReceived : dateReceived || null,
        status,
        reference: reference.trim() || null,
      });

      onSaved();
      onClose();
    } catch (problem) {
      setError(
        problem instanceof Error
          ? problem.message
          : "Could not record the withdrawal.",
      );
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="withdraw-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-xl overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 p-0 text-white shadow-2xl backdrop:bg-black/70"
    >
      <form onSubmit={handleSubmit} className="flex max-h-[90dvh] flex-col">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-800 p-4 sm:px-6">
          <div>
            <h2 id="withdraw-title" className="text-lg font-semibold sm:text-xl">
              Withdraw
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {account.name} · {payoutAccountType(account)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close withdrawal form"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800"
          >
            ✕
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-6">
          <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2.5">
            <span className="text-sm text-slate-400">Current balance</span>
            <span className="text-sm font-semibold tabular-nums">
              {new Intl.NumberFormat("en-US", {
                style: "currency",
                currency: account.currency,
                minimumFractionDigits: Number.isInteger(account.balance)
                  ? 0
                  : 2,
                maximumFractionDigits: 2,
              }).format(account.balance)}
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm text-slate-300">
              Amount
              <input
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                type="number"
                inputMode="decimal"
                min="0.01"
                step="any"
                placeholder="1000"
                className={field}
                required
              />
            </label>

            <label className="block text-sm text-slate-300">
              Status
              <select
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value as PayoutStatus)
                }
                className={field}
              >
                <option>Pending</option>
                <option>Approved</option>
                <option>Rejected</option>
                <option>Paid</option>
              </select>
            </label>

            <label className="block text-sm text-slate-300">
              Date requested
              <input
                value={dateRequested}
                onChange={(event) => setDateRequested(event.target.value)}
                type="date"
                className={field}
                required
              />
            </label>

            <label className="block text-sm text-slate-300">
              Date received
              <input
                value={dateReceived}
                onChange={(event) => setDateReceived(event.target.value)}
                type="date"
                className={field}
                disabled={status !== "Paid"}
              />
            </label>
          </div>

          <label className="block text-sm text-slate-300">
            Transaction reference (optional)
            <input
              value={reference}
              onChange={(event) => setReference(event.target.value)}
              type="text"
              maxLength={120}
              placeholder="e.g. WITHDRAW-014"
              className={field}
            />
          </label>

          <p className="text-xs leading-relaxed text-slate-500">
            Only a paid withdrawal reduces this account&apos;s balance and
            equity. Pending and approved requests stay outstanding. This also
            appears on the Payouts page.
          </p>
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
              className="min-h-11 rounded-lg border border-slate-700 px-4 text-sm font-medium hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-11 rounded-lg bg-blue-400 px-4 text-sm font-medium text-black hover:bg-blue-300 disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save withdrawal"}
            </button>
          </div>
        </footer>
      </form>
    </dialog>
  );
}