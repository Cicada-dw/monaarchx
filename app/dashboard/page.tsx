"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AppShell from "../AppShell";
import {
  accountsForMarket,
  getJournal,
  getMarket,
  tradesForMarket,
  type Account,
  type JournalEntry,
  type Market,
  type Trade,
} from "../store";
import AccountsOverview from "./AccountsOverview";
import AddAccountForm, { type NewAccount } from "../accounts/AddAccountForm";
import {
  createAccount,
  fetchAccounts,
  fetchTrades,
  removeAccount,
} from "../lib/supabaseData";

export default function DashboardPage() {
  const router = useRouter();
  const [market, setMarket] = useState<Market | null | undefined>(undefined);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [journal, setJournal] = useState<JournalEntry[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const currentMarket = getMarket();
        setMarket(currentMarket);
        setJournal(getJournal());
        const [accs, trds] = await Promise.all([
          fetchAccounts(),
          fetchTrades(),
        ]);
        setAccounts(accs);
        setTrades(trds);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not load data");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) {
    return (
      <AppShell title="Dashboard">
        <p className="mt-4 text-slate-400">Loading your accounts...</p>
      </AppShell>
    );
  }

  if (error) {
    return (
      <AppShell title="Dashboard">
        <p className="mt-4 text-red-400">{error}</p>
        <button
          onClick={() => window.location.reload()}
          className="mt-4 rounded-lg bg-blue-400 px-4 py-2 text-sm text-black"
        >
          Retry
        </button>
      </AppShell>
    );
  }

  if (!market) {
    return (
      <AppShell title="Dashboard">
        <Link
          href="/select-market"
          className="mt-4 inline-block text-blue-400 underline"
        >
          Choose a market to set up your accounts
        </Link>
      </AppShell>
    );
  }

  const marketTrades = tradesForMarket(trades, market);
  const tradeCounts: Record<string, number> = {};
  marketTrades.forEach((t) => {
    tradeCounts[t.accountId] = (tradeCounts[t.accountId] ?? 0) + 1;
  });

  const handleOpen = (id: string) => router.push(`/dashboard/${id}`);

  const addAccount = (data: NewAccount) => {
    createAccount(data, market)
      .then((newAcc) => setAccounts((prev) => [newAcc, ...prev]))
      .catch((e) => window.alert(`Could not save account: ${e.message}`));
  };

  const deleteAccount = async (id: string) => {
    const acc = accounts.find((a) => a.id === id);
    if (!acc) return;
    const linked = trades.filter((t) => t.accountId === id);
    const msg = linked.length
      ? `Delete "${acc.name}" and its ${linked.length} trade(s)? This cannot be undone.`
      : `Delete "${acc.name}"? This cannot be undone.`;
    if (!window.confirm(msg)) return;

    try {
      await removeAccount(id);
      setAccounts((prev) => prev.filter((a) => a.id !== id));
      setTrades((prev) => prev.filter((t) => t.accountId !== id));
    } catch (e) {
      window.alert(`Could not delete: ${(e as Error).message}`);
    }
  };

  return (
    <AppShell title="Dashboard">
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-slate-400">Your {market} accounts.</p>
          <p className="mt-1 text-xs text-slate-500">
            Click an account to open its dashboard.
          </p>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="rounded-lg bg-blue-400 px-4 py-2 text-sm font-medium text-black hover:bg-blue-300"
        >
          {showForm ? "Cancel" : "+ Add Account"}
        </button>
      </div>

      <AccountsOverview
        accounts={accountsForMarket(accounts, market)}
        tradeCounts={tradeCounts}
        onOpen={handleOpen}
        onDelete={deleteAccount}
      />

      {showForm && (
        <AddAccountForm
          onClose={() => setShowForm(false)}
          onSave={(data) => {
            addAccount(data);
            setShowForm(false);
          }}
        />
      )}
    </AppShell>
  );
}
