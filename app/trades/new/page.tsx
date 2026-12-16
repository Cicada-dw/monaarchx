"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AppShell from "../../AppShell";
import TradeForm from "../TradeForm";
import {
  createTrade,
  fetchAccounts,
  uploadScreenshotIfNeeded,
} from "../../lib/supabaseData";
import { getMarket, type Account, type Market, type Trade } from "../../store";

export default function NewTradePage() {
  const router = useRouter();
  const [market, setMarket] = useState<Market | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const nextMarket = getMarket();
        setMarket(nextMarket);

        if (!nextMarket) return;

        const nextAccounts = await fetchAccounts();
        if (active) {
          setAccounts(
            nextAccounts.filter(
              (account) => (account.market ?? nextMarket) === nextMarket,
            ),
          );
        }
      } catch (error) {
        if (active) {
          window.alert(
            `Could not load accounts: ${
              error instanceof Error ? error.message : "unknown error"
            }`,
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

  async function handleSave(trade: Trade) {
    if (!market) return;

    try {
      let beforePaths: string[] = [];
      if (trade.screenshots?.before?.length) {
        for (let i = 0; i < trade.screenshots.before.length; i++) {
          const path = await uploadScreenshotIfNeeded(
            trade.screenshots.before[i],
            `trades/${trade.id}/before/${i + 1}`,
          );
          if (path) beforePaths.push(path);
        }
      }

      const toSave: Trade = {
        ...trade,
        screenshots: {
          ...(trade.screenshots || {}),
          ...(beforePaths.length ? { before: beforePaths } : {}),
        },
      };

      await createTrade(toSave);
      router.push("/trades");
    } catch (error) {
      window.alert(
        `Could not save trade: ${
          error instanceof Error ? error.message : "unknown error"
        }`,
      );
    }
  }

  return (
    <AppShell title="Record Trade">
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-400">
          {market ? `Recording a ${market} trade.` : "Choose a market first."}
        </p>
        <Link
          href="/trades"
          className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium hover:bg-slate-800"
        >
          ← Back to trades
        </Link>
      </div>

      {loading ? (
        <p className="mt-6 text-sm text-slate-400">Loading accounts...</p>
      ) : !market ? (
        <div className="mt-6 rounded-xl border border-slate-800 bg-slate-900 p-6">
          <p className="text-sm text-slate-300">
            You need to choose a market before recording a trade.
          </p>
          <Link
            href="/select-market"
            className="mt-3 inline-block rounded-lg bg-blue-400 px-4 py-2 text-sm font-medium text-black"
          >
            Select market
          </Link>
        </div>
      ) : (
        <TradeForm
          accounts={accounts}
          market={market}
          onSave={(trade) => {
            void handleSave(trade);
          }}
          onClose={() => router.push("/trades")}
        />
      )}
    </AppShell>
  );
}