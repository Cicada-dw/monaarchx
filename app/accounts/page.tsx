"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import AppShell from "../AppShell";
import type { Account } from "../store";
import { fetchAccounts } from "../lib/supabaseData";

function money(amount: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
  }).format(amount);
}

const marketOrder = new Map([
      ["Forex", 0],
      ["Synthetic Indices", 1],
      ["Cryptocurrency", 2],
      ["Stocks", 3],
      ["Meme coins", 4],
    ]);

export default function AccountsPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const rows = await fetchAccounts();
        if (active) setAccounts(rows);
      } catch (error) {
        console.error("Failed to load accounts", error);
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, []);

  const groups = useMemo(() => {
    const map = new Map<string, Account[]>();
    for (const account of accounts) {
      const key = account.market ?? "Unspecified";
      map.set(key, [...(map.get(key) ?? []), account]);
    }

    return [...map.entries()].sort(
      (a, b) =>
        (marketOrder.get(a[0]) ?? 99) - (marketOrder.get(b[0]) ?? 99) ||
        a[0].localeCompare(b[0]),
    );
  }, [accounts]);

  if (loading) {
    return (
      <AppShell title="Accounts">
        <p className="mt-4 text-slate-400">Loading accounts...</p>
      </AppShell>
    );
  }

  const totalProfit = accounts
    .reduce(
      (sum, account) => sum + (account.balance - account.initial),
      0,
    );

  return (
    <AppShell title="Accounts">
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <p className="text-slate-400">
          Your accounts, grouped by market. Forex first, then synthetic indices, crypto,
          stocks and meme coins. Open one to manage its trades and performance.
        </p>
        <div className="text-right">
          <p className="text-2xl font-semibold tabular-nums">
            {money(totalProfit)}
          </p>
          <p className="text-xs text-slate-500">Total profit across accounts</p>
        </div>
      </div>

      {groups.length === 0 && (
        <div className="mt-6 rounded-xl border border-dashed border-slate-700 p-10 text-center text-sm text-slate-500">
          No accounts in Forex, synthetic indices, crypto, stocks or meme coins yet.
          Add one from the dashboard.
        </div>
      )}

      <div className="mt-8 space-y-8">
        {groups.map(([groupMarket, rows]) => (
          <section key={groupMarket}>
            <h2 className="text-base font-semibold">{groupMarket}</h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {rows.map((account, index) => {
                const profit = account.balance - account.initial;
                const closed = account.status === "Closed";

                return (
                  <Link
                    key={account.id}
                    href={`/dashboard/${account.id}`}
                    className="hover-lift group rounded-2xl border border-slate-800 bg-slate-900/60 p-5 animate-fade-up"
                    style={{ animationDelay: `${index * 45}ms` }}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-lg font-semibold">
                          {account.name}
                        </p>
                        <p className="mt-1 truncate text-xs text-slate-500">
                          {account.broker} · {account.type}
                        </p>
                      </div>
                      <span
                        className={`flex shrink-0 items-center gap-1.5 text-xs ${
                          closed ? "text-slate-400" : "text-blue-400"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            closed ? "bg-slate-500" : "bg-blue-400"
                          }`}
                        />
                        {closed ? "Closed" : "Active"}
                      </span>
                    </div>

                    <div className="mt-4 flex items-end justify-between gap-3">
                      <div>
                        <p className="text-xs text-slate-500">Balance</p>
                        <p className="mt-0.5 text-2xl font-semibold tabular-nums">
                          {money(account.balance, account.currency)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-slate-500">Profit</p>
                        <p
                          className={`mt-0.5 text-sm font-medium tabular-nums ${
                            profit >= 0
                              ? "text-emerald-400"
                              : "text-red-400"
                          }`}
                        >
                          {profit >= 0 ? "+" : ""}
                          {money(profit, account.currency)}
                        </p>
                      </div>
                    </div>

                    <p className="mt-4 text-xs text-slate-500">
                      Open account →
                    </p>
                  </Link>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </AppShell>
  );
}
