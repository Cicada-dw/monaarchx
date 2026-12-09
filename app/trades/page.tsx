"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AppShell from "../AppShell";
import {
  accountsForMarket,
  getMarket,
  tradesForMarket,
  type Account,
  type Market,
  type Trade,
} from "../store";
import TradeForm from "./TradeForm";
import CloseTradeForm from "./CloseTradeForm";
import TradeDetailsModal from "./TradeDetailsModal";
import {
  closeTradeInDb,
  createTrade,
  fetchAccounts,
  fetchTrades,
  removeTrade,
  updateAccountBalance,
  uploadScreenshotIfNeeded,
} from "../lib/supabaseData";

type Filter = "All" | "Open" | "Closed" | "Winning" | "Losing";
const filters: Filter[] = ["All", "Open", "Closed", "Winning", "Losing"];

function money(amount: number, currency = "USD") {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(
    amount,
  );
}

function pnlText(trade: Trade, currency: string) {
  if (trade.pnl === null) return trade.status === "Open" ? "Open" : "—";
  return `${trade.pnl >= 0 ? "+" : ""}${money(trade.pnl, currency)}`;
}

function pnlColor(trade: Trade) {
  if (trade.pnl === null) return "text-slate-400";
  return trade.pnl >= 0 ? "text-emerald-400" : "text-red-400";
}

function DirectionBadge({ direction }: { direction: Trade["direction"] }) {
  return (
    <span
      className={`rounded px-2 py-1 text-xs font-medium ${direction === "BUY" ? "bg-emerald-400/10 text-emerald-400" : "bg-red-400/10 text-red-400"}`}
    >
      {direction}
    </span>
  );
}

function StatusBadge({ status }: { status: Trade["status"] }) {
  return (
    <span
      className={`rounded-full px-2 py-1 text-xs ${status === "Open" ? "bg-blue-400/10 text-blue-400" : "bg-slate-800 text-slate-300"}`}
    >
      {status}
    </span>
  );
}

function TradeActions({
  trade,
  onDetails,
  onClose,
  onDelete,
}: {
  trade: Trade;
  onDetails: (trade: Trade) => void;
  onClose: (trade: Trade) => void;
  onDelete: (trade: Trade) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        onClick={() => onDetails(trade)}
        className="min-h-11 flex-1 rounded-lg border border-slate-700 px-3 text-sm hover:bg-slate-800 lg:flex-none"
      >
        Details
      </button>
      {trade.status === "Open" && (
        <button
          type="button"
          onClick={() => onClose(trade)}
          className="min-h-11 flex-1 rounded-lg border border-blue-400/30 px-3 text-sm text-blue-400 hover:bg-blue-400/10 lg:flex-none"
        >
          Close
        </button>
      )}
      <button
        type="button"
        onClick={() => onDelete(trade)}
        className="min-h-11 flex-1 rounded-lg border border-red-400/30 px-3 text-sm text-red-400 hover:bg-red-400/10 lg:flex-none"
      >
        Delete
      </button>
    </div>
  );
}

export default function TradesPage() {
  const [trades, setTrades] = useState<Trade[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [market, setMarket] = useState<Market | null | undefined>(undefined);
  const [filter, setFilter] = useState<Filter>("All");
  const [accountFilter, setAccountFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [closingTrade, setClosingTrade] = useState<Trade | null>(null);
  const [selectedTrade, setSelectedTrade] = useState<Trade | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        setMarket(getMarket());
        const [accs, trds] = await Promise.all([
          fetchAccounts(),
          fetchTrades(),
        ]);
        setAccounts(accs);
        setTrades(trds);
      } catch (e) {
        window.alert(`Could not load trades: ${(e as Error).message}`);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  async function handleSaveTrade(newTrade: Trade) {
    setSaving(true);
    try {
      let beforePath: string | undefined;
      if (newTrade.screenshots?.before) {
        beforePath = await uploadScreenshotIfNeeded(
          newTrade.screenshots.before,
          `trades/${newTrade.id}/before`,
        );
      }
      const toSave: Trade = {
        ...newTrade,
        screenshots: beforePath ? { before: beforePath } : newTrade.screenshots,
      };
      const created = await createTrade(toSave);
      setTrades((prev) => [created, ...prev]);
      setShowForm(false);
      setFilter("All");
      setAccountFilter(created.accountId);
    } catch (e) {
      window.alert(`Could not save trade: ${(e as Error).message}`);
    } finally {
      setSaving(false);
    }
  }

  async function handleCloseSave(
    exitPrice: number,
    pnl: number,
    afterScreenshot?: string,
  ) {
    if (!closingTrade) return;
    setSaving(true);
    try {
      let afterPath: string | undefined;
      if (afterScreenshot) {
        afterPath = await uploadScreenshotIfNeeded(
          afterScreenshot,
          `trades/${closingTrade.id}/after`,
        );
      }
      const exitDate = new Date().toISOString().slice(0, 10);
      const mergedScreenshots = {
        ...(closingTrade.screenshots || {}),
        ...(afterPath ? { after: afterPath } : {}),
      };
      await closeTradeInDb(
        closingTrade.id,
        exitPrice,
        pnl,
        exitDate,
        Object.keys(mergedScreenshots).length ? mergedScreenshots : undefined,
      );

      const account = accounts.find((a) => a.id === closingTrade.accountId);
      if (account) {
        const newBalance = account.balance + pnl;
        const returnPct =
          account.initial > 0
            ? ((newBalance - account.initial) / account.initial) * 100
            : 0;
        const newProp = account.propFirm
          ? { ...account.propFirm, current: Number(returnPct.toFixed(2)) }
          : null;
        await updateAccountBalance(account.id, newBalance, newBalance, newProp);
        setAccounts((prev) =>
          prev.map((a) =>
            a.id === account.id
              ? {
                  ...a,
                  balance: newBalance,
                  equity: newBalance,
                  propFirm: newProp,
                }
              : a,
          ),
        );
      }

      setTrades((prev) =>
        prev.map((t) =>
          t.id === closingTrade.id
            ? {
                ...t,
                exitPrice,
                pnl,
                status: "Closed" as const,
                exitDate,
                screenshots: mergedScreenshots,
              }
            : t,
        ),
      );
      setClosingTrade(null);
    } catch (e) {
      window.alert(`Could not close trade: ${(e as Error).message}`);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteTrade(tradeToDelete: Trade) {
    const confirmed = window.confirm(
      `Delete ${tradeToDelete.instrument} ${tradeToDelete.direction} from ${tradeToDelete.date}? This cannot be undone.`,
    );
    if (!confirmed) return;

    try {
      await removeTrade(tradeToDelete.id);

      if (tradeToDelete.status === "Closed" && tradeToDelete.pnl !== null) {
        const account = accounts.find((a) => a.id === tradeToDelete.accountId);
        if (account) {
          const newBalance = account.balance - tradeToDelete.pnl;
          const returnPct =
            account.initial > 0
              ? ((newBalance - account.initial) / account.initial) * 100
              : 0;
          const newProp = account.propFirm
            ? { ...account.propFirm, current: Number(returnPct.toFixed(2)) }
            : null;
          await updateAccountBalance(
            account.id,
            newBalance,
            newBalance,
            newProp,
          );
          setAccounts((prev) =>
            prev.map((a) =>
              a.id === account.id
                ? {
                    ...a,
                    balance: newBalance,
                    equity: newBalance,
                    propFirm: newProp,
                  }
                : a,
            ),
          );
        }
      }

      setTrades((prev) => prev.filter((t) => t.id !== tradeToDelete.id));
    } catch (e) {
      window.alert(`Could not delete: ${(e as Error).message}`);
    }
  }

  const visibleTrades = tradesForMarket(trades, market ?? null).filter(
    (trade) => {
      if (accountFilter !== "all" && trade.accountId !== accountFilter) {
        return false;
      }
      if (filter === "Open") return trade.status === "Open";
      if (filter === "Closed") return trade.status === "Closed";
      if (filter === "Winning")
        return trade.status === "Closed" && (trade.pnl ?? 0) > 0;
      if (filter === "Losing")
        return trade.status === "Closed" && (trade.pnl ?? 0) < 0;
      return true;
    },
  );

  if (loading) {
    return (
      <AppShell title="Trades">
        <p className="mt-4 text-slate-400">Loading trades...</p>
      </AppShell>
    );
  }

  if (market === undefined) {
    return (
      <AppShell title="Trades">
        <p className="mt-4 text-slate-400">Loading your market...</p>
      </AppShell>
    );
  }

  if (!market) {
    return (
      <AppShell title="Trades">
        <Link
          href="/select-market"
          className="mt-4 inline-block text-blue-400 underline"
        >
          Choose a market to view your trades
        </Link>
      </AppShell>
    );
  }

  const marketAccounts = accountsForMarket(accounts, market);

  function currencyFor(trade: Trade) {
    return accounts.find((a) => a.id === trade.accountId)?.currency || "USD";
  }

  return (
    <AppShell title="Trades">
      <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate-400 sm:text-base">
          {market} trades across your accounts.
        </p>
        <button
          type="button"
          onClick={() => setShowForm((open) => !open)}
          disabled={saving}
          className="min-h-11 w-full shrink-0 rounded-lg bg-blue-400 px-4 py-2 text-sm font-medium text-black hover:bg-blue-300 disabled:opacity-50 sm:w-auto"
        >
          {showForm ? "Cancel" : "+ Record Trade"}
        </button>
      </div>

      {showForm && (
        <TradeForm
          market={market}
          accounts={marketAccounts}
          onSave={handleSaveTrade}
          onClose={() => setShowForm(false)}
        />
      )}

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1 rounded-xl border border-white/10 bg-white/5 p-1">
          {filters.map((tab) => (
            <button
              key={tab}
              type="button"
              aria-pressed={filter === tab}
              onClick={() => setFilter(tab)}
              className={`min-h-9 rounded-lg px-4 text-sm font-medium transition-colors ${filter === tab ? "bg-blue-400 text-black" : "text-slate-300 hover:bg-white/10 hover:text-white"}`}
            >
              {tab}
            </button>
          ))}
        </div>

        <label className="flex items-center gap-2 text-sm text-slate-400">
          Account
          <span className="relative inline-flex">
            <select
              value={accountFilter}
              onChange={(event) => setAccountFilter(event.target.value)}
              className="min-h-11 appearance-none rounded-lg border border-white/10 bg-slate-900 py-2.5 pr-9 pl-3 text-sm text-white transition-colors hover:border-white/20 focus:border-blue-400/50 focus:outline-none"
            >
              <option value="all">All accounts</option>
              {marketAccounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.number && account.number !== "•• 4821"
                    ? `${account.name} (#${account.number})`
                    : account.name}
                </option>
              ))}
            </select>
            <svg
              className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-white/40"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </span>
        </label>
      </div>

      {visibleTrades.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-slate-700 p-8 text-center">
          <p className="text-sm text-slate-400">
            No {market} trades match this filter.
          </p>
        </div>
      ) : (
        <>
          <div className="mt-6 space-y-4 lg:hidden">
            {visibleTrades.map((trade) => (
              <article
                key={trade.id}
                className="rounded-xl border border-slate-800 bg-slate-900 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="wrap-break-word text-lg font-semibold">
                      {trade.instrument}
                    </h2>
                    <p className="mt-1 text-xs text-slate-400">{trade.date}</p>
                  </div>
                  <div className="flex shrink-0 flex-wrap justify-end gap-2">
                    <DirectionBadge direction={trade.direction} />
                    <StatusBadge status={trade.status} />
                  </div>
                </div>

                <Link
                  href={`/dashboard/${encodeURIComponent(trade.accountId)}`}
                  className="mt-2 inline-flex min-h-11 max-w-full items-center wrap-break-word text-sm text-blue-400 hover:underline"
                >
                  {trade.accountName} →
                </Link>

                <dl className="mt-2 grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <dt className="text-xs text-slate-400">Entry price</dt>
                    <dd className="mt-1 break-all tabular-nums">
                      {trade.entryPrice}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-400">Exit price</dt>
                    <dd className="mt-1 break-all tabular-nums">
                      {trade.exitPrice ?? "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-400">Lot size</dt>
                    <dd className="mt-1">{trade.lotSize}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-400">Trading plan</dt>
                    <dd
                      className={`mt-1 ${trade.compliant ? "text-emerald-400" : "text-red-400"}`}
                    >
                      {trade.compliant ? "Followed" : "Broken"}
                    </dd>
                  </div>
                </dl>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-4">
                  <span className="text-sm text-slate-400">P&L</span>
                  <span
                    className={`break-all text-lg font-semibold ${pnlColor(trade)}`}
                  >
                    {pnlText(trade, currencyFor(trade))}
                  </span>
                </div>

                <div className="mt-4">
                  <TradeActions
                    trade={trade}
                    onDetails={setSelectedTrade}
                    onClose={setClosingTrade}
                    onDelete={handleDeleteTrade}
                  />
                </div>
              </article>
            ))}
          </div>

          <div className="mt-6 hidden overflow-x-auto rounded-xl border border-slate-800 bg-slate-900 lg:block">
            <table className="w-full min-w-262.5 text-left text-sm">
              <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
                <tr>
                  <th className="p-4">Date</th>
                  <th className="p-4">Instrument</th>
                  <th className="p-4">Account</th>
                  <th className="p-4">Direction</th>
                  <th className="p-4">Entry / Exit</th>
                  <th className="p-4">Lot</th>
                  <th className="p-4">Plan</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">P&L</th>
                  <th className="p-4">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {visibleTrades.map((trade) => (
                  <tr
                    key={trade.id}
                    onClick={() => setSelectedTrade(trade)}
                    className="cursor-pointer hover:bg-slate-800/40"
                  >
                    <td className="whitespace-nowrap p-4 text-slate-400">
                      {trade.date}
                    </td>
                    <td className="p-4 font-semibold">{trade.instrument}</td>
                    <td className="p-4">
                      <Link
                        href={`/dashboard/${encodeURIComponent(trade.accountId)}`}
                        onClick={(e) => e.stopPropagation()}
                        className="text-blue-400 hover:underline"
                      >
                        {trade.accountName}
                      </Link>
                    </td>
                    <td className="p-4">
                      <DirectionBadge direction={trade.direction} />
                    </td>
                    <td className="whitespace-nowrap p-4 text-slate-300">
                      {trade.entryPrice} → {trade.exitPrice ?? "—"}
                    </td>
                    <td className="p-4">{trade.lotSize}</td>
                    <td
                      className={`p-4 ${trade.compliant ? "text-emerald-400" : "text-red-400"}`}
                    >
                      {trade.compliant ? "Followed" : "Broken"}
                    </td>
                    <td className="p-4">
                      <StatusBadge status={trade.status} />
                    </td>
                    <td
                      className={`whitespace-nowrap p-4 text-right font-medium ${pnlColor(trade)}`}
                    >
                      {pnlText(trade, currencyFor(trade))}
                    </td>
                    <td className="p-4" onClick={(e) => e.stopPropagation()}>
                      <TradeActions
                        trade={trade}
                        onDetails={setSelectedTrade}
                        onClose={setClosingTrade}
                        onDelete={handleDeleteTrade}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {closingTrade && (
        <CloseTradeForm
          trade={closingTrade}
          onSave={handleCloseSave}
          onClose={() => setClosingTrade(null)}
        />
      )}

      {selectedTrade && (
        <TradeDetailsModal
          trade={selectedTrade}
          onClose={() => setSelectedTrade(null)}
        />
      )}
    </AppShell>
  );
}
