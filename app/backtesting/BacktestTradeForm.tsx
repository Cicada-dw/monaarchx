"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  createBacktestTrade,
} from "../lib/supabaseData";
import { buildBacktestTradeValues } from "./stats";
import type { BacktestTrade } from "./types";

const field =
  "mt-1 block min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-400/20";

function todayISO() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function BacktestTradeForm({
  sessionId,
  defaultInstrument,
  onSaved,
}: {
  sessionId: string;
  defaultInstrument: string;
  onSaved: (trade: BacktestTrade) => void;
}) {
  const [instrument, setInstrument] = useState(defaultInstrument);
  const [direction, setDirection] = useState<"Buy" | "Sell">("Buy");
  const [entryPrice, setEntryPrice] = useState("");
  const [stopLoss, setStopLoss] = useState("");
  const [takeProfit, setTakeProfit] = useState("");
  const [exitPrice, setExitPrice] = useState("");
  const [tradedAt, setTradedAt] = useState(todayISO());
  const [reason, setReason] = useState("");
  const [modelFollowed, setModelFollowed] = useState(true);
  const [entryScreenshot, setEntryScreenshot] = useState("");
  const [exitScreenshot, setExitScreenshot] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const preview = useMemo(() => {
    const entry = Number(entryPrice);
    const stop = Number(stopLoss);
    const target = Number(takeProfit);
    const exit = Number(exitPrice);

    if (
      !Number.isFinite(entry) ||
      !Number.isFinite(stop) ||
      !Number.isFinite(target) ||
      !Number.isFinite(exit)
    ) {
      return null;
    }

    try {
      return buildBacktestTradeValues(
        direction,
        entry,
        stop,
        target,
        exit,
      );
    } catch {
      return null;
    }
  }, [direction, entryPrice, stopLoss, takeProfit, exitPrice]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const entry = Number(entryPrice);
    const stop = Number(stopLoss);
    const target = Number(takeProfit);
    const exit = Number(exitPrice);

    if (!Number.isFinite(entry) || entry <= 0) {
      setError("Enter a valid entry price.");
      return;
    }
    if (!Number.isFinite(stop) || stop <= 0) {
      setError("Enter a valid stop loss.");
      return;
    }
    if (!Number.isFinite(target) || target <= 0) {
      setError("Enter a valid take profit.");
      return;
    }
    if (!Number.isFinite(exit) || exit <= 0) {
      setError("Enter a valid exit price.");
      return;
    }
    if (!tradedAt) {
      setError("Add the trade date.");
      return;
    }

    let values: ReturnType<typeof buildBacktestTradeValues>;
    try {
      values = buildBacktestTradeValues(
        direction,
        entry,
        stop,
        target,
        exit,
      );
    } catch {
      setError("Stop loss must differ from entry price.");
      return;
    }

    setSaving(true);
    try {
      const trade = await createBacktestTrade({
        sessionId,
        instrument: instrument.trim() || defaultInstrument,
        direction,
        entryPrice: entry,
        stopLoss: stop,
        takeProfit: target,
        exitPrice: exit,
        riskReward: values.riskReward,
        pnlR: values.pnlR,
        outcome: values.outcome,
        reason: reason.trim() || null,
        modelFollowed,
        entryScreenshot: entryScreenshot.trim() || null,
        exitScreenshot: exitScreenshot.trim() || null,
        tradedAt,
      });

      onSaved(trade);

      setEntryPrice("");
      setStopLoss("");
      setTakeProfit("");
      setExitPrice("");
      setReason("");
      setEntryScreenshot("");
      setExitScreenshot("");
      setError("");
    } catch (problem) {
      setError(
        problem instanceof Error ? problem.message : "Could not save trade.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-slate-800 bg-slate-900/40 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">Record a backtested trade</h3>
        {preview && (
          <span className="rounded-md border border-slate-700 bg-slate-950/60 px-2 py-1 text-xs tabular-nums text-slate-300">
            {preview.pnlR > 0 ? "+" : ""}
            {preview.pnlR.toFixed(2)} R · {preview.outcome}
          </span>
        )}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="block text-sm text-slate-300">
          Instrument
          <input
            value={instrument}
            onChange={(event) => setInstrument(event.target.value)}
            className={field}
          />
        </label>

        <label className="block text-sm text-slate-300">
          Direction
          <select
            value={direction}
            onChange={(event) =>
              setDirection(event.target.value as "Buy" | "Sell")
            }
            className={field}
          >
            <option>Buy</option>
            <option>Sell</option>
          </select>
        </label>

        <label className="block text-sm text-slate-300">
          Entry
          <input
            value={entryPrice}
            onChange={(event) => setEntryPrice(event.target.value)}
            type="number"
            step="any"
            className={field}
            required
          />
        </label>

        <label className="block text-sm text-slate-300">
          Stop loss
          <input
            value={stopLoss}
            onChange={(event) => setStopLoss(event.target.value)}
            type="number"
            step="any"
            className={field}
            required
          />
        </label>

        <label className="block text-sm text-slate-300">
          Take profit
          <input
            value={takeProfit}
            onChange={(event) => setTakeProfit(event.target.value)}
            type="number"
            step="any"
            className={field}
            required
          />
        </label>

        <label className="block text-sm text-slate-300">
          Exit
          <input
            value={exitPrice}
            onChange={(event) => setExitPrice(event.target.value)}
            type="number"
            step="any"
            className={field}
            required
          />
        </label>

        <label className="block text-sm text-slate-300">
          Date
          <input
            value={tradedAt}
            onChange={(event) => setTradedAt(event.target.value)}
            type="date"
            className={field}
            required
          />
        </label>

        <label className="block text-sm text-slate-300">
          Entry screenshot URL (optional)
          <input
            value={entryScreenshot}
            onChange={(event) => setEntryScreenshot(event.target.value)}
            type="url"
            placeholder="https://..."
            className={field}
          />
        </label>

        <label className="block text-sm text-slate-300">
          Exit screenshot URL (optional)
          <input
            value={exitScreenshot}
            onChange={(event) => setExitScreenshot(event.target.value)}
            type="url"
            placeholder="https://..."
            className={field}
          />
        </label>
      </div>

      <label className="mt-3 block text-sm text-slate-300">
        Reason for entry
        <textarea
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          rows={2}
          className={field}
          placeholder="Setup, confluence, what had to be true..."
        />
      </label>

      <label className="mt-3 flex items-center gap-2 text-sm text-slate-300">
        <input
          type="checkbox"
          checked={modelFollowed}
          onChange={(event) => setModelFollowed(event.target.checked)}
          className="h-4 w-4 accent-blue-400"
        />
        I followed the trading model for this trade
      </label>

      {error && (
        <p role="alert" className="mt-3 text-sm text-red-400">
          {error}
        </p>
      )}

      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          Risk is measured from entry to stop loss. R is calculated from the
          actual exit.
        </p>
        <button
          type="submit"
          disabled={saving}
          className="min-h-11 rounded-lg bg-blue-400 px-4 text-sm font-medium text-black hover:bg-blue-300 disabled:opacity-60"
        >
          {saving ? "Saving..." : "Add trade"}
        </button>
      </div>
    </form>
  );
}