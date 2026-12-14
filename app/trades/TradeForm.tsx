"use client";

import { useState } from "react";
import type { Account, Market, Trade } from "../store";

const field =
  "mt-1 block w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-sm text-white";

const MAX_IMAGE_SIZE = 700_000;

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
  const [beforeScreenshot, setBeforeScreenshot] = useState("");
  const [imageError, setImageError] = useState("");

  function handleImage(file: File | null) {
    setImageError("");

    if (!file) {
      setBeforeScreenshot("");
      return;
    }

    if (!file.type.startsWith("image/")) {
      setImageError("Please select an image file.");
      setBeforeScreenshot("");
      return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      setImageError("Image is too large. Please use one under 700KB.");
      setBeforeScreenshot("");
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      setBeforeScreenshot(String(reader.result));
    };

    reader.onerror = () => {
      setImageError("The image could not be read.");
      setBeforeScreenshot("");
    };

    reader.readAsDataURL(file);
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const form = new FormData(event.currentTarget);
    const account = accounts.find((item) => item.id === form.get("account"));

    if (!account) return;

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
      riskPct: Number(form.get("riskPct")),
      pnl: null,
      status: "Open",
      date: String(form.get("date")),
      compliant: form.get("compliant") === "yes",
      timeframe: String(form.get("timeframe") || ""),
      session: String(form.get("session") || ""),
      setup: String(form.get("setup") || "").trim(),
      psychology: String(form.get("psychology") || ""),
      mistakes: String(form.get("mistakes") || "").trim() || undefined,
      explanation: String(form.get("explanation") || "").trim() || undefined,
      screenshots: beforeScreenshot
        ? {
            before: beforeScreenshot,
          }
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
      </div>

      <label className="block text-sm">
        Trading account
        <select name="account" className={field} required defaultValue="">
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
          Risk percentage
          <input
            name="riskPct"
            type="number"
            step="any"
            min="0"
            max="100"
            className={field}
            required
          />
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
        </label>

        <label className="block text-sm">
          Trading session
          <select name="session" className={field} defaultValue="">
            <option value="">Select session</option>
            <option value="Asian">Asian</option>
            <option value="London">London</option>
            <option value="New York">New York</option>
            <option value="Other">Other / 24-hour market</option>
          </select>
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
                    onChange={(event) => handleImage(event.target.files?.[0] ?? null)}
                    className="mt-2 block w-full text-sm text-slate-400 file:mr-4 file:rounded-lg file:border-0 file:bg-blue-400 file:px-3 file:py-2 file:text-sm file:font-medium file:text-black"
                  />
                </label>

                <p className="mt-2 text-xs text-slate-500">
                  Use JPG, PNG or WebP under 700KB.
                </p>

                {imageError && (
                  <p className="mt-2 text-sm text-red-400">{imageError}</p>
                )}

                {beforeScreenshot && (
                  <div className="mt-4">
                    <p className="mb-2 text-xs font-medium uppercase tracking-wider text-blue-400">
                      Preview
                    </p>

                    <img
                      src={beforeScreenshot}
                      alt="Before-entry screenshot preview"
                      className="max-h-72 w-full rounded-lg border border-slate-800 object-contain"
                    />

                    <button
                      type="button"
                      onClick={() => setBeforeScreenshot("")}
                      className="mt-2 text-xs text-red-400 hover:text-red-300"
                    >
                      Remove screenshot
                    </button>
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
