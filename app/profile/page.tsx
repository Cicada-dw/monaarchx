"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "../AppShell";
import {
  getProfile,
  getTrades,
  getAccounts,
  getJournal,
  type Profile,
} from "../store";

export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [stats, setStats] = useState({
    trades: 0,
    closed: 0,
    accounts: 0,
    journal: 0,
  });

  useEffect(() => {
    setProfile(getProfile());
    const trades = getTrades();
    setStats({
      trades: trades.length,
      closed: trades.filter((t) => t.status === "Closed").length,
      accounts: getAccounts().length,
      journal: getJournal().length,
    });
  }, []);

  const initials = (profile?.name ?? "Trader")
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <AppShell title="Profile">
      {!profile ? (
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
