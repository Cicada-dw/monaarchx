"use client";

import { useEffect, useState, type FormEvent } from "react";
import AppShell from "../AppShell";
import Certificates from "./Certificates";
import Goals from "./Goals";
import { userGet, userSet } from "../userStorage";

type Milestone = {
  id: string;
  title: string;
  date: string;
  isPublic: boolean;
};

type Tab = "Milestones" | "Certificates" | "Goals";

const tabs: Tab[] = ["Milestones", "Certificates", "Goals"];
const STORAGE_KEY = "monaarchx_milestones";

function loadMilestones(): Milestone[] {
  try {
    const saved = userGet(STORAGE_KEY);
    return saved ? (JSON.parse(saved) as Milestone[]) : [];
  } catch {
    return [];
  }
}

export default function AchievementsPage() {
  const [tab, setTab] = useState<Tab>("Milestones");
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setMilestones(loadMilestones());
    setLoaded(true);
  }, []);

  function saveMilestones(updated: Milestone[]) {
    setError("");

    try {
      userSet(STORAGE_KEY, JSON.stringify(updated));
      setMilestones(updated);
      return true;
    } catch {
      setError("Could not save your milestones. Browser storage may be full.");
      return false;
    }
  }

  function addMilestone(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!title.trim() || !date) return;

    const newMilestone: Milestone = {
      id: crypto.randomUUID(),
      title: title.trim(),
      date,
      isPublic: false,
    };

    if (saveMilestones([newMilestone, ...milestones])) {
      setTitle("");
      setDate("");
    }
  }

  function toggleVisibility(id: string) {
    saveMilestones(
      milestones.map((item) =>
        item.id === id ? { ...item, isPublic: !item.isPublic } : item,
      ),
    );
  }

  function deleteMilestone(id: string) {
    if (!window.confirm("Delete this milestone?")) return;

    saveMilestones(milestones.filter((item) => item.id !== id));
  }

  return (
    <AppShell title="Achievements">
      <p className="mt-2 text-sm text-slate-400 sm:text-base">
        Milestones, certificates, and goals that show your trading journey.
      </p>

      <div className="mt-6 flex flex-wrap gap-2">
        {tabs.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setTab(item)}
            className={`min-h-11 rounded-lg px-4 text-sm font-medium ${
              tab === item
                ? "bg-blue-400 text-black"
                : "bg-slate-900 text-slate-300 hover:bg-slate-800"
            }`}
          >
            {item}
          </button>
        ))}
      </div>

      {tab === "Milestones" && (
        <>
          <form
            onSubmit={addMilestone}
            className="mt-6 rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-5"
          >
            <h2 className="font-semibold">Add a milestone</h2>

            <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto_auto]">
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="e.g. First funded account"
                aria-label="Milestone title"
                maxLength={120}
                required
                className="min-h-11 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white outline-none focus:border-blue-400"
              />

              <input
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                aria-label="Milestone date"
                required
                className="min-h-11 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white outline-none focus:border-blue-400"
              />

              <button
                type="submit"
                className="min-h-11 rounded-lg bg-blue-400 px-4 text-sm font-medium text-black hover:bg-blue-300"
              >
                Add milestone
              </button>
            </div>

            {error && (
              <p role="alert" className="mt-3 text-sm text-red-400">
                {error}
              </p>
            )}
          </form>

          <div className="mt-6 space-y-3">
            {!loaded ? (
              <p className="text-sm text-slate-400">Loading milestones...</p>
            ) : milestones.length === 0 ? (
              <p className="text-sm text-slate-400">
                No milestones yet. Add your first one above.
              </p>
            ) : (
              milestones.map((item) => (
                <article
                  key={item.id}
                  className="flex flex-col gap-4 rounded-xl border border-slate-800 bg-slate-900 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <h2 className="wrap-break-word font-medium">
                      {item.title}
                    </h2>
                    <p className="mt-1 text-sm text-slate-400">{item.date}</p>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => toggleVisibility(item.id)}
                      className="min-h-11 flex-1 rounded-lg border border-slate-700 px-3 text-xs hover:bg-slate-800 sm:flex-none"
                    >
                      {item.isPublic ? "Marked public" : "Private"}
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteMilestone(item.id)}
                      className="min-h-11 flex-1 rounded-lg border border-red-400/30 px-3 text-xs text-red-400 hover:bg-red-400/10 sm:flex-none"
                    >
                      Delete
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>

          <p className="mt-4 text-xs text-slate-500">
            “Marked public” does not publish anything yet. Public profiles are a
            future feature.
          </p>
        </>
      )}

      {tab === "Certificates" && <Certificates />}
      {tab === "Goals" && <Goals />}
    </AppShell>
  );
}
