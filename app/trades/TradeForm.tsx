"use client";

import { useState } from "react";
import type { Account, Market, Trade } from "../store";

const field =
  "mt-1 block w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-sm text-white";

const MAX_IMAGE_SIZE = 700_000;
const MAX_BEFORE_IMAGES = 5;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

function readImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("The image could not be read."));
    };
    reader.onerror = () => reject(new Error("The image could not be read."));
    reader.readAsDataURL(file);
  });
}

function currentTime() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(
    now.getMinutes(),
  ).padStart(2, "0")}`;
}

function sessionForTime(time: string, assetClass: Market) {
  if (assetClass !== "Forex") return "Other / 24-hour market";

  const [hours, minutes] = time.split(":").map(Number);
  const total = (hours || 0) * 60 + (minutes || 0);

  if (total >= 22 * 60 || total < 7 * 60) return "Asian";
  if (total < 16 * 60) return "London";
  return "New York";
}

const instrumentPlaceholders: Record<Market, string> = {
  Forex: "e.g. EURUSD",
  "Synthetic Indices": "e.g. Volatility 75",
  Cryptocurrency: "e.g. BTCUSD",
  Stocks: "e.g. AAPL",
  "Meme coins": "e.g. high-liquidity meme token",
};

export default function TradeForm({
  accounts,
  market: assetClass,
  onSave,
  onClose,
}: {
  accounts: Account[];
  market: Market;
  onSave: (trade: Trade) => void;
  onClose: () => void;
}) {
  const [beforeScreenshots, setBeforeScreenshots] = useState<string[]>([]);
  const [imageError, setImageError] = useState("");
  const [accountId, setAccountId] = useState("");
  const [riskAmount, setRiskAmount] = useState("");
  const [entryTime, setEntryTime] = useState(currentTime());
  const [formError, setFormError] = useState("");

  const selectedAccount = accounts.find((item) => item.id === accountId) ?? null;
  const balance = selectedAccount?.balance ?? 0;
  const riskValue = Number(riskAmount);
  const riskPct =
    balance > 0 && Number.isFinite(riskValue) && riskValue > 0
      ? (riskValue / balance) * 100
      : 0;
  const autoSession = sessionForTime(entryTime, assetClass);

  function handleBeforeImages(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";

    const remaining = MAX_BEFORE_IMAGES - beforeScreenshots.length;
    const accepted: File[] = [];
    const problems: string[] = [];

    for (const file of files) {
      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        problems.push(`${file.name}: use JPG, PNG, or WebP.`);
      } else if (file.size > MAX_IMAGE_SIZE) {
        problems.push(`${file.name}: image must be under 700KB.`);
      } else if (accepted.length >= remaining) {
        problems.push(`${file.name}: maximum ${MAX_BEFORE_IMAGES} images.`);
      } else {
        accepted.push(file);
      }
    }

    if (accepted.length === 0) {
      setImageError(problems.join(" "));
      return;
    }

    setImageError("");
    Promise.all(accepted.map(readImageFile))
      .then((loaded) => {
        setBeforeScreenshots((previous) =>
          [...previous, ...loaded].slice(0, MAX_BEFORE_IMAGES),
        );
        setImageError(problems.join(" "));
      })
      .catch(() => {
        setImageError("One or more images could not be read.");
      });
  }

  function removeBeforeImage(index: number) {
    setBeforeScreenshots((previous) =>
      previous.filter((_, imageIndex) => imageIndex !== index),
    );
    setImageError("");
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");

    const form = new FormData(event.currentTarget);
    const account = accounts.find((item) => item.id === accountId);

    if (!account) {
      setFormError("Select a trading account.");
      return;
    }

    const risk = Number(riskAmount);
    if (!Number.isFinite(risk) || risk <= 0 || risk > account.balance) {
      setFormError(
        "Risk amount must be greater than zero and no more than the account balance.",
      );
      return;
    }

    const trade: Trade = {
      id: crypto.randomUUID(),
      accountId: account.id,
      accountName: account.name,
      assetClass,
      instrument: String(form.get("instrument")).trim().toUpperCase(),
      direction: form.get("direction") === "SELL" ? "SELL" : "BUY",
      entryPrice: Number(form.get("entryPrice")),
      exitPrice: null,
      stopLoss: Number(form.get("stopLoss")),
      takeProfit: Number(form.get("takeProfit")),
      lotSize: Number(form.get("lotSize")),
      riskPct: Math.round((risk / account.balance) * 10000) / 100,
      riskAmount: risk,
      entryTime,
      pnl: null,
      status: "Open",
      date: String(form.get("date")),
      compliant: form.get("compliant") === "yes",
      timeframe: String(form.get("timeframe") || ""),
      session: autoSession,
      setup: String(form.get("setup") || "").trim(),
      psychology: String(form.get("psychology") || ""),
      mistakes: String(form.get("mistakes") || "").trim() || undefined,
      explanation: String(form.get("explanation") || "").trim() || undefined,
      screenshots: beforeScreenshots.length
        ? { before: beforeScreenshots }
        : undefined,
    };

    onSave(trade);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-6 space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-5"
    >
      <div>
        <h2 className="text-xl font-semibold">Record an open trade</h2>
        <p className="mt-1 text-sm text-slate-400">
          This trade will be saved under {assetClass}.
        </p>
        {formError && (
          <p role="alert" className="mt-2 text-sm text-red-400">
            {formError}
          </p>
        )}
      </div>

      <label className="block text-sm">
        Trading account
        <select
          name="account"
          value={accountId}
          onChange={(event) => setAccountId(event.target.value)}
          className={field}
          required
        >
          <option value="" disabled>
            Select an account
          </option>

          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
            </option>
          ))}
        </select>
      </label>

      {accounts.length === 0 && (
        <p className="text-sm text-amber-400">
          Create an account from the Dashboard before recording a trade.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm">
          Selected market
          <input
            name="assetClass"
            value={assetClass}
            readOnly
            className={field}
          />
        </label>

        <label className="block text-sm">
          Direction
          <select name="direction" className={field}>
            <option value="BUY">Buy</option>
            <option value="SELL">Sell</option>
          </select>
        </label>

        <label className="block text-sm">
          Entry date
          <input name="date" type="date" className={field} required />
        </label>

        <label className="block text-sm">
          Pair / Instrument
          <input
            name="instrument"
            placeholder={instrumentPlaceholders[assetClass]}
            className={field}
            required
          />
        </label>

        <label className="block text-sm">
          Entry price
          <input
            name="entryPrice"
            type="number"
            step="any"
            min="0.00000001"
            className={field}
            required
          />
        </label>

        <label className="block text-sm">
          Stop loss
          <input
            name="stopLoss"
            type="number"
            step="any"
            min="0.00000001"
            className={field}
            required
          />
        </label>

        <label className="block text-sm">
          Take profit
          <input
            name="takeProfit"
            type="number"
            step="any"
            min="0.00000001"
            className={field}
            required
          />
        </label>

        <label className="block text-sm">
          Lot size
          <input
            name="lotSize"
            type="number"
            step="any"
            min="0.00000001"
            className={field}
            required
          />
        </label>

        <label className="block text-sm">
          Risk amount ({selectedAccount?.currency || "USD"})
          <input
            name="riskAmount"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0.01"
            value={riskAmount}
            onChange={(event) => setRiskAmount(event.target.value)}
            className={field}
            required
          />
          <span className="mt-1 block text-xs text-slate-500">
            {balance > 0
              ? `Risk: ${riskPct.toFixed(2)}% of ${new Intl.NumberFormat(
                  "en-US",
                  {
                    style: "currency",
                    currency: selectedAccount?.currency || "USD",
                  },
                ).format(balance)} balance.`
              : "Select an account with a balance."}
          </span>
        </label>

        <label className="block text-sm">
          Timeframe
          <select name="timeframe" className={field} defaultValue="">
            <option value="">Select timeframe</option>
            <option value="M1">M1</option>
            <option value="M5">M5</option>
            <option value="M15">M15</option>
            <option value="M30">M30</option>
            <option value="H1">H1</option>
            <option value="H4">H4</option>
            <option value="D1">D1</option>
            <option value="W1">W1</option>
          </select>
          <span className="mt-1 block text-xs text-slate-500">
            The chart interval you traded (M5, H1, D1). Not the stop or target.
          </span>
        </label>

        <label className="block text-sm">
          Entry time
          <input
            name="entryTime"
            type="time"
            value={entryTime}
            onChange={(event) => setEntryTime(event.target.value)}
            className={field}
            required
          />
          <span className="mt-1 block text-xs text-slate-500">
            Used to auto-detect the trading session.
          </span>
        </label>

        <label className="block text-sm">
          Trading session
          <input
            value={autoSession}
            readOnly
            className={`${field} bg-slate-950/70 text-slate-300`}
          />
          <span className="mt-1 block text-xs text-slate-500">
            Auto-detected from entry time and your device time.
          </span>
        </label>
      </div>

      <label className="block text-sm">
        Strategy setup
        <input
          name="setup"
          placeholder="e.g. Liquidity sweep and retest"
          className={field}
        />
      </label>

      <label className="block text-sm">
        Did you follow your trading plan?
        <select name="compliant" className={field} required defaultValue="">
          <option value="" disabled>
            Select an answer
          </option>
          <option value="yes">Yes</option>
          <option value="no">No</option>
        </select>
      </label>

      <div className="mt-6 rounded-xl border border-slate-800 bg-slate-950 p-4">
                <h3 className="text-sm font-medium text-slate-300">Trade notes</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Optional, but these feed the AI insights later.
                </p>

                <label className="mt-3 block text-sm text-slate-300">
                  Psychological state
                  <select name="psychology" className={field} defaultValue="">
                    <option value="">Select a state</option>
                    <option value="Calm">Calm</option>
                    <option value="Focused">Focused</option>
                    <option value="Confident">Confident</option>
                    <option value="Anxious">Anxious</option>
                    <option value="Fearful">Fearful</option>
                    <option value="Impatient">Impatient</option>
                    <option value="Frustrated">Frustrated</option>
                    <option value="FOMO">FOMO</option>
                    <option value="Excited">Excited</option>
                    <option value="Tired">Tired</option>
                    <option value="Other">Other</option>
                  </select>
                </label>

                <label className="mt-3 block text-sm text-slate-300">
                  Mistakes made
                  <textarea
                    name="mistakes"
                    rows={2}
                    placeholder="e.g. Entered before the retest"
                    className={field}
                  />
                </label>

                <label className="mt-3 block text-sm text-slate-300">
                  Trade explanation
                  <textarea
                    name="explanation"
                    rows={3}
                    placeholder="Why this trade, what you were waiting for, and how the plan said to trade it."
                    className={field}
                  />
                </label>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                <h3 className="text-sm font-semibold text-slate-200">
                  Before-entry screenshot
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  Optional. Add an image of the chart before you entered.
                </p>

                <label className="mt-3 block text-sm text-slate-300">
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    multiple
                    onChange={handleBeforeImages}
                    className="mt-2 block w-full text-sm text-slate-400 file:mr-4 file:rounded-lg file:border-0 file:bg-blue-400 file:px-3 file:py-2 file:text-sm file:font-medium file:text-black"
                  />
                </label>

                <p className="mt-2 text-xs text-slate-500">
                  Select several images. Up to {MAX_BEFORE_IMAGES} images.
                  JPG, PNG or WebP under 700KB each.
                </p>

                {imageError && (
                  <p className="mt-2 text-sm text-red-400">{imageError}</p>
                )}

                {beforeScreenshots.length > 0 && (
                  <div className="mt-4">
                    <p className="mb-2 text-xs font-medium uppercase tracking-wider text-blue-400">
                      Preview
                    </p>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {beforeScreenshots.map((image, index) => (
                        <div key={`${image}-${index}`} className="min-w-0">
                          <img
                            src={image}
                            alt={`Before-entry screenshot ${index + 1} preview`}
                            className="max-h-40 w-full rounded-lg border border-slate-800 object-contain"
                          />
                          <button
                            type="button"
                            onClick={() => removeBeforeImage(index)}
                            className="mt-1 min-h-9 w-full rounded-lg text-xs text-red-400 hover:bg-red-400/10"
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button
          type="submit"
          disabled={accounts.length === 0}
          className="rounded-lg bg-blue-400 px-4 py-2 font-medium text-black disabled:cursor-not-allowed disabled:opacity-50"
        >
          Save Trade
        </button>

        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-slate-700 px-4 py-2"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
