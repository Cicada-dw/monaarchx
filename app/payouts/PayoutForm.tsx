"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Account } from "../store";
import {
  createPayout,
  type PayoutStatus,
} from "../lib/supabaseData";
import { payoutAccountType } from "./accountType";

function todayISO() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function PayoutForm({
  accounts,
  onClose,
  onSaved,
}: {
  accounts: Account[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [amount, setAmount] = useState("");
  const [dateRequested, setDateRequested] = useState(todayISO());
  const [dateReceived, setDateReceived] = useState("");
  const [status, setStatus] = useState<PayoutStatus>("Pending");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const account = accounts.find((item) => item.id === accountId);
  const payoutType =
    !account || payoutAccountType(account) === "Real"
      ? "Personal Withdrawal"
      : "Prop Firm Payout";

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

    const account = accounts.find((item) => item.id === accountId);
    const amountNumber = Number(amount);

    if (!account) {
      setError("Select an account.");
      return;
    }
    if (!Number.isFinite(amountNumber) || amountNumber <= 0) {
      setError("Enter a payout amount greater than zero.");
      return;
    }
    if (!dateRequested) {
      setError("Enter the date the payout was requested.");
      return;
    }
    if (status === "Paid" && !dateReceived) {
      setError("Add the date the money was received.");
      return;
    }

    setSaving(true);
    try {
      await createPayout({
        accountId: account.id,
        accountName: account.name,
        accountType: payoutAccountType(account),
        payoutType,
        notes: notes.trim() || null,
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
          : "Could not save the payout.",
      );
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="payout-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="mx-panel m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-xl overflow-hidden p-0 text-[var(--mx-fg)] shadow-2xl backdrop:bg-black/70"
    >
      <form onSubmit={handleSubmit} className="flex max-h-[90dvh] flex-col">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--mx-hair)] p-4 sm:px-6">
          <div>
            <h2
              id="payout-title"
              className="text-[18px] font-semibold tracking-[-0.02em] text-[var(--mx-fg)]"
            >
              Add payout
            </h2>
            <p className="mt-1 text-xs text-[var(--mx-fg-3)]">
              Only a paid payout reduces the account balance.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close payout form"
            className="mx-icon-btn"
          >
            ✕
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-6">
          <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--mx-fg-3)]">
            Account
            <select
              value={accountId}
              onChange={(event) => setAccountId(event.target.value)}
              className="mx-field-input"
            >
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name} · {payoutAccountType(account)}
                </option>
              ))}
            </select>
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--mx-fg-3)]">
              Payout type
              <input
                value={payoutType}
                readOnly
                className="mx-field-input"
              />
            </label>
            <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--mx-fg-3)]">
              Currency
              <input
                value={account?.currency ?? "USD"}
                readOnly
                className="mx-field-input"
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--mx-fg-3)]">
              Amount
              <input
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                type="number"
                inputMode="decimal"
                min="0.01"
                step="any"
                placeholder="1000"
                className="mx-field-input"
                required
              />
            </label>

            <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--mx-fg-3)]">
              Status
              <select
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value as PayoutStatus)
                }
                className="mx-field-input"
              >
                <option>Pending</option>
                <option>Approved</option>
                <option>Rejected</option>
                <option>Paid</option>
              </select>
            </label>

            <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--mx-fg-3)]">
              Date requested
              <input
                value={dateRequested}
                onChange={(event) => setDateRequested(event.target.value)}
                type="date"
                className="mx-field-input"
                required
              />
            </label>

            <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--mx-fg-3)]">
              Date received
              <input
                value={dateReceived}
                onChange={(event) => setDateReceived(event.target.value)}
                type="date"
                className="mx-field-input"
                disabled={status !== "Paid"}
              />
            </label>
          </div>

          <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--mx-fg-3)]">
            Transaction reference (optional)
            <input
              value={reference}
              onChange={(event) => setReference(event.target.value)}
              type="text"
              maxLength={120}
              placeholder="e.g. PAY-2026-014"
              className="mx-field-input"
            />
          </label>

          <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--mx-fg-3)]">
            Notes (optional)
            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={3}
              maxLength={1000}
              placeholder="Any details about this payout"
              className="mx-field-input min-h-24 py-2"
            />
          </label>

          <p className="text-[11px] leading-relaxed text-[var(--mx-fg-3)]">
            All payout amounts are recorded in the account’s currency.
            Pending and approved requests do not change the account balance.
            Paid payouts reduce the account balance and equity by the payout
            amount.
          </p>
        </div>

        <footer className="shrink-0 space-y-3 border-t border-[var(--mx-hair)] bg-[var(--mx-surface)] p-4 sm:px-6">
          {error && (
            <p role="alert" className="text-sm text-red-400">
              {error}
            </p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onClose}
              className="mx-btn mx-btn-ghost"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="mx-btn mx-btn-primary disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save payout"}
            </button>
          </div>
        </footer>
      </form>
    </dialog>
  );
}