"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { createBacktestSession } from "../lib/supabaseData";

const field =
  "mt-1 block min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-400/20";

export default function BacktestSessionForm({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (session: Awaited<ReturnType<typeof createBacktestSession>>) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState("New backtest");
  const [strategy, setStrategy] = useState("SMC");
  const [instrument, setInstrument] = useState("GBPUSD");
  const [timeframe, setTimeframe] = useState("4H");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [model, setModel] = useState("Monaarchx Model 1");
  const [plannedTrades, setPlannedTrades] = useState("100");
  const [notes, setNotes] = useState("");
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

    if (!name.trim()) {
      setError("Add a session name.");
      return;
    }

    setSaving(true);
    try {
      const session = await createBacktestSession({
        name: name.trim(),
        strategy: strategy.trim() || "General",
        instrument: instrument.trim() || "GBPUSD",
        timeframe: timeframe.trim() || "4H",
        startDate: startDate || null,
        endDate: endDate || null,
        model: model.trim() || "Monaarchx Model 1",
        plannedTrades: Number(plannedTrades) || 0,
        notes: notes.trim() || null,
      });

      onCreated(session);
      onClose();
    } catch (problem) {
      const raw =
        problem instanceof Error ? problem.message : "Could not create session.";
      setError(
        /does not exist|42P01|PGRST205|schema cache/i.test(raw)
          ? "Backtesting tables are not available in Supabase yet. Run supabase/migrations/20261211_backtesting.sql for the same project, then reload."
          : raw,
      );
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="backtest-session-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 p-0 text-white shadow-2xl backdrop:bg-black/70"
    >
      <form onSubmit={handleSubmit} className="flex max-h-[90dvh] flex-col">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-800 p-4 sm:px-6">
          <div>
            <h2 id="backtest-session-title" className="text-lg font-semibold sm:text-xl">
              New backtesting session
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Define the market, period and model before you record trades.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close backtest session form"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800"
          >
            ✕
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm text-slate-300">
              Session name
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                className={field}
                required
              />
            </label>

            <label className="block text-sm text-slate-300">
              Strategy
              <input
                value={strategy}
                onChange={(event) => setStrategy(event.target.value)}
                className={field}
                placeholder="SMC, ICT, Price action..."
              />
            </label>

            <label className="block text-sm text-slate-300">
              Instrument
              <input
                value={instrument}
                onChange={(event) => setInstrument(event.target.value)}
                className={field}
                placeholder="GBPUSD"
              />
            </label>

            <label className="block text-sm text-slate-300">
              Timeframe
              <input
                value={timeframe}
                onChange={(event) => setTimeframe(event.target.value)}
                className={field}
                placeholder="4H / 15M"
              />
            </label>

            <label className="block text-sm text-slate-300">
              Trading model
              <input
                value={model}
                onChange={(event) => setModel(event.target.value)}
                className={field}
              />
            </label>

            <label className="block text-sm text-slate-300">
              Planned trades
              <input
                value={plannedTrades}
                onChange={(event) => setPlannedTrades(event.target.value)}
                type="number"
                min="0"
                className={field}
              />
            </label>

            <label className="block text-sm text-slate-300">
              Start date
              <input
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
                type="date"
                className={field}
              />
            </label>

            <label className="block text-sm text-slate-300">
              End date
              <input
                value={endDate}
                onChange={(event) => setEndDate(event.target.value)}
                type="date"
                className={field}
              />
            </label>
          </div>

          <label className="block text-sm text-slate-300">
            Notes
            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={3}
              className={field}
              placeholder="Market conditions, data source, rules under test..."
            />
          </label>

          <p className="text-xs leading-relaxed text-slate-500">
            Trades are recorded in R (risk multiples), so results stay comparable
            across instruments and account sizes.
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
              {saving ? "Saving..." : "Create session"}
            </button>
          </div>
        </footer>
      </form>
    </dialog>
  );
}