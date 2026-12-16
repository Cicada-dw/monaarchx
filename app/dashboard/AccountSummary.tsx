import { useMemo, type CSSProperties } from "react";
import type { Account, JournalEntry, Trade } from "../store";

const money = (n: number, currency: string) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(n);

const dateKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate(),
  ).padStart(2, "0")}`;

function Stat({
  label,
  value,
  hint,
  color = "text-white",
}: {
  label: string;
  value: string;
  hint?: string;
  color?: string;
}) {
  return (
    <div className="glass-card rounded-xl p-4">
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between">
          <div className="min-w-0 flex-1">
            <p className="mb-2 text-xs tracking-wider text-white/50 uppercase">
              {label}
            </p>
            <p className={`text-2xl font-bold ${color}`}>{value}</p>
          </div>
        </div>
        {hint && <p className="text-xs text-white/40">{hint}</p>}
      </div>
    </div>
  );
}

function RiskCard({
  label,
  value,
  used,
  limitLabel,
  breachLabel,
}: {
  label: string;
  value: string;
  used: number;
  limitLabel: string;
  breachLabel: string;
}) {
  return (
    <div className="glass-card rounded-xl p-4">
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between">
          <div className="min-w-0 flex-1">
            <p className="mb-2 text-xs tracking-wider text-white/50 uppercase">
              {label}
            </p>
            <p className="mb-3 text-2xl font-bold text-white">{value}</p>
          </div>
        </div>
        <div className="w-full">
          <div className="h-2 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full animate-fill-bar rounded-full bg-linear-to-r from-emerald-500 to-emerald-400"
              style={{ "--target-width": `${Math.min(100, used)}%` } as CSSProperties}
            />
          </div>
        </div>
        <div className="mt-2 flex items-center justify-between gap-2 text-xs text-white/50">
          <p>{limitLabel}</p>
          <p>Breach Level: {breachLabel}</p>
        </div>
      </div>
    </div>
  );
}

export default function AccountSummary({
  account,
  trades,
  journal,
  currency,
  onEditLimits,
  showMetrics = true,
}: {
  account: Account;
  trades: Trade[];
  journal: JournalEntry[];
  currency: string;
  onEditLimits?: () => void;
  showMetrics?: boolean;
}) {
  const isChallenge = /challenge/i.test(account.type);
  const isPropFirm = /challenge|funded/i.test(account.type);

  const closed = useMemo(
    () => trades.filter((t) => t.status === "Closed" && t.pnl !== null),
    [trades],
  );

  const todayKey = dateKey(new Date());

  const dayPnl = useMemo(
    () =>
      closed
        .filter((t) => t.date.slice(0, 10) === todayKey)
        .reduce((sum, t) => sum + (t.pnl ?? 0), 0),
    [closed, todayKey],
  );

  const totalProfit = account.balance - account.initial;

  const byDay = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of closed) {
      const key = t.date.slice(0, 10);
      map.set(key, (map.get(key) ?? 0) + (t.pnl ?? 0));
    }
    return map;
  }, [closed]);

  const bestDay = [...byDay.entries()].sort((a, b) => b[1] - a[1])[0];
  const tradingDays = byDay.size;

  const tradeIds = new Set(trades.map((trade) => trade.id));
  const accountJournal = journal.filter(
    (entry) => entry.tradeId && tradeIds.has(entry.tradeId),
  );
  const firstJournal = accountJournal.length
    ? accountJournal.reduce(
        (min, entry) => (entry.date < min ? entry.date : min),
        accountJournal[0].date,
      )
    : null;
  const firstTrade = trades.length
    ? trades.reduce(
        (min, trade) => (trade.date < min ? trade.date : min),
        trades[0].date,
      )
    : null;
  const anchor = firstJournal ?? firstTrade;

  const daysSince = anchor
    ? Math.max(
        0,
        Math.floor(
          (Date.now() - new Date(`${anchor}T00:00:00`).getTime()) / 86400000,
        ),
      )
    : 0;

  const phase = isPropFirm ? account.propFirm : null;
  const phasePct =
    phase && phase.target > 0
      ? Math.min(100, (phase.current / phase.target) * 100)
      : 0;

  const maxLossLimit =
    phase?.maxDrawdown != null
      ? (account.balance * phase.maxDrawdown) / 100
      : null;
  const dailyLossLimit =
    phase?.dailyDrawdown != null
      ? (account.balance * phase.dailyDrawdown) / 100
      : null;

  const balanceSeries = useMemo(() => {
    const sorted = [...closed].sort((a, b) => a.date.localeCompare(b.date));
    let balance = account.initial;
    const values = [balance];
    for (const trade of sorted) {
      balance += trade.pnl ?? 0;
      values.push(balance);
    }
    values.push(account.balance);
    return values;
  }, [closed, account.initial, account.balance]);

  const high = Math.max(...balanceSeries);
  const low = Math.min(...balanceSeries);
  const range = high - low;

  if (!showMetrics) {
    return (
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">{account.name}</h2>
          <p className="mt-1 text-sm text-slate-400">
            {account.broker} · {account.number || account.type} · {account.type}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Start {anchor ?? "—"} · {daysSince} days since first journal/trade
          </p>
        </div>

        {onEditLimits && phase && (
          <button
            type="button"
            onClick={onEditLimits}
            className="shrink-0 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
          >
            Edit limits
          </button>
        )}
      </div>
    );
  }

  return (
    <>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Balance" value={money(account.balance, currency)} />
        <Stat
          label="Day P&L"
          value={`${dayPnl >= 0 ? "+" : ""}${money(dayPnl, currency)}`}
          color={dayPnl >= 0 ? "text-emerald-400" : "text-red-400"}
        />
        <Stat
          label="Total Profit"
          value={`${totalProfit >= 0 ? "+" : ""}${money(totalProfit, currency)}`}
          color={totalProfit >= 0 ? "text-emerald-400" : "text-red-400"}
        />
        {phase ? (
          <div className="glass-card rounded-xl p-4">
            <div className="flex flex-col gap-3">
              <div className="flex items-start justify-between">
                <div className="min-w-0 flex-1">
                  <p className="mb-2 text-xs tracking-wider text-white/50 uppercase">
                    {phase.phase}
                  </p>
                  <p className="text-2xl font-bold text-white">
                    {Math.floor(phase.current)}%
                    <span className="text-sm font-normal text-white/40">
                      {" "}
                      / {Math.floor(phase.target)}%
                    </span>
                  </p>
                </div>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-blue-400"
                  style={{ width: `${phasePct}%` }}
                />
              </div>
              <p className="text-xs text-white/40">
                Max {money(maxLossLimit ?? 0, currency)} · Daily{" "}
                {money(dailyLossLimit ?? 0, currency)}
              </p>
            </div>
          </div>
        ) : (
          <Stat
            label="Starting Balance"
            value={money(account.initial, currency)}
            hint="Initial deposit"
          />
        )}
      </div>

      <div
        className={`mt-4 grid gap-4 ${
          phase ? "sm:grid-cols-2 xl:grid-cols-4" : "sm:grid-cols-2"
        }`}
      >
        {phase && (
          <>
        <RiskCard
          label="Max Loss"
          value={`${money(Math.abs(Math.min(dayPnl, 0)), currency)}`}
          used={
            maxLossLimit
              ? (Math.abs(Math.min(dayPnl, 0)) / maxLossLimit) * 100
              : 0
          }
          limitLabel={
            maxLossLimit
              ? `Limit ${money(maxLossLimit, currency)}`
              : "No limit set"
          }
          breachLabel={
            maxLossLimit
              ? money(account.balance - maxLossLimit, currency)
              : "—"
          }
        />
        <RiskCard
          label="Max Daily Loss"
          value={`${money(Math.abs(Math.min(dayPnl, 0)), currency)}`}
          used={
            dailyLossLimit
              ? (Math.abs(Math.min(dayPnl, 0)) / dailyLossLimit) * 100
              : 0
          }
          limitLabel={
            dailyLossLimit
              ? `Limit ${money(dailyLossLimit, currency)}`
              : "No limit set"
          }
          breachLabel={
            dailyLossLimit
              ? money(account.balance - dailyLossLimit, currency)
              : "—"
          }
        />
          </>
        )}
        <Stat
          label="Highest Profitable Day"
          value={
            bestDay
              ? `${bestDay[1] >= 0 ? "+" : ""}${money(bestDay[1], currency)}`
              : "—"
          }
          hint={bestDay ? bestDay[0] : "No closed trades"}
          color={bestDay && bestDay[1] >= 0 ? "text-emerald-400" : "text-white"}
        />
        <div className="glass-card rounded-xl p-4">
          <div className="flex flex-col gap-3">
            <div className="flex items-start justify-between">
              <div className="min-w-0 flex-1">
                <p className="mb-2 text-xs tracking-wider text-white/50 uppercase">
                  Watermark
                </p>
              </div>
            </div>
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-xs text-white/40">High</p>
                <p className="mt-0.5 text-lg font-semibold text-emerald-400">
                  {money(high, currency)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-white/40">Low</p>
                <p className="mt-0.5 text-lg font-semibold text-red-400">
                  {money(low, currency)}
                </p>
              </div>
            </div>
            <p className="border-t border-white/10 pt-2 text-xs text-white/40">
              Range{" "}
              <span className="font-medium text-white">
                {money(range, currency)}
              </span>
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {isChallenge && phase && (
          <Stat
            label="Min Trading Days"
            value={
              phase.minTradingDays
                ? `${tradingDays} / ${phase.minTradingDays}`
                : String(tradingDays)
            }
            hint={
              phase.minTradingDays
                ? `${tradingDays} of ${phase.minTradingDays} days`
                : "Days with closed trades"
            }
          />
        )}
        <Stat
          label="Days Since First Journal/Trade"
          value={`${daysSince}d`}
          hint={anchor ?? "No journal or trade yet"}
        />
        {phase && (
          <Stat
            label="Max Permitted Loss"
            value={maxLossLimit ? money(maxLossLimit, currency) : "—"}
            hint="From initial balance"
          />
        )}
        {phase && (
          <Stat
            label="Today's Permitted Loss"
            value={dailyLossLimit ? money(dailyLossLimit, currency) : "—"}
            hint="Daily limit"
          />
        )}
        <Stat
          label="Today's Profit"
          value={`${dayPnl >= 0 ? "+" : ""}${money(dayPnl, currency)}`}
          color={dayPnl >= 0 ? "text-emerald-400" : "text-red-400"}
        />
      </div>
    </>
  );
}