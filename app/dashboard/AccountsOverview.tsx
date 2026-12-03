"use client";

import type { Account } from "../store";

const money = (n: number, currency = "USD") =>
  new Intl.NumberFormat("en-US", { style: "currency", currency }).format(n);

export default function AccountsOverview({
  accounts,
  tradeCounts,
  onOpen,
  onDelete,
}: {
  accounts: Account[];
  tradeCounts: Record<string, number>;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  if (accounts.length === 0) {
    return (
      <div className="mt-6 rounded-xl border border-dashed border-slate-700 p-10 text-center text-sm text-slate-500">
        No accounts yet — click{" "}
        <span className="text-blue-400">+ Add Account</span> to create your
        first one.
      </div>
    );
  }

  return (
    <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {accounts.map((a, index) => {
        const pnl = a.balance - a.initial;
        const pnlPct = a.initial ? (pnl / a.initial) * 100 : 0;
        const up = pnl >= 0;
        const tradeCount = tradeCounts[a.id] ?? 0;

        return (
          <button
            key={a.id}
            onClick={() => onOpen(a.id)}
            style={{ animationDelay: `${index * 70}ms` }}
            className="group animate-fade-up relative rounded-xl border border-slate-800 bg-slate-900 p-5 text-left transition-all duration-200 ease-out hover:border-blue-400/60 hover:shadow-lg hover:shadow-blue-400/5 active:scale-[0.98] active:brightness-95 focus:outline-none focus:ring-2 focus:ring-blue-400/50"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="truncate font-semibold group-hover:text-blue-400">
                  {a.name}
                </h2>
                <p className="truncate text-sm text-slate-400">
                  {a.broker} · {a.number}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="rounded-full bg-blue-400/10 px-2 py-1 text-xs font-medium text-blue-400">
                  {a.type}
                </span>
                <span
                  role="button"
                  tabIndex={0}
                  aria-label="Delete account"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(a.id);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.stopPropagation();
                      onDelete(a.id);
                    }
                  }}
                  className="text-xs text-slate-500 hover:text-red-400"
                >
                  ✕
                </span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-slate-500">Balance</p>
                <p className="font-medium">{money(a.balance, a.currency)}</p>
              </div>
              <div>
                <p className="text-slate-500">Equity</p>
                <p className="font-medium">{money(a.equity, a.currency)}</p>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-slate-800 pt-3 text-sm">
              <span className="text-slate-500">P&L</span>
              <span className={up ? "text-emerald-400" : "text-red-400"}>
                {up ? "+" : ""}
                {money(pnl, a.currency)} ({pnlPct.toFixed(2)}%)
              </span>
            </div>

            {a.propFirm && (
              <div className="mt-3 rounded-lg bg-slate-950 p-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">Prop Firm</span>
                  <span>{a.propFirm.phase}</span>
                </div>
                <div className="mt-2 flex justify-between">
                  <span className="text-slate-500">Profit target</span>
                  <span>
                    {a.propFirm.current}% / {a.propFirm.target}%
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-blue-400"
                    style={{
                      width: `${
                        a.propFirm.target
                          ? (a.propFirm.current / a.propFirm.target) * 100
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            )}

            <p className="mt-3 text-xs text-slate-500">
              {tradeCount} trade{tradeCount === 1 ? "" : "s"} · Open dashboard →
            </p>
          </button>
        );
      })}
    </div>
  );
}
