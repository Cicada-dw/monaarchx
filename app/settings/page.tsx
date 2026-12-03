"use client";

import { useEffect, useState } from "react";
import AppShell from "../AppShell";
import { getProfile, saveProfile, type Profile } from "../store";

const field =
  "mt-1 block w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-sm text-white";

export default function SettingsPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setProfile(getProfile());
  }, []);

  if (!profile) {
    return (
      <AppShell title="Settings">
        <p className="mt-4 text-slate-400">Loading settings...</p>
      </AppShell>
    );
  }

  const set =
    (key: keyof Profile) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setProfile({ ...profile, [key]: e.target.value });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    saveProfile(profile);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <AppShell title="Settings">
      <p className="mt-2 text-slate-400">
        Manage your profile. Stored locally on this device.
      </p>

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
            onChange={set("email")}
            className={field}
            required
          />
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

        <button
          type="submit"
          className="rounded-lg bg-blue-400 px-4 py-2 text-sm font-medium text-black hover:bg-blue-300"
        >
          Save changes
        </button>

        {saved && <p className="text-sm text-emerald-400">Saved ✓</p>}
      </form>
    </AppShell>
  );
}
