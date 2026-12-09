"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type InputHTMLAttributes,
} from "react";

export type NewAccount = {
  name: string;
  number?: string;
  broker: string;
  type: string;
  currency: string;
  initialBalance: number;
  propFirm: null | {
    phase: string;
    target: number;
    maxDrawdown: number;
    dailyDrawdown: number;
    minTradingDays: number;
  };
};

const field =
  "mt-1 block min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-400/20";

function InputField({
  label,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="block text-sm text-slate-300">
      {label}
      <input {...props} className={field} />
    </label>
  );
}

export default function AddAccountForm({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (account: NewAccount) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [isProp, setIsProp] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    if (!dialog.open) {
      dialog.showModal();
    }

    return () => {
      document.body.style.overflow = previousOverflow;

      if (dialog.open) {
        dialog.close();
      }
    };
  }, []);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const form = new FormData(event.currentTarget);

    const name = String(form.get("name") ?? "").trim();
    const broker = String(form.get("broker") ?? "").trim();
    const accountNumber = String(form.get("accountNumber") ?? "").trim();
    const balanceText = String(form.get("initialBalance") ?? "");
    const initialBalance = Number(balanceText);

    if (
      !name ||
      !broker ||
      !balanceText.trim() ||
      !Number.isFinite(initialBalance) ||
      initialBalance < 0
    ) {
      setError("Enter an account name, broker, and valid starting balance.");
      return;
    }

    const propFirm: NewAccount["propFirm"] = isProp
      ? {
          phase: String(form.get("phase") ?? "Phase 1"),
          target: Number(form.get("target")),
          maxDrawdown: Number(form.get("maxDrawdown")),
          dailyDrawdown: Number(form.get("dailyDrawdown")),
          minTradingDays: Number(form.get("minTradingDays")),
        }
      : null;

    if (
      propFirm &&
      [
        propFirm.target,
        propFirm.maxDrawdown,
        propFirm.dailyDrawdown,
        propFirm.minTradingDays,
      ].some(
        (value) => !Number.isFinite(value) || value <= 0,
      )
    ) {
      setError("Enter positive numbers for the prop firm percentages.");
      return;
    }

    const account: NewAccount = {
      name,
      number: accountNumber,
      broker,
      type: String(form.get("accountType") ?? "Personal"),
      currency: String(form.get("currency") ?? "USD"),
      initialBalance,
      propFirm,
    };

    try {
      onSave(account);
      onClose();
    } catch {
      setError(
        "Could not save the account. Browser storage may be full. Your form is still here.",
      );
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="add-account-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 p-0 text-white shadow-2xl backdrop:bg-black/70"
    >
      <form onSubmit={handleSubmit} className="flex max-h-[90dvh] flex-col">
        {/* Header stays above the scrolling form */}
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-800 p-4 sm:px-6">
          <div>
            <h2
              id="add-account-title"
              className="text-lg font-semibold sm:text-xl"
            >
              Add Account
            </h2>

            <p className="mt-1 text-xs text-slate-400">
              Add an account to your current market.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close account form"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-blue-400"
          >
            ✕
          </button>
        </header>

        {/* Only this part scrolls */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-6">
          <InputField
            label="Account name"
            name="name"
            placeholder="e.g. Personal Live"
            maxLength={100}
            required
          />

          <InputField
            label="Broker / Prop firm"
            name="broker"
            placeholder="e.g. IC Markets, FTMO"
            maxLength={100}
            required
          />

          <InputField
            label="Account number"
            name="accountNumber"
            placeholder="e.g. 498778"
            inputMode="numeric"
            maxLength={20}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm text-slate-300">
              Account type
              <select
                name="accountType"
                defaultValue="Personal"
                className={field}
              >
                <option value="Personal">Personal</option>
                <option value="Demo">Demo</option>
                <option value="Challenge">Challenge</option>
                <option value="Funded">Funded</option>
                <option value="Evaluation">Evaluation</option>
              </select>
            </label>

            <label className="block text-sm text-slate-300">
              Account currency
              <select name="currency" defaultValue="USD" className={field}>
                <option value="USD">USD — US Dollar</option>
                <option value="EUR">EUR — Euro</option>
                <option value="GBP">GBP — British Pound</option>
                <option value="NGN">NGN — Nigerian Naira</option>
              </select>
            </label>
          </div>

          <InputField
            label="Initial balance"
            name="initialBalance"
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            placeholder="10000"
            required
          />

          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-slate-800 p-3 text-sm text-slate-300">
            <input
              type="checkbox"
              checked={isProp}
              onChange={(event) => setIsProp(event.target.checked)}
              className="h-5 w-5 shrink-0 accent-blue-400"
            />
            This is a prop firm account
          </label>

          {isProp && (
            <section className="space-y-4 rounded-xl border border-blue-400/20 bg-slate-950 p-4">
              <h3 className="text-sm font-medium text-blue-400">
                Prop firm details
              </h3>

              <label className="block text-sm text-slate-300">
                Challenge phase
                <select name="phase" defaultValue="Phase 1" className={field}>
                  <option value="Phase 1">Phase 1</option>
                  <option value="Phase 2">Phase 2</option>
                  <option value="Funded">Funded</option>
                </select>
              </label>

              <InputField
                label="Profit target (%)"
                name="target"
                type="number"
                inputMode="decimal"
                min="0.01"
                step="any"
                placeholder="10"
                required
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <InputField
                  label="Maximum drawdown (%)"
                  name="maxDrawdown"
                  type="number"
                  inputMode="decimal"
                  min="0.01"
                  max="100"
                  step="any"
                  placeholder="10"
                  required
                />

                <InputField
                  label="Daily drawdown (%)"
                  name="dailyDrawdown"
                  type="number"
                  inputMode="decimal"
                  min="0.01"
                  max="100"
                  step="any"
                  placeholder="5"
                  required
                />

                <InputField
                  label="Minimum trading days"
                  name="minTradingDays"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  step="1"
                  placeholder="5"
                  required
                />
              </div>
            </section>
          )}

          <p className="text-xs leading-relaxed text-slate-400">
            This creates a manual tracking account. It does not connect to your
            broker.
          </p>
        </div>

        {/* Actions stay below the scrolling form */}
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
              className="min-h-11 rounded-lg bg-blue-400 px-4 text-sm font-medium text-black hover:bg-blue-300"
            >
              Save Account
            </button>
          </div>
        </footer>
      </form>
    </dialog>
  );
}
