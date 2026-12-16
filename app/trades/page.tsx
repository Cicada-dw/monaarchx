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
import CloseTradeForm from "./CloseTradeForm";
import TradeDetailsModal from "./TradeDetailsModal";
import FilterSelect from "../components/FilterSelect";
import {
  averageWinLoss,
  calculateStats,
  expectancy,
  tradingBehaviour,
} from "../stats";
import {
  closeTradeInDb,
  fetchAccounts,
  fetchTrades,
  removeTrade,
  updateAccountBalance,
  applyDailyCommission,
  uploadScreenshotIfNeeded,
} from "../lib/supabaseData";

type Filter = "All" | "Open" | "Closed" | "Analysis";
const filters: Filter[] = ["All", "Open", "Closed", "Analysis"];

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

function AnalysisPanel({
  trades,
  currencyOf,
}: {
  trades: Trade[];
  currencyOf: (trade: Trade) => string;
}) {
  const stats = calculateStats(trades);
  const { avgWin, avgLoss } = averageWinLoss(trades);
  const expectancyValue = expectancy(trades);
  const behaviour = tradingBehaviour(trades);
  const closed = trades.filter(
    (trade) => trade.status === "Closed" && trade.pnl !== null,
  );
  const currency = trades.length ? currencyOf(trades[0]) : "USD";

  return (
    <div className="mt-6 space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <p className="text-xs text-slate-500">Closed trades</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {stats.closedTrades}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <p className="text-xs text-slate-500">Win rate</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {stats.winRate.toFixed(1)}%
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <p className="text-xs text-slate-500">Net P&L</p>
          <p
            className={`mt-1 text-2xl font-semibold tabular-nums ${
              stats.netPnl >= 0 ? "text-emerald-400" : "text-red-400"
            }`}
          >
            {stats.netPnl >= 0 ? "+" : "-"}{money(Math.abs(stats.netPnl), currency)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <p className="text-xs text-slate-500">Profit factor</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {stats.profitFactor ? stats.profitFactor.toFixed(2) : "—"}
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <h2 className="text-base font-semibold">Average results</h2>
          <div className="mt-3 grid gap-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Average win</span>
              <span className="tabular-nums text-emerald-400">
                {avgWin === null ? "—" : `+${money(avgWin, currency)}`}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Average loss</span>
              <span className="tabular-nums text-red-400">
                {avgLoss === null ? "—" : `-${money(avgLoss, currency)}`}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Expectancy per trade</span>
              <span className="tabular-nums">
                {expectancyValue === null
                  ? "—"
                  : `${expectancyValue >= 0 ? "+" : "-"}${money(
                      Math.abs(expectancyValue),
                      currency,
                    )}`}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Average RR</span>
              <span className="tabular-nums">
                {stats.avgRR ? stats.avgRR.toFixed(2) : "—"}
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <h2 className="text-base font-semibold">Behaviour</h2>
          <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-lg bg-slate-950/40 p-3">
              <p className="text-xs text-slate-500">Revenge trades</p>
              <p className="mt-1 text-xl font-semibold tabular-nums">
                {behaviour.revengeCount}
              </p>
            </div>
            <div className="rounded-lg bg-slate-950/40 p-3">
              <p className="text-xs text-slate-500">Most trades in a day</p>
              <p className="mt-1 text-xl font-semibold tabular-nums">
                {behaviour.maxPerDay}
              </p>
            </div>
            <div className="rounded-lg bg-slate-950/40 p-3">
              <p className="text-xs text-slate-500">Trades per active day</p>
              <p className="mt-1 text-xl font-semibold tabular-nums">
                {behaviour.avgPerDay.toFixed(1)}
              </p>
            </div>
            <div className="rounded-lg bg-slate-950/40 p-3">
              <p className="text-xs text-slate-500">Trades flagged broken</p>
              <p className="mt-1 text-xl font-semibold tabular-nums">
                {behaviour.broken}
              </p>
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            {closed.length} closed trades across {trades.length} recorded trades.
          </p>
        </div>
      </div>
    </div>
  );
}

export default function TradesPage() {
  const [trades, setTrades] = useState<Trade[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [market, setMarket] = useState<Market | null | undefined>(undefined);
  const [filter, setFilter] = useState<Filter>("All");
  const [accountFilter, setAccountFilter] = useState("all");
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

  async function handleCloseSave(
    exitPrice: number,
    pnl: number,
    afterScreenshots?: string[],
    lesson?: string,
  ) {
    if (!closingTrade) return;
    setSaving(true);
    try {
      const existingScreenshots = closingTrade.screenshots || {};
      const existingAfter = existingScreenshots.after ?? [];

      let afterPaths: string[] = [];
      if (afterScreenshots?.length) {
        for (let i = 0; i < afterScreenshots.length; i++) {
          const path = await uploadScreenshotIfNeeded(
            afterScreenshots[i],
            `trades/${closingTrade.id}/after/${i + 1}`,
          );
          if (path) afterPaths.push(path);
        }
      }

      const exitDate = new Date().toISOString().slice(0, 10);
      const mergedScreenshots = {
        ...existingScreenshots,
        ...(afterPaths.length
          ? { after: [...existingAfter, ...afterPaths] }
          : {}),
      };

      const account = accounts.find(
        (a) => a.id === closingTrade.accountId,
      );
      let accountForUpdate = account;
      if (account) {
        const withCommission = await applyDailyCommission(account.id);
        if (withCommission) accountForUpdate = withCommission;
      }

      await closeTradeInDb(
        closingTrade.id,
        exitPrice,
        pnl,
        exitDate,
        Object.keys(mergedScreenshots).length ? mergedScreenshots : undefined,
        lesson,
      );

      if (accountForUpdate) {
        const newBalance = accountForUpdate.balance + pnl;
        const returnPct =
          accountForUpdate.initial > 0
            ? ((newBalance - accountForUpdate.initial) /
                accountForUpdate.initial) *
              100
            : 0;
        const newProp = accountForUpdate.propFirm
          ? { ...accountForUpdate.propFirm, current: Number(returnPct.toFixed(2)) }
          : null;
        await updateAccountBalance(
          accountForUpdate.id,
          newBalance,
          newBalance,
          newProp,
        );
        setAccounts((prev) =>
          prev.map((a) =>
            a.id === accountForUpdate.id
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
                lessons: lesson || t.lessons,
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
      if (filter === "Analysis") return true;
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
        <Link
          href="/trades/new"
          className="min-h-11 w-full shrink-0 rounded-lg bg-blue-400 px-4 py-2 text-center text-sm font-medium text-black hover:bg-blue-300 sm:w-auto"
        >
          + Record Trade
        </Link>
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="mx-segmented" role="group" aria-label="Trade status">
          {filters.map((tab) => (
            <button
              key={tab}
              type="button"
              aria-pressed={filter === tab}
              onClick={() => setFilter(tab)}
            >
              {tab}
            </button>
          ))}
        </div>

        <FilterSelect
          ariaLabel="Account"
          value={accountFilter}
          onChange={setAccountFilter}
          className="w-full sm:w-64"
          options={[
            { value: "all", label: "All accounts" },
            ...marketAccounts.map((account) => ({
              value: account.id,
              label: account.name,
              meta: [
                account.broker || "MT5",
                account.number,
                account.type,
                account.status,
              ]
                .filter(Boolean)
                .join(" · "),
            })),
          ]}
        />
      </div>

      {filter === "Analysis" ? (
        <AnalysisPanel
          trades={tradesForMarket(trades, market)}
          currencyOf={currencyFor}
        />
      ) : visibleTrades.length === 0 ? (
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
