"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type InputHTMLAttributes,
} from "react";
import type { Market } from "../store";

export type NewAccount = {
  name: string;
  number?: string;
  broker: string;
  type: string;
  currency: string;
  initialBalance: number;
  currentBalance?: number;
  dailyCommission: number;
  propFirm: null | {
    phase: string;
    target: number;
    maxDrawdown: number;
    dailyDrawdown: number;
    minTradingDays: number;
    instantFunded?: boolean;
    consistencyRule?: number;
  };
};

const field =
  "mt-1 block min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-400/20 disabled:cursor-not-allowed disabled:opacity-50";

const programs = ["Evaluation", "Funded", "Instant Funded"] as const;
type Program = (typeof programs)[number];

function InputField({
  label,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="block text-sm font-medium text-slate-300">
      {label}
      <input {...props} className={field} />
    </label>
  );
}

function CloseIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
      className="h-5 w-5"
    >
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

function AccountIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-5 w-5"
    >
      <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H19v14H6.5A2.5 2.5 0 0 1 4 16.5v-9Z" />
      <path d="M4 10h16" />
      <path d="M8 14h3" />
    </svg>
  );
}

export default function AddAccountForm({
  onClose,
  onSave,
  defaultChecked = false,
  market,
}: {
  onClose: () => void;
  onSave: (account: NewAccount) => void | Promise<void>;
  defaultChecked?: boolean;
  market?: Market | null;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const isSynthetic = market === "Synthetic Indices";
  const propAllowed =
    market !== "Synthetic Indices" &&
    market !== "Stocks" &&
    market !== "Meme coins";
  const [isProp, setIsProp] = useState(defaultChecked && propAllowed);
  const [program, setProgram] = useState<Program>("Evaluation");
  const [consistencyRule, setConsistencyRule] = useState("40");
  const [error, setError] = useState("");

  useEffect(() => {
    if (isSynthetic) setIsProp(false);
  }, [isSynthetic]);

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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const form = new FormData(event.currentTarget);

    const name = String(form.get("name") ?? "").trim();
    const broker = String(form.get("broker") ?? "").trim();
    const accountNumber = String(form.get("accountNumber") ?? "").trim();
    const balanceText = String(form.get("initialBalance") ?? "");
    const currentBalanceText = String(form.get("currentBalance") ?? "").trim();
    const commissionText = String(form.get("dailyCommission") ?? "").trim();
    const initialBalance = Number(balanceText);
    const currentBalance = currentBalanceText
      ? Number(currentBalanceText)
      : initialBalance;
    const dailyCommission = commissionText ? Number(commissionText) : 0;

    if (
      !name ||
      !broker ||
      !balanceText.trim() ||
      !Number.isFinite(initialBalance) ||
      initialBalance < 0 ||
      (currentBalanceText !== "" &&
        (!Number.isFinite(currentBalance) || currentBalance < 0)) ||
      !Number.isFinite(dailyCommission) ||
      dailyCommission < 0
    ) {
      setError(
        "Enter an account name, broker, valid balances, and a valid daily commission.",
      );
      return;
    }

    const useProp = propAllowed && isProp;
    const isInstant = useProp && program === "Instant Funded";
    const consistency = Number(consistencyRule);

    if (
      isInstant &&
      (!Number.isFinite(consistency) ||
        consistency <= 0 ||
        consistency >= 100)
    ) {
      setError("Consistency rule must be between 0 and 100.");
      return;
    }

    const propFirm: NewAccount["propFirm"] = useProp
      ? {
          phase: isInstant ? "Funded" : program,
          target: Number(form.get("target")),
          maxDrawdown: Number(form.get("maxDrawdown")),
          dailyDrawdown: Number(form.get("dailyDrawdown")),
          minTradingDays: Number(form.get("minTradingDays")),
          instantFunded: isInstant,
          consistencyRule: isInstant ? consistency : undefined,
        }
      : null;

    if (
      propFirm &&
      [
        propFirm.target,
        propFirm.maxDrawdown,
        propFirm.dailyDrawdown,
        propFirm.minTradingDays,
      ].some((value) => !Number.isFinite(value) || value <= 0)
    ) {
      setError("Enter positive numbers for the prop firm percentages.");
      return;
    }

    const account: NewAccount = {
      name,
      number: accountNumber,
      broker,
      type: useProp ? String(form.get("accountType") ?? "Personal") : "Demo",
      currency: String(form.get("currency") ?? "USD"),
      initialBalance,
      currentBalance,
      dailyCommission,
      propFirm,
    };

    try {
      await onSave(account);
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
        <header className="flex shrink-0 items-start gap-3 border-b border-slate-800 bg-slate-900/80 p-4 sm:px-6">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-400/10 text-blue-300">
            <AccountIcon />
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="add-account-title"
                className="text-lg font-semibold sm:text-xl"
              >
                Add account
              </h2>
              {market && (
                <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-300">
                  {market}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              Add an account to your current market. Manual tracking only.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close account form"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-slate-700 text-slate-300 transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-blue-400"
          >
            <CloseIcon />
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-4 sm:p-6">
          <section className="space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-blue-400">
              Account details
            </h3>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-medium text-slate-300 sm:col-span-2">
                Account name
                <input
                  name="name"
                  placeholder="e.g. Personal Live"
                  maxLength={100}
                  required
                  className={field}
                />
              </label>

              <label className="block text-sm font-medium text-slate-300 sm:col-span-2">
                Broker / Prop firm
                <input
                  name="broker"
                  placeholder="e.g. IC Markets, FTMO"
                  maxLength={100}
                  required
                  className={field}
                />
              </label>

              <label className="block text-sm font-medium text-slate-300">
                Account number
                <input
                  name="accountNumber"
                  placeholder="e.g. 498778"
                  inputMode="numeric"
                  maxLength={20}
                  className={field}
                />
              </label>

              <label className="block text-sm font-medium text-slate-300">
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

              <label className="block text-sm font-medium text-slate-300">
                Account currency
                <select name="currency" defaultValue="USD" className={field}>
                  <option value="USD">USD — US Dollar</option>
                  <option value="EUR">EUR — Euro</option>
                  <option value="GBP">GBP — British Pound</option>
                  <option value="NGN">NGN — Nigerian Naira</option>
                </select>
              </label>

              <label className="block text-sm font-medium text-slate-300">
                Initial balance
                <input
                  name="initialBalance"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  placeholder="10000"
                  required
                  className={field}
                />
              </label>

              <label className="block text-sm font-medium text-slate-300">
                Current balance
                <input
                  name="currentBalance"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  placeholder="Leave blank for initial"
                  className={field}
                />
              </label>

              <label className="block text-sm font-medium text-slate-300">
                Daily commission
                <input
                  name="dailyCommission"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  className={field}
                />
              </label>
            </div>

            <p className="-mt-1 text-xs leading-relaxed text-slate-500">
              Use a current balance below the initial balance for accounts
              already in drawdown. Leave it blank to use the initial balance.
              Daily commission is the prop firm charge removed each day; set 0
              if there is none.
            </p>
          </section>

          <section
            className={`rounded-xl border p-4 ${
              propAllowed
                ? "border-slate-800 bg-slate-950/60"
                : "border-amber-400/20 bg-amber-400/5"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-slate-200">
                  Prop firm account
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  Track challenge and funded limits, and keep payouts tied to
                  this account.
                </p>
              </div>

              {propAllowed ? (
                <label className="flex shrink-0 cursor-pointer items-center gap-2 text-sm font-medium text-slate-300">
                  <span>Prop</span>
                  <input
                    type="checkbox"
                    checked={isProp}
                    onChange={(event) => setIsProp(event.target.checked)}
                    className="peer sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className="relative h-6 w-11 rounded-full bg-slate-700 transition after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:transition peer-checked:bg-blue-400 peer-checked:after:translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-blue-400/60 peer-disabled:opacity-40"
                  />
                </label>
              ) : (
                <span className="shrink-0 rounded-full bg-amber-400/10 px-2 py-1 text-[11px] font-medium text-amber-200">
                  Not available
                </span>
              )}
            </div>

            {!propAllowed && (
              <p className="mt-3 text-xs leading-relaxed text-amber-200/80">
                Prop firm accounts are only available for Forex and
                Cryptocurrency. Synthetic accounts are tracked as Demo accounts,
                and stocks or meme coins are not prop-firm markets.
              </p>
            )}

            {isProp && (
              <div className="mt-4 space-y-4 border-t border-slate-800 pt-4">
                <div>
                  <p className="text-xs font-medium text-slate-400">Program</p>
                  <div className="mt-2 grid grid-cols-3 gap-1 rounded-lg bg-slate-900 p-1">
                    {programs.map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setProgram(option)}
                        className={`min-h-9 rounded-md px-2 text-xs font-medium transition ${
                          program === option
                            ? "bg-blue-400 text-black"
                            : "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                        }`}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                </div>

                {program === "Instant Funded" && (
                  <InputField
                    label="Consistency rule (max % from one day)"
                    value={consistencyRule}
                    onChange={(event) => setConsistencyRule(event.target.value)}
                    type="number"
                    min="0.01"
                    max="99.99"
                    step="any"
                    placeholder="40"
                    required
                  />
                )}

                <div className="grid gap-4 sm:grid-cols-2">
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
              </div>
            )}
          </section>

          <p className="text-xs leading-relaxed text-slate-500">
            This creates a manual tracking account. It does not connect to your
            broker.
          </p>
        </div>

        <footer className="shrink-0 space-y-3 border-t border-slate-800 bg-slate-900 p-4 sm:px-6">
          {error && (
            <p role="alert" className="text-sm text-red-400">
              {error}
            </p>
          )}

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 rounded-lg border border-slate-700 px-4 text-sm font-medium text-slate-300 transition hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-11 rounded-lg bg-blue-400 px-5 text-sm font-semibold text-black transition hover:bg-blue-300"
            >
              Save account
            </button>
          </div>
        </footer>
      </form>
    </dialog>
  );
}
