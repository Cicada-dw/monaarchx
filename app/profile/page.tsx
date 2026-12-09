"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "../AppShell";
import {
  fetchAccounts,
  fetchJournal,
  fetchProfile,
  fetchTrades,
} from "../lib/supabaseData";
import type { Profile } from "../store";

type Stats = {
  trades: number;
  closed: number;
  accounts: number;
  journal: number;
};

export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [stats, setStats] = useState<Stats>({
    trades: 0,
    closed: 0,
    accounts: 0,
    journal: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const [nextProfile, trades, accounts, journal] = await Promise.all([
          fetchProfile(),
          fetchTrades(),
          fetchAccounts(),
          fetchJournal(),
        ]);

        if (!active) return;

        setProfile(nextProfile);
        setStats({
          trades: trades.length,
          closed: trades.filter((trade) => trade.status === "Closed").length,
          accounts: accounts.length,
          journal: journal.length,
        });
      } catch (problem) {
        if (active) {
          setError(
            problem instanceof Error
              ? problem.message
              : "Could not load your profile.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, []);

  const initials = (profile?.name ?? "Trader")
    .split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <AppShell title="Profile">
      {error ? (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-red-400/30 bg-slate-900 p-4"
        >
          <p className="text-sm text-red-400">{error}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-3 rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800"
          >
            Try again
          </button>
        </div>
      ) : loading || !profile ? (
        <p className="mt-4 text-slate-400">Loading profile...</p>
      ) : (
        <>
          <div className="mt-6 flex items-center gap-5 rounded-xl border border-slate-800 bg-slate-900 p-6">
            <div className="grid h-20 w-20 shrink-0 place-items-center rounded-full bg-blue-400/20 text-2xl font-semibold text-blue-400">
              {initials}
            </div>
            <div>
              <h2 className="text-2xl font-semibold">{profile.name}</h2>
              <p className="mt-0.5 text-sm text-blue-400">
                {profile.tradingStyle}
              </p>
              <p className="mt-0.5 text-sm text-slate-400">{profile.email}</p>
              {profile.bio && (
                <p className="mt-2 max-w-lg text-sm text-slate-300">
                  {profile.bio}
                </p>
              )}
              <p className="mt-2 text-xs text-slate-500">
                Member since {profile.createdAt}
              </p>
            </div>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
              <p className="text-xs text-slate-400">Trades</p>
              <p className="mt-1 text-xl font-semibold">{stats.trades}</p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
              <p className="text-xs text-slate-400">Closed</p>
              <p className="mt-1 text-xl font-semibold">{stats.closed}</p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
              <p className="text-xs text-slate-400">Accounts</p>
              <p className="mt-1 text-xl font-semibold">{stats.accounts}</p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
              <p className="text-xs text-slate-400">Journal Entries</p>
              <p className="mt-1 text-xl font-semibold">{stats.journal}</p>
            </div>
          </div>

          <Link
            href="/settings"
            className="mt-6 inline-block rounded-lg bg-blue-400 px-4 py-2 text-sm font-medium text-black hover:bg-blue-300"
          >
            Edit profile
          </Link>
        </>
      )}
    </AppShell>
  );
}
