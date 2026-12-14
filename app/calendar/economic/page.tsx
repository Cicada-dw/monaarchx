"use client";

import { useEffect, useState, type FormEvent } from "react";
import AppShell from "../../AppShell";

type EconomicEvent = {
  id: string;
  title: string;
  date: string;
  time: string;
  category: string;
  impact: "High" | "Medium" | "Low";
  notes: string;
};

const STORAGE_KEY = "monaarchx_economic_events";
const categories = [
  "Interest rates",
  "CPI",
  "Jobs",
  "Central bank",
  "Earnings",
  "Other",
];

function loadEvents(): EconomicEvent[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveEvents(events: EconomicEvent[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
  } catch {
    // Storage can be unavailable in private mode; the list still works for the session.
  }
}

export default function EconomicCalendarPage() {
  const [events, setEvents] = useState<EconomicEvent[]>([]);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [category, setCategory] = useState("Other");
  const [impact, setImpact] = useState<EconomicEvent["impact"]>("Medium");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    setEvents(loadEvents());
  }, []);

  function addEvent(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (!title.trim() || !date) return;

    const entry: EconomicEvent = {
      id:
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      title: title.trim(),
      date,
      time,
      category,
      impact,
      notes: notes.trim(),
    };

    const next = [...events, entry].sort((a, b) =>
      `${a.date} ${a.time || "00:00"}`.localeCompare(`${b.date} ${b.time || "00:00"}`),
    );

    setEvents(next);
    saveEvents(next);
    setTitle("");
    setDate("");
    setTime("");
    setCategory("Other");
    setImpact("Medium");
    setNotes("");
  }

  function removeEvent(id: string) {
    const next = events.filter((event) => event.id !== id);
    setEvents(next);
    saveEvents(next);
  }

  return (
    <AppShell title="Economic Calendar">
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <p className="text-slate-400">
          Central-bank releases, inflation data and jobs reports that can move
          your market. Events are saved on this device.
        </p>
        <div className="text-right">
          <p className="text-sm font-medium text-slate-300">
            {events.length} event{events.length === 1 ? "" : "s"}
          </p>
          <p className="text-xs text-slate-500">Personal calendar</p>
        </div>
      </div>

      <form
        onSubmit={addEvent}
        className="mt-6 grid gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4 sm:grid-cols-2 xl:grid-cols-6"
      >
        <label className="xl:col-span-2">
          <span className="text-xs text-slate-400">Event</span>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="US CPI release"
            required
            className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white placeholder:text-slate-500 focus:border-blue-400/50 focus:outline-none"
          />
        </label>

        <label>
          <span className="text-xs text-slate-400">Date</span>
          <input
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            required
            className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white focus:border-blue-400/50 focus:outline-none"
          />
        </label>

        <label>
          <span className="text-xs text-slate-400">Time</span>
          <input
            type="time"
            value={time}
            onChange={(event) => setTime(event.target.value)}
            className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white focus:border-blue-400/50 focus:outline-none"
          />
        </label>

        <label>
          <span className="text-xs text-slate-400">Category</span>
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white focus:border-blue-400/50 focus:outline-none"
          >
            {categories.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span className="text-xs text-slate-400">Impact</span>
          <select
            value={impact}
            onChange={(event) =>
              setImpact(event.target.value as EconomicEvent["impact"])
            }
            className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white focus:border-blue-400/50 focus:outline-none"
          >
            <option>High</option>
            <option>Medium</option>
            <option>Low</option>
          </select>
        </label>

        <label className="xl:col-span-2">
          <span className="text-xs text-slate-400">Notes</span>
          <input
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="What to watch for"
            className="mt-1 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white placeholder:text-slate-500 focus:border-blue-400/50 focus:outline-none"
          />
        </label>

        <div className="flex items-end xl:col-span-2">
          <button
            type="submit"
            className="min-h-11 w-full rounded-lg bg-blue-400 px-4 text-sm font-medium text-black hover:bg-blue-300"
          >
            Add event
          </button>
        </div>
      </form>

      {events.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-slate-700 p-10 text-center text-sm text-slate-500">
          No economic events yet. Add a release and it will appear here.
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-xl border border-slate-800">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-slate-900/60 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3">Event</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Impact</th>
                <th className="px-4 py-3">Notes</th>
                <th className="px-4 py-3"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {events.map((event) => (
                <tr key={event.id} className="bg-slate-900/40">
                  <td className="px-4 py-3 text-slate-400">{event.date}</td>
                  <td className="px-4 py-3 text-slate-400">
                    {event.time || "—"}
                  </td>
                  <td className="px-4 py-3 font-medium">{event.title}</td>
                  <td className="px-4 py-3 text-slate-400">{event.category}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-1 text-xs ${
                        event.impact === "High"
                          ? "bg-red-400/10 text-red-400"
                          : event.impact === "Medium"
                            ? "bg-amber-400/10 text-amber-400"
                            : "bg-slate-800 text-slate-400"
                      }`}
                    >
                      {event.impact}
                    </span>
                  </td>
                  <td className="max-w-[220px] px-4 py-3 text-slate-400">
                    {event.notes || "—"}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => removeEvent(event.id)}
                      className="min-h-9 rounded-lg border border-red-400/30 px-3 text-xs text-red-400 hover:bg-red-400/10"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AppShell>
  );
}