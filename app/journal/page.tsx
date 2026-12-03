"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AppShell from "../AppShell";
import {
  getMarket,
  journalForMarket,
  tradesForMarket,
  type JournalEntry,
  type Market,
  type Trade,
} from "../store";
import JournalForm from "./JournalForm";
import {
  createJournal,
  fetchJournal,
  fetchTrades,
  getScreenshotUrl,
  removeJournal,
  uploadScreenshotIfNeeded,
} from "../lib/supabaseData";

type Tab = "All" | "Pre-Market" | "Trade Review" | "Psychology";
const tabs: Tab[] = ["All", "Pre-Market", "Trade Review", "Psychology"];

const categoryColor: Record<string, string> = {
  "Pre-Market": "bg-blue-400/10 text-blue-400",
  "Trade Review": "bg-purple-400/10 text-purple-400",
  Psychology: "bg-amber-400/10 text-amber-400",
};

function JournalImage({
  path,
  alt,
  className,
  onClick,
}: {
  path: string;
  alt: string;
  className?: string;
  onClick?: () => void;
}) {
  const [url, setUrl] = useState(path);

  useEffect(() => {
    let active = true;
    getScreenshotUrl(path).then((resolved) => {
      if (active) setUrl(resolved);
    });
    return () => {
      active = false;
    };
  }, [path]);

  return <img src={url} alt={alt} onClick={onClick} className={className} />;
}

export default function JournalPage() {
  const [market, setMarket] = useState<Market | null | undefined>(undefined);
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [tab, setTab] = useState<Tab>("All");
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [viewingImage, setViewingImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        setMarket(getMarket());
        const [journalEntries, allTrades] = await Promise.all([
          fetchJournal(),
          fetchTrades(),
        ]);
        setEntries(journalEntries);
        setTrades(allTrades);
      } catch (error) {
        console.error("Failed to load journal", error);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (market === undefined || loading) {
    return (
      <AppShell title="Journal">
        <p className="mt-4 text-slate-400">Loading your journal...</p>
      </AppShell>
    );
  }

  if (!market) {
    return (
      <AppShell title="Journal">
        <Link
          href="/select-market"
          className="mt-4 inline-block text-blue-400 underline"
        >
          Choose a market to open your journal
        </Link>
      </AppShell>
    );
  }

  const marketTrades = tradesForMarket(trades, market);
  const query = search.toLowerCase();

  const visibleEntries = journalForMarket(entries, market).filter((e) => {
    const matchesTab = tab === "All" || e.category === tab;
    const matchesSearch =
      !query ||
      e.title.toLowerCase().includes(query) ||
      e.content.toLowerCase().includes(query);
    return matchesTab && matchesSearch;
  });

  async function handleSave(entry: JournalEntry) {
    setSaving(true);
    try {
      const uploadedPaths: string[] = [];

      for (let i = 0; i < (entry.screenshots?.length ?? 0); i++) {
        const image = entry.screenshots?.[i];
        if (!image) continue;

        const path = await uploadScreenshotIfNeeded(
          image,
          `journal/${entry.id}/${i + 1}`,
        );
        if (path) uploadedPaths.push(path);
      }

      const created = await createJournal({
        ...entry,
        screenshots: uploadedPaths.length ? uploadedPaths : undefined,
      });

      setEntries((prev) => [created, ...prev]);
      setShowForm(false);
    } catch (error) {
      window.alert(
        `Could not save entry: ${
          error instanceof Error ? error.message : "Unknown error"
        }`,
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm("Delete this journal entry? This cannot be undone."))
      return;

    try {
      await removeJournal(id);
      setEntries((prev) => prev.filter((e) => e.id !== id));
    } catch (error) {
      window.alert(
        `Could not delete: ${
          error instanceof Error ? error.message : "Unknown error"
        }`,
      );
    }
  }

  const linkedTrade = (id?: string) => marketTrades.find((t) => t.id === id);

  return (
    <AppShell title="Journal">
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-slate-400">
            Your {market} journal — analysis, trade reviews, and mindset.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Showing: <span className="text-blue-400">{market}</span> ·{" "}
            {visibleEntries.length} entr
            {visibleEntries.length === 1 ? "y" : "ies"} · Other markets are
            hidden
          </p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          disabled={saving}
          className="rounded-lg bg-blue-400 px-4 py-2 text-sm font-medium text-black hover:bg-blue-300 disabled:opacity-50"
        >
          + New Entry
        </button>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                tab === t
                  ? "bg-blue-400 text-black"
                  : "bg-slate-900 text-slate-300 hover:bg-slate-800"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search entries..."
          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm sm:w-64"
        />
      </div>

      <div className="mt-6 space-y-4">
        {visibleEntries.length === 0 ? (
          <p className="text-sm text-slate-500">
            No {market} journal entries yet. Add your first one above.
          </p>
        ) : (
          visibleEntries.map((e) => {
            const trade = linkedTrade(e.tradeId);

            return (
              <div
                key={e.id}
                className="rounded-xl border border-slate-800 bg-slate-900 p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${categoryColor[e.category]}`}
                    >
                      {e.category}
                    </span>
                    <span className="text-sm text-slate-500">{e.date}</span>
                    {trade && (
                      <span className="text-xs text-slate-400">
                        · Linked: {trade.instrument} {trade.direction}
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() => handleDelete(e.id)}
                    className="text-xs text-slate-500 hover:text-red-400"
                  >
                    Delete
                  </button>
                </div>

                <h2 className="mt-3 text-lg font-semibold">{e.title}</h2>
                <p className="mt-1 whitespace-pre-line text-sm text-slate-300">
                  {e.content}
                </p>

                {e.screenshots && e.screenshots.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-3">
                    {e.screenshots.map((image, index) => (
                      <button
                        key={index}
                        type="button"
                        onClick={() => setViewingImage(image)}
                        title="View full size"
                        className="cursor-pointer overflow-hidden rounded-lg border border-slate-800 hover:border-blue-400/60"
                      >
                        <JournalImage
                          path={image}
                          alt={`${e.title} screenshot ${index + 1}`}
                          className="h-28 w-44 object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}

                {(e.mistakes || e.lessons) && (
                  <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                    {e.mistakes && (
                      <div className="rounded-lg bg-red-400/5 p-3">
                        <p className="text-xs font-medium text-red-400">
                          Mistake
                        </p>
                        <p className="mt-1 text-slate-300">{e.mistakes}</p>
                      </div>
                    )}
                    {e.lessons && (
                      <div className="rounded-lg bg-emerald-400/5 p-3">
                        <p className="text-xs font-medium text-emerald-400">
                          Lesson
                        </p>
                        <p className="mt-1 text-slate-300">{e.lessons}</p>
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-400">
                  {e.emotion && <span>Emotion: {e.emotion}</span>}
                  {e.confidence && <span>Confidence: {e.confidence}/10</span>}
                  {e.discipline && <span>Discipline: {e.discipline}/10</span>}
                </div>
              </div>
            );
          })
        )}
      </div>

      {showForm && (
        <JournalForm
          trades={marketTrades}
          market={market}
          onSave={handleSave}
          onClose={() => setShowForm(false)}
        />
      )}

      {viewingImage && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4"
          onClick={() => setViewingImage(null)}
        >
          <button
            type="button"
            onClick={() => setViewingImage(null)}
            aria-label="Close screenshot"
            className="absolute right-4 top-4 rounded-lg bg-slate-800 px-3 py-1.5 text-sm text-white hover:bg-slate-700"
          >
            ✕ Close
          </button>

          <JournalImage
            path={viewingImage}
            alt="Journal screenshot, full size"
            className="max-h-[90vh] max-w-full rounded-lg border border-slate-800 object-contain"
          />
        </div>
      )}
    </AppShell>
  );
}
