"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import AppShell from "../AppShell";
import {
  fetchAccounts,
  fetchPayouts,
  fetchProfile,
  fetchTrades,
  saveProfileToDb,
  type Payout,
} from "../lib/supabaseData";
import { supabase } from "../lib/supabase";
import type { Account, Profile, Trade } from "../store";
import { userGet, userSet } from "../userStorage";

const field =
  "mt-1 block w-full rounded-lg border border-slate-700 bg-slate-950 p-2 text-sm outline-none focus:border-blue-400";

const currencies = [
  "USD",
  "EUR",
  "GBP",
  "NGN",
  "ZAR",
  "KES",
  "GHS",
  "XOF",
  "CAD",
  "AUD",
  "JPY",
  "INR",
];

const timezones = [
  "UTC",
  "Africa/Accra",
  "Africa/Lagos",
  "Europe/London",
  "Europe/Berlin",
  "America/New_York",
  "America/Chicago",
  "America/Sao_Paulo",
  "Asia/Kolkata",
  "Asia/Singapore",
  "Australia/Sydney",
];

type Tab =
  | "profile"
  | "preferences"
  | "regional"
  | "appearance"
  | "notifications"
  | "security"
  | "data"
  | "subscription";

type Preferences = {
  defaultMarket:
    | "Forex"
    | "Synthetic Indices"
    | "Cryptocurrency"
    | "Stocks"
    | "Meme coins";
  defaultRange: "30D" | "90D" | "All";
  chartStyle: "bars" | "curve" | "combined";
  density: "comfortable" | "compact";
  dateFormat: "MM/DD/YYYY" | "DD/MM/YYYY" | "YYYY-MM-DD";
  timeFormat: "12-hour" | "24-hour";
  numberFormat: "en-US" | "en-NG" | "de-DE";
  theme: "dark" | "system";
  sidebarCollapsed: boolean;
  notifyTradeAlerts: boolean;
  notifyInsights: boolean;
  notifyPlan: boolean;
  notifyWeekly: boolean;
  notifyPayouts: boolean;
  notifyAccounts: boolean;
  notifyEconomic: boolean;
  emailNotifications: boolean;
  inAppNotifications: boolean;
};

const defaultPreferences: Preferences = {
  defaultMarket: "Forex",
  defaultRange: "30D",
  chartStyle: "combined",
  density: "comfortable",
  dateFormat: "MM/DD/YYYY",
  timeFormat: "24-hour",
  numberFormat: "en-US",
  theme: "dark",
  sidebarCollapsed: false,
  notifyTradeAlerts: true,
  notifyInsights: true,
  notifyPlan: true,
  notifyWeekly: true,
  notifyPayouts: true,
  notifyAccounts: true,
  notifyEconomic: false,
  emailNotifications: true,
  inAppNotifications: true,
};

function download(filename: string, contents: string, type: string) {
  const blob = new Blob([contents], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function csv(rows: Record<string, unknown>[]) {
  const header = Object.keys(rows[0] ?? {});
  const escape = (value: unknown) => {
    const text = value == null ? "" : String(value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return [header, ...rows.map((row) => header.map((key) => escape(row[key])))]
    .map((row) => row.join(","))
    .join("\n");
}

export default function SettingsPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("profile");
  const [prefs, setPrefs] = useState<Preferences>(defaultPreferences);
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefsSaved, setPrefsSaved] = useState(false);
  const [exporting, setExporting] = useState<string | null>(null);
  const [dataError, setDataError] = useState("");
  const router = useRouter();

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

    const raw = userGet("settings_prefs");
    if (raw) {
      try {
        setPrefs((current) => ({
          ...current,
          ...(JSON.parse(raw) as Partial<Preferences>),
        }));
      } catch {
        // Keep defaults if the stored preferences are malformed.
      }
    }
    setPrefsLoaded(true);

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

  function update<K extends keyof Profile>(key: K, value: Profile[K]) {
    setProfile((previous) =>
      previous ? { ...previous, [key]: value } : previous,
    );
  }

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

  const updatePref = <K extends keyof Preferences>(
    key: K,
    value: Preferences[K],
  ) => {
    setPrefs((previous) => ({ ...previous, [key]: value }));
  };

  async function handlePreferencesSubmit(event: FormEvent) {
    event.preventDefault();
    setSavingPrefs(true);
    setPrefsSaved(false);
    setDataError("");

    try {
      userSet("settings_prefs", JSON.stringify(prefs));
      window.dispatchEvent(new Event("monaarchx_prefs"));

      if (tab === "regional" && profile) {
        setProfile(await saveProfileToDb(profile));
      }

      if (tab === "notifications" && profile) {
        const nextProfile: Profile = {
          ...profile,
          notifyTradeAlerts: prefs.notifyTradeAlerts,
          notifyInsights: prefs.notifyInsights,
        };
        setProfile(await saveProfileToDb(nextProfile));
      }

      setPrefsSaved(true);
      setTimeout(() => setPrefsSaved(false), 2000);
    } catch (problem) {
      setDataError(
        problem instanceof Error ? problem.message : "Could not save preferences.",
      );
    } finally {
      setSavingPrefs(false);
    }
  }

  async function signOutAll() {
    await supabase.auth.signOut({ scope: "global" });
    router.replace("/login");
  }

  async function exportCsv(filename: string, rows: Record<string, unknown>[]) {
    setExporting(filename);
    setDataError("");
    try {
      download(`monaarchx_${filename}.csv`, csv(rows), "text/csv;charset=utf-8;");
    } finally {
      setExporting(null);
    }
  }

  async function exportTrades() {
    setExporting("trades");
    setDataError("");
    try {
      const rows = (await fetchTrades()).map((trade: Trade) => ({
        id: trade.id,
        account: trade.accountName,
        instrument: trade.instrument,
        direction: trade.direction,
        entry: trade.entryPrice,
        exit: trade.exitPrice ?? "",
        stopLoss: trade.stopLoss,
        takeProfit: trade.takeProfit,
        pnl: trade.pnl ?? "",
        status: trade.status,
        date: trade.date,
        compliant: trade.compliant,
      }));
      await exportCsv("trades", rows);
    } catch (problem) {
      setDataError(
        problem instanceof Error ? problem.message : "Could not export trades.",
      );
      setExporting(null);
    }
  }

  async function exportAccounts() {
    setExporting("accounts");
    setDataError("");
    try {
      const rows = (await fetchAccounts()).map((account: Account) => ({
        id: account.id,
        name: account.name,
        type: account.type,
        market: account.market ?? "",
        broker: account.broker,
        currency: account.currency,
        balance: account.balance,
        equity: account.equity,
        initial: account.initial,
        status: account.status ?? "Open",
      }));
      await exportCsv("accounts", rows);
    } catch (problem) {
      setDataError(
        problem instanceof Error ? problem.message : "Could not export accounts.",
      );
      setExporting(null);
    }
  }

  async function exportPayouts() {
    setExporting("payouts");
    setDataError("");
    try {
      const rows = (await fetchPayouts()).map((payout: Payout) => ({
        id: payout.id,
        account: payout.accountName,
        accountType: payout.accountType,
        payoutType: payout.payoutType ?? "",
        amount: payout.amount,
        currency: payout.currency,
        requested: payout.dateRequested,
        received: payout.dateReceived ?? "",
        status: payout.status,
        reference: payout.reference ?? "",
        notes: payout.notes ?? "",
      }));
      await exportCsv("payouts", rows);
    } catch (problem) {
      setDataError(
        problem instanceof Error ? problem.message : "Could not export payouts.",
      );
      setExporting(null);
    }
  }

  async function exportFullData() {
    setExporting("full");
    setDataError("");
    try {
      const [trades, accounts, payouts] = await Promise.all([
        fetchTrades(),
        fetchAccounts(),
        fetchPayouts(),
      ]);
      download(
        "monaarchx_full_data.json",
        JSON.stringify(
          { exportedAt: new Date().toISOString(), profile, trades, accounts, payouts },
          null,
          2,
        ),
        "application/json",
      );
    } catch (problem) {
      setDataError(
        problem instanceof Error ? problem.message : "Could not export your data.",
      );
      setExporting(null);
    }
  }

  function section(title: string, copy: string, children: React.ReactNode) {
    return (
      <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:p-6">
        <h2 className="text-base font-semibold text-white">{title}</h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-400">{copy}</p>
        <div className="mt-4">{children}</div>
      </section>
    );
  }

  return (
    <AppShell title="Settings">
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <p className="max-w-2xl text-sm leading-relaxed text-slate-400">
          Control how Monaarchx looks, sounds and remembers your trading setup.
          Profile and notification preferences are saved to your account; browser
          preferences stay on this device.
        </p>
        <Link
          href="/dashboard"
          className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-white/5"
        >
          Back to dashboard
        </Link>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {(
          [
            ["profile", "Profile"],
            ["preferences", "Preferences"],
            ["regional", "Regional"],
            ["appearance", "Appearance"],
            ["notifications", "Notifications"],
            ["security", "Security"],
            ["data", "Data"],
            ["subscription", "Subscription"],
          ] as Array<[Tab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`min-h-9 rounded-lg border px-3 text-xs font-medium transition-colors ${
              tab === id
                ? "border-blue-400/40 bg-blue-500/15 text-white"
                : "border-slate-800 bg-slate-900/40 text-slate-400 hover:bg-white/5 hover:text-white"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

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
        <div className="mt-6 grid gap-6 lg:grid-cols-[210px_minmax(0,1fr)]">
          <nav className="h-fit space-y-1 lg:sticky lg:top-6">
            {(
              [
                ["profile", "Profile", "Name and trading identity"],
                ["preferences", "Preferences", "Defaults and density"],
                ["regional", "Regional", "Currency, time and numbers"],
                ["appearance", "Appearance", "Theme and layout"],
                ["notifications", "Notifications", "Alerts and digests"],
                ["security", "Security", "Password, 2FA and sessions"],
                ["data", "Data", "Export and account data"],
                ["subscription", "Subscription", "Plan and billing"],
              ] as Array<[Tab | "profile", string, string]>
            ).map(([id, label, detail]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id as Tab)}
                aria-current={tab === id ? "page" : undefined}
                className={`w-full rounded-lg border px-3 py-2 text-left transition-colors ${
                  tab === id
                    ? "border-blue-400/30 bg-blue-500/15 text-white"
                    : "border-transparent text-slate-400 hover:bg-white/5 hover:text-white"
                }`}
              >
                <span className="block text-sm font-medium">{label}</span>
                <span className="mt-0.5 block text-[11px] leading-snug text-slate-500">
                  {detail}
                </span>
              </button>
            ))}
          </nav>

          <div className="min-w-0">
            {tab === "profile" && (
              <form onSubmit={handleSubmit} className="space-y-5">
                {section(
                  "Profile",
                  "This is what your account is called across the app.",
                  <>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block text-sm text-slate-300">
                        Name
                        <input
                          value={profile.name}
                          onChange={set("name")}
                          className={field}
                          required
                        />
                      </label>
                      <label className="block text-sm text-slate-300">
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
                      <label className="block text-sm text-slate-300">
                        Trading style
                        <input
                          value={profile.tradingStyle}
                          onChange={set("tradingStyle")}
                          placeholder="e.g. SMC, ICT, Price Action"
                          className={field}
                        />
                      </label>
                    </div>
                    <label className="mt-3 block text-sm text-slate-300">
                      Bio
                      <textarea
                        value={profile.bio}
                        onChange={set("bio")}
                        rows={3}
                        placeholder="A short note about your trading"
                        className={field}
                      />
                    </label>
                  </>,
                )}
                {error && (
                  <p role="alert" className="text-sm text-red-400">
                    {error}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    disabled={saving}
                    className="min-h-11 rounded-lg bg-blue-400 px-5 py-2 text-sm font-medium text-black hover:bg-blue-300 disabled:opacity-60"
                  >
                    {saving ? "Saving..." : "Save profile"}
                  </button>
                  {saved && (
                    <span className="text-sm text-emerald-400">Saved ✓</span>
                  )}
                </div>
              </form>
            )}

            {tab === "preferences" && (
              <form onSubmit={handlePreferencesSubmit} className="space-y-5">
                {section(
                  "Defaults",
                  "Used as starting points when you create accounts, trades or views.",
                  <>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block text-sm text-slate-300">
                        Default market
                        <select
                          value={prefs.defaultMarket}
                          onChange={(event) =>
                            updatePref(
                              "defaultMarket",
                              event.target.value as Preferences["defaultMarket"],
                            )
                          }
                          className={field}
                        >
                          <option>Forex</option>
                                                      <option>Synthetic Indices</option>
                                                      <option>Cryptocurrency</option>
                                                      <option>Stocks</option>
                                                      <option>Meme coins</option>
                        </select>
                      </label>
                      <label className="block text-sm text-slate-300">
                        Default date range
                        <select
                          value={prefs.defaultRange}
                          onChange={(event) =>
                            updatePref(
                              "defaultRange",
                              event.target.value as Preferences["defaultRange"],
                            )
                          }
                          className={field}
                        >
                          <option>30D</option>
                          <option>90D</option>
                          <option>All</option>
                        </select>
                      </label>
                      <label className="block text-sm text-slate-300">
                        Default chart style
                        <select
                          value={prefs.chartStyle}
                          onChange={(event) =>
                            updatePref(
                              "chartStyle",
                              event.target.value as Preferences["chartStyle"],
                            )
                          }
                          className={field}
                        >
                          <option value="combined">Combined</option>
                          <option value="bars">Bars</option>
                          <option value="curve">Curve</option>
                        </select>
                      </label>
                      <label className="block text-sm text-slate-300">
                        Density
                        <select
                          value={prefs.density}
                          onChange={(event) =>
                            updatePref(
                              "density",
                              event.target.value as Preferences["density"],
                            )
                          }
                          className={field}
                        >
                          <option value="comfortable">Comfortable</option>
                          <option value="compact">Compact</option>
                        </select>
                      </label>
                    </div>
                    <p className="mt-3 text-xs leading-relaxed text-slate-500">
                      These preferences are stored in this browser. They will be
                      applied to new views and defaults as the app grows.
                    </p>
                  </>,
                )}
                {dataError && (
                  <p role="alert" className="text-sm text-red-400">
                    {dataError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={savingPrefs || !prefsLoaded}
                  className="min-h-11 rounded-lg bg-blue-400 px-5 py-2 text-sm font-medium text-black hover:bg-blue-300 disabled:opacity-60"
                >
                  {savingPrefs ? "Saving..." : "Save preferences"}
                </button>
                {prefsSaved && (
                  <span className="text-sm text-emerald-400">Saved ✓</span>
                )}
              </form>
            )}

            {tab === "regional" && (
              <form onSubmit={handlePreferencesSubmit} className="space-y-5">
                {section(
                  "Regional settings",
                  "Currency, time zone and number formatting used for display.",
                  <>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block text-sm text-slate-300">
                        Currency
                        <select
                          value={profile.currency}
                          onChange={(event) =>
                            setProfile((previous) =>
                              previous
                                ? { ...previous, currency: event.target.value }
                                : previous,
                            )
                          }
                          className={field}
                        >
                          {currencies.map((code) => (
                            <option key={code} value={code}>
                              {code}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block text-sm text-slate-300">
                        Time zone
                        <select
                          value={profile.timezone}
                          onChange={(event) =>
                            setProfile((previous) =>
                              previous
                                ? { ...previous, timezone: event.target.value }
                                : previous,
                            )
                          }
                          className={field}
                        >
                          {timezones.map((zone) => (
                            <option key={zone} value={zone}>
                              {zone}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block text-sm text-slate-300">
                        Date format
                        <select
                          value={prefs.dateFormat}
                          onChange={(event) =>
                            updatePref(
                              "dateFormat",
                              event.target.value as Preferences["dateFormat"],
                            )
                          }
                          className={field}
                        >
                          <option>MM/DD/YYYY</option>
                          <option>DD/MM/YYYY</option>
                          <option>YYYY-MM-DD</option>
                        </select>
                      </label>
                      <label className="block text-sm text-slate-300">
                        Time format
                        <select
                          value={prefs.timeFormat}
                          onChange={(event) =>
                            updatePref(
                              "timeFormat",
                              event.target.value as Preferences["timeFormat"],
                            )
                          }
                          className={field}
                        >
                          <option>24-hour</option>
                          <option>12-hour</option>
                        </select>
                      </label>
                      <label className="block text-sm text-slate-300 sm:col-span-2">
                        Number format
                        <select
                          value={prefs.numberFormat}
                          onChange={(event) =>
                            updatePref(
                              "numberFormat",
                              event.target.value as Preferences["numberFormat"],
                            )
                          }
                          className={field}
                        >
                          <option value="en-US">en-US (1,234.56)</option>
                          <option value="en-NG">en-NG (1,234.56)</option>
                          <option value="de-DE">de-DE (1.234,56)</option>
                        </select>
                      </label>
                    </div>
                    <p className="mt-3 text-xs leading-relaxed text-slate-500">
                      Currency and time zone are saved with your profile. Date,
                      time and number formats are stored in this browser.
                    </p>
                  </>,
                )}
                {dataError && (
                  <p role="alert" className="text-sm text-red-400">
                    {dataError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={savingPrefs || !prefsLoaded}
                  className="min-h-11 rounded-lg bg-blue-400 px-5 py-2 text-sm font-medium text-black hover:bg-blue-300 disabled:opacity-60"
                >
                  {savingPrefs ? "Saving..." : "Save preferences"}
                </button>
                {prefsSaved && (
                  <span className="text-sm text-emerald-400">Saved ✓</span>
                )}
              </form>
            )}

            {tab === "appearance" && (
              <form onSubmit={handlePreferencesSubmit} className="space-y-5">
                {section(
                  "Appearance",
                  "Monaarchx is dark-first. These controls adjust the density and sidebar.",
                  <>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block text-sm text-slate-300">
                        Theme
                        <select
                          value={prefs.theme}
                          onChange={(event) =>
                            updatePref(
                              "theme",
                              event.target.value as Preferences["theme"],
                            )
                          }
                          className={field}
                        >
                          <option value="dark">Dark</option>
                          <option value="system">System</option>
                        </select>
                      </label>
                      <label className="block text-sm text-slate-300">
                        Density
                        <select
                          value={prefs.density}
                          onChange={(event) =>
                            updatePref(
                              "density",
                              event.target.value as Preferences["density"],
                            )
                          }
                          className={field}
                        >
                          <option value="comfortable">Comfortable</option>
                          <option value="compact">Compact</option>
                        </select>
                      </label>
                    </div>
                    <div className="mt-4 space-y-3">
                      <label className="flex items-center justify-between gap-3 text-sm text-slate-300">
                        Collapsed sidebar
                        <input
                          type="checkbox"
                          checked={prefs.sidebarCollapsed}
                          onChange={(event) =>
                            updatePref("sidebarCollapsed", event.target.checked)
                          }
                          className="h-4 w-4 accent-blue-400"
                        />
                      </label>
                    </div>
                    <p className="mt-3 text-xs leading-relaxed text-slate-500">
                      The app is currently dark-first. System follows the device
                      when the device is dark; compact and collapsed-sidebar
                      preferences are saved for this browser.
                    </p>
                  </>,
                )}
                {dataError && (
                  <p role="alert" className="text-sm text-red-400">
                    {dataError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={savingPrefs || !prefsLoaded}
                  className="min-h-11 rounded-lg bg-blue-400 px-5 py-2 text-sm font-medium text-black hover:bg-blue-300 disabled:opacity-60"
                >
                  {savingPrefs ? "Saving..." : "Save appearance"}
                </button>
                {prefsSaved && (
                  <span className="text-sm text-emerald-400">Saved ✓</span>
                )}
              </form>
            )}

            {tab === "notifications" && (
              <form onSubmit={handlePreferencesSubmit} className="space-y-5">
                {section(
                  "Notifications",
                  "Choose the alerts and digests you want. Email and in-app delivery are controlled separately.",
                  <>
                    <div className="space-y-3 text-sm text-slate-300">
                      <label className="flex items-center justify-between gap-3">
                        Trade alerts
                        <input
                          type="checkbox"
                          checked={prefs.notifyTradeAlerts}
                          onChange={(event) =>
                            updatePref("notifyTradeAlerts", event.target.checked)
                          }
                          className="h-4 w-4 accent-blue-400"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-3">
                        AI insights
                        <input
                          type="checkbox"
                          checked={prefs.notifyInsights}
                          onChange={(event) =>
                            updatePref("notifyInsights", event.target.checked)
                          }
                          className="h-4 w-4 accent-blue-400"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-3">
                        Trading plan reminders
                        <input
                          type="checkbox"
                          checked={prefs.notifyPlan}
                          onChange={(event) =>
                            updatePref("notifyPlan", event.target.checked)
                          }
                          className="h-4 w-4 accent-blue-400"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-3">
                        Weekly performance digest
                        <input
                          type="checkbox"
                          checked={prefs.notifyWeekly}
                          onChange={(event) =>
                            updatePref("notifyWeekly", event.target.checked)
                          }
                          className="h-4 w-4 accent-blue-400"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-3">
                        Payout updates
                        <input
                          type="checkbox"
                          checked={prefs.notifyPayouts}
                          onChange={(event) =>
                            updatePref("notifyPayouts", event.target.checked)
                          }
                          className="h-4 w-4 accent-blue-400"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-3">
                        Account alerts
                        <input
                          type="checkbox"
                          checked={prefs.notifyAccounts}
                          onChange={(event) =>
                            updatePref("notifyAccounts", event.target.checked)
                          }
                          className="h-4 w-4 accent-blue-400"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-3">
                        Economic calendar alerts
                        <input
                          type="checkbox"
                          checked={prefs.notifyEconomic}
                          onChange={(event) =>
                            updatePref("notifyEconomic", event.target.checked)
                          }
                          className="h-4 w-4 accent-blue-400"
                        />
                      </label>
                    </div>
                    <div className="mt-4 grid gap-3 border-t border-slate-800 pt-4 sm:grid-cols-2">
                      <label className="flex items-center justify-between gap-3">
                        Email notifications
                        <input
                          type="checkbox"
                          checked={prefs.emailNotifications}
                          onChange={(event) =>
                            updatePref("emailNotifications", event.target.checked)
                          }
                          className="h-4 w-4 accent-blue-400"
                        />
                      </label>
                      <label className="flex items-center justify-between gap-3">
                        In-app notifications
                        <input
                          type="checkbox"
                          checked={prefs.inAppNotifications}
                          onChange={(event) =>
                            updatePref("inAppNotifications", event.target.checked)
                          }
                          className="h-4 w-4 accent-blue-400"
                        />
                      </label>
                    </div>
                    <p className="mt-3 text-xs leading-relaxed text-slate-500">
                      Trade alerts and AI insights are saved to your profile. The
                      remaining preferences are stored in this browser until the
                      notification service is connected.
                    </p>
                  </>,
                )}
                {dataError && (
                  <p role="alert" className="text-sm text-red-400">
                    {dataError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={savingPrefs || !prefsLoaded}
                  className="min-h-11 rounded-lg bg-blue-400 px-5 py-2 text-sm font-medium text-black hover:bg-blue-300 disabled:opacity-60"
                >
                  {savingPrefs ? "Saving..." : "Save notifications"}
                </button>
                {prefsSaved && (
                  <span className="text-sm text-emerald-400">Saved ✓</span>
                )}
              </form>
            )}

            {tab === "security" && (
              <div className="space-y-5">
                {section(
                  "Password and sign-in",
                  "Use a unique password and enable two-factor authentication when it is available.",
                  <>
                    <div className="flex flex-wrap gap-3">
                      <Link
                        href="/forgot-password"
                        className="min-h-11 rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-white/5"
                      >
                        Change password
                      </Link>
                      <button
                        type="button"
                        onClick={signOutAll}
                        className="min-h-11 rounded-lg border border-red-400/30 px-4 py-2 text-sm font-medium text-red-300 hover:bg-red-500/10"
                      >
                        Sign out of all devices
                      </button>
                    </div>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                        <p className="text-xs uppercase tracking-wider text-slate-500">
                          Two-factor authentication
                        </p>
                        <p className="mt-2 text-sm font-medium text-white">
                          {prefs.notifyAccounts ? "Available" : "Not enabled"}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                          This build does not yet enforce 2FA. Enable it before
                          relying on it for sensitive account access.
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                        <p className="text-xs uppercase tracking-wider text-slate-500">
                          Active sessions
                        </p>
                        <p className="mt-2 text-sm font-medium text-white">
                          This browser
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                          Session management is not available yet. Sign out of all
                          devices will revoke the current session chain.
                        </p>
                      </div>
                    </div>
                  </>,
                )}
              </div>
            )}

            {tab === "data" && (
              <div className="space-y-5">
                {section(
                  "Export your data",
                  "Download your trades, accounts, payouts or a full JSON snapshot. Files are generated in your browser.",
                  <>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={exportTrades}
                        disabled={exporting !== null}
                        className="min-h-11 rounded-lg border border-slate-700 px-4 py-3 text-left text-sm font-medium text-slate-200 hover:bg-white/5 disabled:opacity-50"
                      >
                        Export trades (CSV)
                        <span className="mt-1 block text-xs font-normal text-slate-400">
                          {exporting === "trades" ? "Preparing..." : "All journal trades"}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={exportAccounts}
                        disabled={exporting !== null}
                        className="min-h-11 rounded-lg border border-slate-700 px-4 py-3 text-left text-sm font-medium text-slate-200 hover:bg-white/5 disabled:opacity-50"
                      >
                        Export accounts (CSV)
                        <span className="mt-1 block text-xs font-normal text-slate-400">
                          {exporting === "accounts" ? "Preparing..." : "Account balances and details"}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={exportPayouts}
                        disabled={exporting !== null}
                        className="min-h-11 rounded-lg border border-slate-700 px-4 py-3 text-left text-sm font-medium text-slate-200 hover:bg-white/5 disabled:opacity-50"
                      >
                        Export payouts (CSV)
                        <span className="mt-1 block text-xs font-normal text-slate-400">
                          {exporting === "payouts" ? "Preparing..." : "Withdrawals and prop payouts"}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={exportFullData}
                        disabled={exporting !== null}
                        className="min-h-11 rounded-lg border border-blue-400/40 bg-blue-500/10 px-4 py-3 text-left text-sm font-medium text-blue-100 hover:bg-blue-500/20 disabled:opacity-50"
                      >
                        Export full data (JSON)
                        <span className="mt-1 block text-xs font-normal text-slate-300">
                          {exporting === "full" ? "Preparing..." : "Trades, accounts and payouts"}
                        </span>
                      </button>
                    </div>
                    {dataError && (
                      <p role="alert" className="text-sm text-red-400">
                        {dataError}
                      </p>
                    )}
                  </>,
                )}
                {section(
                  "Account data",
                  "Deleting an account is irreversible. Export a copy first if you need a record.",
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      disabled
                      className="min-h-11 rounded-lg border border-red-400/20 px-4 py-2 text-sm text-red-300/60"
                    >
                      Delete account
                    </button>
                    <p className="text-xs leading-relaxed text-slate-500">
                      Account deletion is not wired up yet. Export your data before
                      contacting support if you need a copy.
                    </p>
                  </div>,
                )}
              </div>
            )}

            {tab === "subscription" && (
              <div className="space-y-5">
                {section(
                  "Current plan",
                  "Monaarchx does not have a billing account connected in this build.",
                  <div className="rounded-xl border border-slate-800 bg-slate-950 p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-xs uppercase tracking-wider text-slate-500">
                          Plan
                        </p>
                        <p className="mt-1 text-xl font-semibold text-white">
                          Monaarchx Trader
                        </p>
                        <p className="mt-1 text-sm text-slate-400">
                          Core trading, journal and analytics features.
                        </p>
                      </div>
                      <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-xs font-medium text-emerald-300">
                        Active
                      </span>
                    </div>
                    <div className="mt-4 grid gap-3 sm:grid-cols-3">
                      <div>
                        <p className="text-xs uppercase tracking-wider text-slate-500">
                          Billing
                        </p>
                        <p className="mt-1 text-sm text-slate-300">Not connected</p>
                      </div>
                      <div>
                        <p className="text-xs uppercase tracking-wider text-slate-500">
                          Renewal
                        </p>
                        <p className="mt-1 text-sm text-slate-300">—</p>
                      </div>
                      <div>
                        <p className="text-xs uppercase tracking-wider text-slate-500">
                          Payment history
                        </p>
                        <p className="mt-1 text-sm text-slate-300">No payments yet</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled
                      className="mt-4 min-h-11 rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300"
                    >
                      Manage subscription
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}
