"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { getMarket, type Market } from "../store";
import { userGet, userSet } from "../userStorage";

type GoalCategory = "Profit" | "Consistency" | "Discipline" | "Growth";

type Goal = {
  id: string;
  title: string;
  category: GoalCategory;
  target: number;
  current: number;
  unit: string;
  deadline?: string;
  market: Market;
  createdAt: string;
};

const GOALS_KEY = "monaarchx_goals";

const field =
  "mt-1 block min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white outline-none focus:border-blue-400";

function loadGoals(): Goal[] {
  try {
    const saved = userGet(GOALS_KEY);
    return saved ? (JSON.parse(saved) as Goal[]) : [];
  } catch {
    return [];
  }
}

export default function Goals() {
  const [market, setMarket] = useState<Market | null | undefined>(undefined);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [error, setError] = useState("");

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<GoalCategory>("Profit");
  const [target, setTarget] = useState("");
  const [current, setCurrent] = useState("0");
  const [unit, setUnit] = useState("$");
  const [deadline, setDeadline] = useState("");

  useEffect(() => {
    setMarket(getMarket());
    setGoals(loadGoals());
  }, []);

  function saveGoals(updated: Goal[]) {
    setError("");

    try {
      userSet(GOALS_KEY, JSON.stringify(updated));
      setGoals(updated);
      return true;
    } catch {
      setError("Could not save your goals.");
      return false;
    }
  }

  function addGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!market) return;

    const targetNumber = Number(target);
    const currentNumber = Math.max(0, Number(current) || 0);

    if (!title.trim() || !Number.isFinite(targetNumber) || targetNumber <= 0) {
      setError("Enter a title and a valid target.");
      return;
    }

    const newGoal: Goal = {
      id: crypto.randomUUID(),
      title: title.trim(),
      category,
      target: targetNumber,
      current: currentNumber,
      unit,
      deadline: deadline || undefined,
      market,
      createdAt: new Date().toISOString().slice(0, 10),
    };

    if (saveGoals([newGoal, ...goals])) {
      setTitle("");
      setTarget("");
      setCurrent("0");
      setDeadline("");
    }
  }

  function updateProgress(goal: Goal) {
    const value = window.prompt(
      `Update progress for "${goal.title}"`,
      String(goal.current),
    );

    if (value === null) return;

    const nextValue = Number(value);

    if (!Number.isFinite(nextValue)) {
      setError("Enter a valid progress number.");
      return;
    }

    saveGoals(
      goals.map((item) =>
        item.id === goal.id
          ? { ...item, current: Math.max(0, nextValue) }
          : item,
      ),
    );
  }

  function deleteGoal(id: string) {
    if (!window.confirm("Delete this goal?")) return;

    saveGoals(goals.filter((goal) => goal.id !== id));
  }

  if (market === undefined) {
    return <p className="mt-6 text-sm text-slate-400">Loading goals...</p>;
  }

  if (!market) {
    return (
      <div className="mt-6">
        <Link href="/select-market" className="text-blue-400 underline">
          Choose a market to set goals
        </Link>
      </div>
    );
  }

  const visibleGoals = goals.filter(
    (goal) => (goal.market || "Forex") === market,
  );

  return (
    <div className="mt-6">
      <h2 className="text-lg font-semibold">Trading Goals</h2>

      <p className="mt-1 text-sm text-slate-500">
        Goals for your {market} trading.
      </p>

      <form
        onSubmit={addGoal}
        className="mt-4 space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-5"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm text-slate-300">
            Goal title
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Reach $11,000 balance"
              className={field}
              required
            />
          </label>

          <label className="block text-sm text-slate-300">
            Category
            <select
              value={category}
              onChange={(event) =>
                setCategory(event.target.value as GoalCategory)
              }
              className={field}
            >
              <option value="Profit">Profit</option>
              <option value="Consistency">Consistency</option>
              <option value="Discipline">Discipline</option>
              <option value="Growth">Growth</option>
            </select>
          </label>

          <label className="block text-sm text-slate-300">
            Target
            <input
              type="number"
              step="any"
              min="0.0001"
              value={target}
              onChange={(event) => setTarget(event.target.value)}
              className={field}
              required
            />
          </label>

          <label className="block text-sm text-slate-300">
            Current progress
            <input
              type="number"
              step="any"
              min="0"
              value={current}
              onChange={(event) => setCurrent(event.target.value)}
              className={field}
            />
          </label>

          <label className="block text-sm text-slate-300">
            Unit
            <select
              value={unit}
              onChange={(event) => setUnit(event.target.value)}
              className={field}
            >
              <option value="$">$</option>
              <option value="%">%</option>
              <option value="trades">trades</option>
              <option value="days">days</option>
              <option value="R">R</option>
            </select>
          </label>

          <label className="block text-sm text-slate-300">
            Deadline
            <input
              type="date"
              value={deadline}
              onChange={(event) => setDeadline(event.target.value)}
              className={field}
            />
          </label>
        </div>

        {error && <p className="text-sm text-red-400">{error}</p>}

        <button
          type="submit"
          className="min-h-11 w-full rounded-lg bg-blue-400 px-4 text-sm font-medium text-black hover:bg-blue-300 sm:w-auto"
        >
          + Add Goal
        </button>
      </form>

      <div className="mt-4 space-y-3">
        {visibleGoals.length === 0 ? (
          <p className="text-sm text-slate-500">No {market} goals yet.</p>
        ) : (
          visibleGoals.map((goal) => {
            const percentage =
              goal.target > 0
                ? Math.min(100, (goal.current / goal.target) * 100)
                : 0;

            const complete = goal.current >= goal.target;

            return (
              <article
                key={goal.id}
                className="rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-5"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <h3 className="wrap-break-word font-semibold">
                      {goal.title}
                    </h3>

                    <p className="mt-1 text-xs text-slate-500">
                      {goal.category}
                      {goal.deadline ? ` · Deadline: ${goal.deadline}` : ""}
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => updateProgress(goal)}
                      className="min-h-11 flex-1 rounded-lg border border-slate-700 px-3 text-xs sm:flex-none"
                    >
                      Update
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteGoal(goal.id)}
                      className="min-h-11 flex-1 rounded-lg border border-red-400/30 px-3 text-xs text-red-400 sm:flex-none"
                    >
                      Delete
                    </button>
                  </div>
                </div>

                <div className="mt-4 flex justify-between text-sm">
                  <span className="text-slate-400">
                    {goal.current} / {goal.target} {goal.unit}
                  </span>

                  <span
                    className={complete ? "text-emerald-400" : "text-blue-400"}
                  >
                    {percentage.toFixed(0)}%
                  </span>
                </div>

                <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full ${
                      complete ? "bg-emerald-400" : "bg-blue-400"
                    }`}
                    style={{ width: `${percentage}%` }}
                  />
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
