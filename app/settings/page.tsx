"use client";

import { useEffect, useState } from "react";
import AppShell from "../AppShell";
import { fetchProfile, saveProfileToDb } from "../lib/supabaseData";
import type { Profile } from "../store";

const field =
  "mt-1 block w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-sm text-white";

export default function SettingsPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    fetchProfile()
      .then((next) => {
        if (active) {
          setProfile(next);
          setLoading(false);
        }
      })
      .catch((problem) => {
        if (active) {
          setError(
            problem instanceof Error
              ? problem.message
              : "Could not load your profile.",
          );
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const set =
    (key: keyof Profile) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setProfile((previous) =>
        previous ? { ...previous, [key]: e.target.value } : previous,
      );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!profile || saving) return;

    setSaving(true);
    setSaved(false);
    setError("");

    try {
      const next = await saveProfileToDb({
        ...profile,
        name: profile.name.trim(),
        bio: profile.bio,
        tradingStyle: profile.tradingStyle.trim(),
      });
      setProfile(next);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (problem) {
      setError(
        problem instanceof Error
          ? problem.message
          : "Could not save your profile.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell title="Settings">
      <p className="mt-2 text-slate-400">
        Manage your profile. Stored on your account, so it follows you across
        devices.
      </p>

      {loading ? (
        <p className="mt-6 text-sm text-slate-400">Loading settings...</p>
      ) : error && !profile ? (
        <div
          role="alert"
          className="mt-6 rounded-xl border border-red-400/30 bg-slate-900 p-4"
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
      ) : profile ? (
        <form
          onSubmit={handleSubmit}
          className="mt-6 max-w-lg space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-6"
        >
          <label className="block text-sm">
            Name
            <input
              value={profile.name}
              onChange={set("name")}
              className={field}
              required
            />
          </label>

          <label className="block text-sm">
            Email
            <input
              type="email"
              value={profile.email}
              readOnly
              className={`${field} cursor-not-allowed text-slate-400`}
            />
            <span className="mt-1 block text-xs text-slate-500">
              This is the address you log in with.
            </span>
          </label>

          <label className="block text-sm">
            Trading Style
            <input
              value={profile.tradingStyle}
              onChange={set("tradingStyle")}
              placeholder="e.g. SMC, ICT, Price Action"
              className={field}
            />
          </label>

          <label className="block text-sm">
            Bio
            <textarea
              value={profile.bio}
              onChange={set("bio")}
              rows={3}
              placeholder="A short note about your trading"
              className={field}
            />
          </label>

          {error && <p className="text-sm text-red-400">{error}</p>}

          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-blue-400 px-4 py-2 text-sm font-medium text-black hover:bg-blue-300 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save changes"}
          </button>

          {saved && <p className="text-sm text-emerald-400">Saved ✓</p>}
        </form>
      ) : null}
    </AppShell>
  );
}
