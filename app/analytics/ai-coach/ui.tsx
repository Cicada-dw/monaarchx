import Link from "next/link";
import type { ReactNode } from "react";
import type { Account } from "../../store";
import type {
  AccountCoachAnalysis,
  AllCoachAnalysis,
  CoachFollowUp,
  CoachRecommendation,
  CrossAccountStrategy,
  GroupStat,
  SampleSize,
} from "./analysis";

export type CoachStatus = CoachRecommendation["status"] | "suggested";

export type DisplayRecommendation = Omit<
  CoachRecommendation,
  "status"
> & { status: CoachStatus };

export type ProgressRowData = {
  rec: CoachRecommendation;
  follow: CoachFollowUp;
};

export const money = (n: number, currency = "USD") =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(n);

export const signedMoney = (n: number, currency = "USD") =>
  `${n >= 0 ? "+" : ""}${money(n, currency)}`;

type Tone = "slate" | "blue" | "emerald" | "amber" | "red" | "violet";

const toneClasses: Record<Tone, string> = {
  slate: "border-slate-700 bg-slate-800/70 text-slate-300",
  blue: "border-blue-500/30 bg-blue-500/10 text-blue-300",
  emerald: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  amber: "border-amber-500/30 bg-amber-500/10 text-amber-300",
  red: "border-red-500/30 bg-red-500/10 text-red-300",
  violet: "border-violet-500/30 bg-violet-500/10 text-violet-300",
};

export function Badge({
  children,
  tone = "slate",
  className = "",
}: {
  children: ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${toneClasses[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function SeverityBadge({ severity }: { severity: CoachRecommendation["severity"] }) {
  const labels = { bad: "Bad", warning: "Warning", good: "Good" } as const;
  const tones = { bad: "red", warning: "amber", good: "emerald" } as const;
  return <Badge tone={tones[severity]}>{labels[severity]}</Badge>;
}

export function StatCard({
  label,
  value,
  hint,
  color = "text-white",
  hintColor = "text-slate-500",
}: {
  label: string;
  value: string;
  hint?: string;
  color?: string;
  hintColor?: string;
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 transition-colors hover:border-slate-700 hover:bg-slate-900/80">
      <p className="text-[11px] uppercase tracking-wider text-slate-500">{label}</p>
      <p className={`mt-2 break-words text-xl font-semibold ${color}`}>{value}</p>
      {hint && <p className={`mt-1 text-xs ${hintColor}`}>{hint}</p>}
    </div>
  );
}

export function Panel({
  title,
  subtitle,
  children,
  action,
  className = "",
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5 ${className}`}
    >
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2 border-b border-slate-800/70 pb-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-white">{title}</h2>
          {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/30 px-6 py-10 text-center">
      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-slate-700 bg-slate-900">
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          className="h-5 w-5 text-slate-400"
        >
          <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5c-1.4 0-2.7-.4-3.8-1.1L4 20l1.2-4.2A8.5 8.5 0 1 1 21 11.5Z" />
        </svg>
      </div>
      <p className="mt-3 text-sm font-medium text-slate-200">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">{body}</p>
    </div>
  );
}

export function LoadingState({ label = "Loading coach data..." }: { label?: string }) {
  return (
    <div className="mt-4 rounded-xl border border-slate-800 bg-slate-900/60 p-5">
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="h-4 w-4 animate-spin rounded-full border-2 border-slate-700 border-t-blue-400"
        />
        <p className="text-sm text-slate-400">{label}</p>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="h-16 animate-pulse rounded-xl bg-slate-900/70" />
        ))}
      </div>
    </div>
  );
}

function BulletList({
  items,
  empty,
  tone = "text-slate-300",
}: {
  items: string[];
  empty: string;
  tone?: string;
}) {
  if (items.length === 0) {
    return <p className="mt-2 text-xs text-slate-500">{empty}</p>;
  }
  return (
    <ul className={`mt-2 list-disc space-y-1 pl-4 text-xs ${tone}`}>
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  );
}

const sampleLabels: Record<SampleSize, string> = {
  small: "Small sample",
  moderate: "Moderate sample",
  strong: "Strong sample",
};

const sampleTones: Record<SampleSize, Tone> = {
  small: "slate",
  moderate: "amber",
  strong: "emerald",
};

export function GroupTable({
  rows,
  empty = "No closed trades yet.",
  currency = "USD",
}: {
  rows: GroupStat[];
  empty?: string;
  currency?: string;
}) {
  if (rows.length === 0) {
    return <p className="mt-3 text-sm text-slate-500">{empty}</p>;
  }

  return (
    <div className="mt-3 scrollbar-subtle overflow-x-auto">
      <table className="w-full min-w-[720px] text-sm">
        <thead className="text-left text-xs uppercase text-slate-500">
          <tr>
            <th className="pb-2">Group</th>
            <th className="pb-2 text-right">Trades</th>
            <th className="pb-2 text-right">Win %</th>
            <th className="pb-2 text-right">P&L</th>
            <th className="pb-2 text-right">PF</th>
            <th className="pb-2 text-right">Expectancy</th>
            <th className="pb-2 text-right">Avg RR</th>
            <th className="pb-2">Sample</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800">
          {rows.map((row) => (
            <tr key={row.key} className="transition-colors hover:bg-slate-900/40">
              <td className="py-2 text-slate-200">{row.label}</td>
              <td className="py-2 text-right text-slate-400">{row.trades}</td>
              <td className="py-2 text-right text-slate-300">
                {row.winRate.toFixed(0)}%
              </td>
              <td
                className={`py-2 text-right font-medium ${
                  row.netPnl >= 0 ? "text-emerald-400" : "text-red-400"
                }`}
              >
                {signedMoney(row.netPnl, currency)}
              </td>
              <td className="py-2 text-right text-slate-400">
                {row.profitFactor === null ? "—" : row.profitFactor.toFixed(2)}
              </td>
              <td
                className={`py-2 text-right ${
                  row.expectancy >= 0 ? "text-emerald-400" : "text-red-400"
                }`}
              >
                {signedMoney(row.expectancy, currency)}
              </td>
              <td className="py-2 text-right text-slate-400">
                {row.avgRR === null ? "—" : `1 : ${row.avgRR.toFixed(2)}`}
              </td>
              <td className="py-2">
                <Badge tone={sampleTones[row.sampleSize]}>
                  {sampleLabels[row.sampleSize]}
                </Badge>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const categoryLabels: Record<CoachRecommendation["category"], string> = {
  performance: "Performance",
  weakness: "Weakness",
  strategy: "Strategy",
  behavior: "Behavior",
  risk: "Risk",
  recommendation: "Recommendation",
};

const statusTones: Record<CoachStatus, Tone> = {
  suggested: "blue",
  tracked: "amber",
  dismissed: "slate",
  applied: "emerald",
};

const severityAccents: Record<CoachRecommendation["severity"], string> = {
  bad: "border-l-red-500",
  warning: "border-l-amber-500",
  good: "border-l-emerald-500",
};

export function RecommendationCard({
  rec,
  status,
  currency = "USD",
  onTrack,
  onDismiss,
  onApplied,
}: {
  rec: DisplayRecommendation;
  status: CoachStatus;
  currency?: string;
  onTrack: (rec: DisplayRecommendation) => void;
  onDismiss: (rec: DisplayRecommendation) => void;
  onApplied: (rec: DisplayRecommendation) => void;
}) {
  const baseline = rec.baseline;
  return (
    <div
      className={`rounded-lg border border-slate-800 border-l-2 ${severityAccents[rec.severity]} bg-slate-950/40 p-4 transition-colors hover:bg-slate-900/50`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[15px] font-semibold text-white">{rec.title}</h3>
            <SeverityBadge severity={rec.severity} />
            <Badge tone={statusTones[status]}>
              {status === "suggested" ? "Suggested" : status}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {categoryLabels[rec.category]} ·{" "}
            {rec.scope === "account" ? "Account-specific" : "All accounts"} ·{" "}
            {rec.createdAt}
          </p>
        </div>
      </div>

      <p className="mt-2 text-sm text-slate-300">{rec.detail}</p>

      <div className="mt-2 rounded-lg border border-slate-800 bg-slate-900/60 p-3 text-xs text-slate-400">
        <span className="font-medium text-slate-300">Expected impact:</span>{" "}
        {rec.expectedImpact}
      </div>

      <p className="mt-2 text-xs text-slate-500">
        Baseline: {baseline.trades} trades · {baseline.winRate.toFixed(0)}% win ·
        {money(baseline.expectancy, currency)} expectancy · PF{" "}
        {baseline.profitFactor === null ? "—" : baseline.profitFactor.toFixed(2)}
      </p>

      <details className="mt-2 text-xs text-slate-400">
        <summary className="cursor-pointer font-medium text-slate-300">
          Evidence
        </summary>
        <ul className="mt-2 list-disc space-y-1 pl-4">
          {rec.evidence.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      </details>

      <div className="mt-3 flex flex-wrap gap-2">
        {status !== "tracked" && status !== "applied" && (
          <button
            type="button"
            onClick={() => onTrack(rec)}
            className="rounded-lg border border-blue-500/40 bg-blue-500/10 px-3 py-1.5 text-xs font-medium text-blue-200 hover:bg-blue-500/20"
          >
            Track
          </button>
        )}
        {status !== "dismissed" && (
          <button
            type="button"
            onClick={() => onDismiss(rec)}
            className="rounded-lg border border-slate-700 bg-slate-800/60 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
          >
            Dismiss
          </button>
        )}
        {status !== "applied" && (
          <button
            type="button"
            onClick={() => onApplied(rec)}
            className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/20"
          >
            Applied
          </button>
        )}
      </div>
    </div>
  );
}

function Metric({
  label,
  baseline,
  follow,
}: {
  label: string;
  baseline: string;
  follow: string;
}) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2">
      <p className="text-[11px] uppercase text-slate-500">{label}</p>
      <p className="mt-1 text-sm text-slate-300">
        {baseline} <span className="text-slate-600">→</span> {follow}
      </p>
    </div>
  );
}

export function ProgressRow({ row }: { row: ProgressRowData }) {
  const { rec, follow } = row;
  const enough = follow.enough;
  const deltaWin = follow.winRate - rec.baseline.winRate;
  const deltaExp = follow.expectancy - rec.baseline.expectancy;
  const deltaPf =
    follow.profitFactor !== null && rec.baseline.profitFactor !== null
      ? follow.profitFactor - rec.baseline.profitFactor
      : null;
  const verdict =
    deltaExp > 0.05 && deltaWin >= 0
      ? { label: "Improved", tone: "emerald" as const }
      : deltaExp < -0.05
        ? { label: "Worsened", tone: "red" as const }
        : { label: "In line", tone: "amber" as const };

  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950/40 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-white">{rec.title}</h3>
          <p className="mt-1 text-xs text-slate-500">
            {rec.scope === "account" ? "Account-specific" : "All accounts"} ·{" "}
            {rec.resolvedAt ? `applied ${rec.resolvedAt}` : `tracked ${rec.createdAt}`}
          </p>
        </div>
        <Badge
          tone={
            rec.status === "applied"
              ? "emerald"
              : rec.status === "tracked"
                ? "amber"
                : "slate"
          }
        >
          {rec.status}
        </Badge>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <Metric
          label="Trades"
          baseline={String(rec.baseline.trades)}
          follow={String(follow.trades)}
        />
        <Metric
          label="Win rate"
          baseline={`${rec.baseline.winRate.toFixed(0)}%`}
          follow={`${follow.winRate.toFixed(0)}%`}
        />
        <Metric
          label="Expectancy"
          baseline={money(rec.baseline.expectancy)}
          follow={money(follow.expectancy)}
        />
        <Metric
          label="Profit factor"
          baseline={
            rec.baseline.profitFactor === null
              ? "—"
              : rec.baseline.profitFactor.toFixed(2)
          }
          follow={follow.profitFactor === null ? "—" : follow.profitFactor.toFixed(2)}
        />
      </div>

      <p className="mt-2 text-xs text-slate-500">
        {enough
          ? `Follow-up: ${follow.trades} trades over ${follow.days} days · net ${signedMoney(follow.netPnl)}`
          : `Not enough follow-up yet — ${follow.trades} trades, ${follow.days} days (need 20 trades / 14 days).`}
      </p>

      {enough && (
        <div className="mt-2 rounded-lg border border-slate-800 bg-slate-900/60 p-3 text-xs text-slate-400">
          <Badge tone={verdict.tone}>{verdict.label}</Badge>{" "}
          <span className="ml-2">
            Win rate {deltaWin >= 0 ? "+" : ""}
            {deltaWin.toFixed(1)} pp · Expectancy {signedMoney(deltaExp)} · PF{" "}
            {deltaPf === null ? "—" : `${deltaPf >= 0 ? "+" : ""}${deltaPf.toFixed(2)}`}
          </span>
          <p className="mt-1 text-slate-500">
            Directional only; the sample may still be noisy.
          </p>
        </div>
      )}
    </div>
  );
}

function Mini({
  label,
  value,
  color = "text-slate-200",
}: {
  label: string;
  value: string;
  color?: string;
}) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] uppercase text-slate-500">{label}</p>
      <p className={`mt-0.5 break-words text-xs font-medium ${color}`}>{value}</p>
    </div>
  );
}

export function AccountCard({ analysis }: { analysis: AccountCoachAnalysis }) {
  const account = analysis.account;
  const flags: string[] = [];
  if (analysis.behaviour.revengeCount > 0) {
    flags.push(`${analysis.behaviour.revengeCount} re-entr${
      analysis.behaviour.revengeCount === 1 ? "y" : "ies"
    }`);
  }
  if (analysis.behaviour.maxPerDay > 3) {
    flags.push(`${analysis.behaviour.maxPerDay} max/day`);
  }
  if (analysis.highRiskTrades.length > 0) {
    flags.push(`${analysis.highRiskTrades.length} high-risk`);
  }
  if (analysis.brokenTrades.length > 0) {
    flags.push(`${analysis.brokenTrades.length} broken plan`);
  }

  return (
    <Link
      href={`/dashboard/${account.id}`}
      className="group block rounded-xl border border-slate-800 bg-slate-900/70 p-4 transition hover:border-blue-500/40 hover:bg-slate-900"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-white group-hover:text-blue-300">
            {account.name}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {account.market ?? "Unspecified"} · {account.type} ·{" "}
            {account.status ?? "Open"}
          </p>
        </div>
        <Badge
          tone={account.status === "Closed" ? "slate" : "emerald"}
        >
          {account.status ?? "Open"}
        </Badge>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Mini label="Trades" value={String(analysis.closed.length)} />
        <Mini label="Win rate" value={`${analysis.stats.winRate.toFixed(0)}%`} />
        <Mini
          label="Net P&L"
          value={signedMoney(analysis.stats.netPnl, account.currency)}
          color={analysis.stats.netPnl >= 0 ? "text-emerald-400" : "text-red-400"}
        />
        <Mini
          label="Profit factor"
          value={
            analysis.stats.profitFactor === null
              ? "—"
              : analysis.stats.profitFactor.toFixed(2)
          }
        />
        <Mini
          label="Compliance"
          value={`${analysis.complianceRate.toFixed(0)}%`}
        />
        <Mini
          label="Best setup"
          value={analysis.bestSetup?.label ?? "—"}
        />
      </div>

      <div className="mt-3 flex flex-wrap gap-1">
        {flags.length > 0 ? (
          flags.map((flag) => <Badge key={flag} tone="amber">{flag}</Badge>)
        ) : (
          <Badge tone="emerald">No behavior flags</Badge>
        )}
      </div>
    </Link>
  );
}

export function AccountComparisonTable({
  rows,
}: {
  rows: { account: Account; analysis: AccountCoachAnalysis }[];
}) {
  if (rows.length === 0) {
    return <p className="mt-3 text-sm text-slate-500">No accounts yet.</p>;
  }

  return (
    <div className="mt-3 scrollbar-subtle overflow-x-auto">
      <table className="w-full min-w-[860px] text-sm">
        <thead className="text-left text-xs uppercase text-slate-500">
          <tr>
            <th className="pb-2">Account</th>
            <th className="pb-2">Market</th>
            <th className="pb-2 text-right">Trades</th>
            <th className="pb-2 text-right">Win %</th>
            <th className="pb-2 text-right">Net P&L</th>
            <th className="pb-2 text-right">PF</th>
            <th className="pb-2">Best setup</th>
            <th className="pb-2 text-right">Compliance</th>
            <th className="pb-2">Flags</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800">
          {rows.map(({ account, analysis }) => {
            const flags: string[] = [];
            if (analysis.behaviour.revengeCount > 0) {
              flags.push(`${analysis.behaviour.revengeCount} re-entr${
                analysis.behaviour.revengeCount === 1 ? "y" : "ies"
              }`);
            }
            if (analysis.behaviour.maxPerDay > 3) {
              flags.push(`${analysis.behaviour.maxPerDay}/day`);
            }
            if (analysis.highRiskTrades.length > 0) {
              flags.push(`${analysis.highRiskTrades.length} high-risk`);
            }
            if (analysis.brokenTrades.length > 0) {
              flags.push(`${analysis.brokenTrades.length} broken`);
            }

            return (
              <tr key={account.id} className="transition-colors hover:bg-slate-900/40">
                <td className="py-2">
                  <Link
                    href={`/dashboard/${account.id}`}
                    className="text-blue-300 hover:underline"
                  >
                    {account.name}
                  </Link>
                </td>
                <td className="py-2 text-slate-400">
                  {account.market ?? "Unspecified"}
                </td>
                <td className="py-2 text-right text-slate-300">
                  {analysis.closed.length}
                </td>
                <td className="py-2 text-right text-slate-300">
                  {analysis.stats.winRate.toFixed(0)}%
                </td>
                <td
                  className={`py-2 text-right font-medium ${
                    analysis.stats.netPnl >= 0
                      ? "text-emerald-400"
                      : "text-red-400"
                  }`}
                >
                  {signedMoney(analysis.stats.netPnl, account.currency)}
                </td>
                <td className="py-2 text-right text-slate-400">
                  {analysis.stats.profitFactor === null
                    ? "—"
                    : analysis.stats.profitFactor.toFixed(2)}
                </td>
                <td className="py-2 text-slate-300">
                  {analysis.bestSetup?.label ?? "—"}
                </td>
                <td className="py-2 text-right text-slate-300">
                  {analysis.complianceRate.toFixed(0)}%
                </td>
                <td className="py-2 text-xs text-slate-400">
                  {flags.length > 0 ? flags.join(", ") : "Clear"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function CrossStrategyTable({
  rows,
  limit = 15,
}: {
  rows: CrossAccountStrategy[];
  limit?: number;
}) {
  if (rows.length === 0) {
    return <p className="mt-3 text-sm text-slate-500">No closed trades yet.</p>;
  }

  const visible = rows.slice(0, limit);

  return (
    <div className="mt-3 scrollbar-subtle overflow-x-auto">
      <table className="w-full min-w-[820px] text-sm">
        <thead className="text-left text-xs uppercase text-slate-500">
          <tr>
            <th className="pb-2">Setup</th>
            <th className="pb-2 text-right">Accounts</th>
            <th className="pb-2 text-right">Trades</th>
            <th className="pb-2 text-right">Net P&L</th>
            <th className="pb-2">Account results</th>
            <th className="pb-2">Repeated</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800">
          {visible.map((row) => (
            <tr key={row.key} className="transition-colors hover:bg-slate-900/40">
              <td className="py-2 text-slate-200">{row.label}</td>
              <td className="py-2 text-right text-slate-300">{row.accounts}</td>
              <td className="py-2 text-right text-slate-300">{row.trades}</td>
              <td
                className={`py-2 text-right font-medium ${
                  row.netPnl >= 0 ? "text-emerald-400" : "text-red-400"
                }`}
              >
                {signedMoney(row.netPnl, "USD")}
              </td>
              <td className="py-2 text-xs text-slate-400">
                {row.accountResults
                  .map(
                    (result) =>
                      `${result.account} ${signedMoney(result.netPnl, "USD")}`,
                  )
                  .join(" · ")}
              </td>
              <td className="py-2">
                {row.repeated ? (
                  <Badge tone="amber">Yes</Badge>
                ) : (
                  <Badge tone="slate">No</Badge>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > visible.length && (
        <p className="mt-2 text-xs text-slate-500">
          Showing {visible.length} of {rows.length} setups by trade count.
        </p>
      )}
    </div>
  );
}

export function BehaviorTable({
  analyses,
}: {
  analyses: AccountCoachAnalysis[];
}) {
  if (analyses.length === 0) {
    return <p className="mt-3 text-sm text-slate-500">No accounts yet.</p>;
  }

  return (
    <div className="mt-3 scrollbar-subtle overflow-x-auto">
      <table className="w-full min-w-[760px] text-sm">
        <thead className="text-left text-xs uppercase text-slate-500">
          <tr>
            <th className="pb-2">Account</th>
            <th className="pb-2 text-right">Re-entries</th>
            <th className="pb-2 text-right">Max / day</th>
            <th className="pb-2 text-right">High-risk</th>
            <th className="pb-2 text-right">Broken plan</th>
            <th className="pb-2 text-right">Compliance</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800">
          {analyses.map((analysis) => {
            const flags =
              analysis.behaviour.revengeCount > 0 ||
              analysis.behaviour.maxPerDay > 3 ||
              analysis.highRiskTrades.length > 0 ||
              analysis.brokenTrades.length > 0;

            return (
              <tr key={analysis.account.id} className="transition-colors hover:bg-slate-900/40">
                <td className="py-2">
                  <Link
                    href={`/dashboard/${analysis.account.id}`}
                    className="text-blue-300 hover:underline"
                  >
                    {analysis.account.name}
                  </Link>
                </td>
                <td
                  className={`py-2 text-right ${
                    analysis.behaviour.revengeCount > 0
                      ? "text-amber-400"
                      : "text-slate-300"
                  }`}
                >
                  {analysis.behaviour.revengeCount}
                </td>
                <td
                  className={`py-2 text-right ${
                    analysis.behaviour.maxPerDay > 3
                      ? "text-amber-400"
                      : "text-slate-300"
                  }`}
                >
                  {analysis.behaviour.maxPerDay}
                </td>
                <td
                  className={`py-2 text-right ${
                    analysis.highRiskTrades.length > 0
                      ? "text-amber-400"
                      : "text-slate-300"
                  }`}
                >
                  {analysis.highRiskTrades.length}
                </td>
                <td
                  className={`py-2 text-right ${
                    analysis.brokenTrades.length > 0
                      ? "text-red-400"
                      : "text-slate-300"
                  }`}
                >
                  {analysis.brokenTrades.length}
                </td>
                <td
                  className={`py-2 text-right ${
                    analysis.complianceRate >= 80
                      ? "text-emerald-400"
                      : "text-red-400"
                  }`}
                >
                  {analysis.complianceRate.toFixed(0)}%
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-slate-500">
        Flags are review prompts, not judgments. Re-entries are same-day trades
        after a loss; max/day is the busiest closed-trade day.
      </p>
    </div>
  );
}

function ListPanel({
  title,
  items,
  empty,
}: {
  title: string;
  items: string[];
  empty: string;
}) {
  return (
    <div>
      <h3 className="text-sm font-medium text-slate-300">{title}</h3>
      <BulletList items={items} empty={empty} />
    </div>
  );
}

function GroupPanel({
  title,
  rows,
  currency,
}: {
  title: string;
  rows: GroupStat[];
  currency: string;
}) {
  return (
    <div>
      <h3 className="text-sm font-medium text-slate-300">{title}</h3>
      <GroupTable rows={rows} currency={currency} />
    </div>
  );
}

export function AccountView({
  analysis,
  displayRecs,
  progressRows,
  onTrack,
  onDismiss,
  onApplied,
  onClearTracking,
}: {
  analysis: AccountCoachAnalysis;
  displayRecs: DisplayRecommendation[];
  progressRows: ProgressRowData[];
  onTrack: (rec: DisplayRecommendation) => void;
  onDismiss: (rec: DisplayRecommendation) => void;
  onApplied: (rec: DisplayRecommendation) => void;
  onClearTracking: () => void;
}) {
  const currency = analysis.account.currency;
  const strengths: string[] = [];
  const weaknesses: string[] = [];

  if (analysis.bestSetup) {
    strengths.push(
      `${analysis.bestSetup.label}: ${analysis.bestSetup.trades} trades, ${analysis.bestSetup.winRate.toFixed(
        0,
      )}% win rate, ${signedMoney(analysis.bestSetup.netPnl, currency)} net.`,
    );
  }
  if (analysis.bestSession) {
    strengths.push(
      `${analysis.bestSession.label}: ${analysis.bestSession.trades} trades, ${analysis.bestSession.winRate.toFixed(
        0,
      )}% win rate, ${signedMoney(analysis.bestSession.netPnl, currency)} net.`,
    );
  }
  if (analysis.bestInstrument) {
    strengths.push(
      `${analysis.bestInstrument.label}: ${analysis.bestInstrument.trades} trades, ${analysis.bestInstrument.winRate.toFixed(
        0,
      )}% win rate, ${signedMoney(analysis.bestInstrument.netPnl, currency)} net.`,
    );
  }
  if (analysis.complianceRate >= 80) {
    strengths.push(
      `${analysis.complianceRate.toFixed(0)}% plan compliance across ${analysis.closed.length} closed trades.`,
    );
  }
  analysis.journalLessons.slice(0, 3).forEach((lesson) => {
    strengths.push(lesson);
  });

  if (analysis.worstSetup) {
    weaknesses.push(
      `${analysis.worstSetup.label}: ${analysis.worstSetup.trades} trades, ${analysis.worstSetup.winRate.toFixed(
        0,
      )}% win rate, ${signedMoney(analysis.worstSetup.netPnl, currency)} net.`,
    );
  }
  if (analysis.worstSession) {
    weaknesses.push(
      `${analysis.worstSession.label}: ${analysis.worstSession.trades} trades, ${analysis.worstSession.winRate.toFixed(
        0,
      )}% win rate, ${signedMoney(analysis.worstSession.netPnl, currency)} net.`,
    );
  }
  if (analysis.worstInstrument) {
    weaknesses.push(
      `${analysis.worstInstrument.label}: ${analysis.worstInstrument.trades} trades, ${analysis.worstInstrument.winRate.toFixed(
        0,
      )}% win rate, ${signedMoney(analysis.worstInstrument.netPnl, currency)} net.`,
    );
  }
  analysis.journalMistakes.slice(0, 3).forEach((mistake) => {
    weaknesses.push(mistake);
  });
  if (analysis.avgDiscipline !== null) {
    weaknesses.push(
      `Average discipline ${analysis.avgDiscipline.toFixed(
        1,
      )}/10 across ${analysis.disciplineCount} entries; ${analysis.lowDisciplineEntries} below 6.`,
    );
  }
  if (analysis.highRiskTrades.length > 0) {
    weaknesses.push(
      `${analysis.highRiskTrades.length} closed trade(s) above 1% risk.`,
    );
  }
  if (analysis.brokenTrades.length > 0) {
    weaknesses.push(
      `${analysis.brokenTrades.length} plan-breaking closed trade(s).`,
    );
  }
  if (analysis.revengeEvidence.length > 0) {
    weaknesses.push(
      `${analysis.revengeEvidence.length} same-day re-entrant trade(s) after a loss.`,
    );
  }

  return (
    <div className="animate-fade-up mt-6 space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Win Rate"
          value={`${analysis.stats.winRate.toFixed(1)}%`}
          hint="Closed trades only"
        />
        <StatCard
          label="Profit Factor"
          value={
            analysis.stats.profitFactor === null
              ? "—"
              : analysis.stats.profitFactor.toFixed(2)
          }
          hint="Gross profit ÷ gross loss"
        />
        <StatCard
          label="Expectancy"
          value={money(analysis.exp ?? 0, currency)}
          hint="Average P&L per closed trade"
          color={
            (analysis.exp ?? 0) >= 0 ? "text-emerald-400" : "text-red-400"
          }
        />
        <StatCard
          label="Avg Risk-to-Reward"
          value={
            analysis.stats.avgRR === null
              ? "—"
              : `1 : ${analysis.stats.avgRR.toFixed(2)}`
          }
          hint="Planned, from your SL and TP"
        />
        <StatCard
          label="Net P&L"
          value={signedMoney(analysis.stats.netPnl, currency)}
          color={
            analysis.stats.netPnl >= 0
              ? "text-emerald-400"
              : "text-red-400"
          }
          hint="Closed trades"
        />
        <StatCard
          label="Closed Trades"
          value={String(analysis.closed.length)}
          hint={`${analysis.trades.length - analysis.closed.length} open`}
        />
        <StatCard
          label="Plan Compliance"
          value={`${analysis.complianceRate.toFixed(0)}%`}
          hint={`${analysis.brokenTrades.length} plan-breaking closed trade(s)`}
          color={
            analysis.complianceRate >= 80
              ? "text-emerald-400"
              : "text-red-400"
          }
        />
        <StatCard
          label="Max Drawdown"
          value={`${analysis.maxDD.toFixed(1)}%`}
          hint="Largest peak-to-trough drop"
          color="text-red-400"
        />
      </div>

      <Panel
        title="Performance Analysis"
        subtitle="Closed trades, grouped by the fields you record."
      >
        <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
          <GroupPanel
            title="By Session"
            rows={analysis.bySession}
            currency={currency}
          />
          <GroupPanel
            title="By Instrument"
            rows={analysis.byInstrument}
            currency={currency}
          />
          <GroupPanel
            title="By Timeframe"
            rows={analysis.byTimeframe}
            currency={currency}
          />
        </div>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel
          title="Strengths"
          subtitle="Patterns worth protecting."
          action={<Badge tone="emerald">Positive</Badge>}
        >
          <BulletList
            items={strengths}
            empty="No positive patterns with a usable sample yet."
          />
        </Panel>
        <Panel
          title="Weaknesses"
          subtitle="Recurring cost and behavior flags."
          action={<Badge tone="amber">Review</Badge>}
        >
          <BulletList
            items={weaknesses}
            empty="No material weaknesses detected in the current sample."
          />
        </Panel>
      </div>

      <Panel
        title="Strategy Evaluation"
        subtitle="Setup labels from closed trades. Small samples are shown, not proof."
      >
        <GroupTable rows={analysis.strategies} currency={currency} />
      </Panel>

      <Panel
        title="Behavioural Analysis"
        subtitle="Trades per day, re-entries, risk and plan compliance."
      >
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Max Trades / Day"
            value={String(analysis.behaviour.maxPerDay)}
            hint={`Average ${analysis.behaviour.avgPerDay.toFixed(
              1,
            )} over ${analysis.behaviour.tradingDays} days`}
            color={
              analysis.behaviour.maxPerDay > 3 ? "text-amber-400" : "text-white"
            }
          />
          <StatCard
            label="Re-entries After a Loss"
            value={String(analysis.behaviour.revengeCount)}
            hint="Same-day re-entry — possible revenge trading"
            color={
              analysis.behaviour.revengeCount > 0
                ? "text-amber-400"
                : "text-white"
            }
          />
          <StatCard
            label="High-Risk Trades"
            value={String(analysis.highRiskTrades.length)}
            hint="Closed trades above 1% risk"
            color={
              analysis.highRiskTrades.length > 0
                ? "text-amber-400"
                : "text-white"
            }
          />
          <StatCard
            label="Plan Compliance"
            value={`${analysis.complianceRate.toFixed(0)}%`}
            hint={`${analysis.brokenTrades.length} plan-breaking closed trade(s)`}
            color={
              analysis.complianceRate >= 80
                ? "text-emerald-400"
                : "text-red-400"
            }
          />
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <ListPanel
            title="Busiest days"
            items={analysis.busiestDays.map(
              (day) => `${day.date}: ${day.count} trades`,
            )}
            empty="No closed trades."
          />
          <ListPanel
            title="Re-entries after a loss"
            items={analysis.revengeEvidence}
            empty="No same-day re-entries."
          />
          <ListPanel
            title="High-risk trades"
            items={analysis.highRiskTrades
              .slice(0, 5)
              .map(
                (trade) =>
                  `${trade.date} · ${trade.instrument} · ${trade.riskPct}% risk`,
              )}
            empty="No trades above 1% risk."
          />
          <ListPanel
            title="Plan-breaking trades"
            items={analysis.brokenTrades
              .slice(0, 5)
              .map(
                (trade) =>
                  `${trade.date} · ${trade.instrument} · ${
                    trade.pnl === null
                      ? "open"
                      : signedMoney(trade.pnl, currency)
                  }`,
              )}
            empty="No plan-breaking closed trades."
          />
        </div>
      </Panel>

      <Panel
        title="Recommendations"
        subtitle="Rule-based v1. Track the ones you plan to act on."
        action={<Badge tone="blue">Rule-based v1</Badge>}
      >
        {displayRecs.length > 0 ? (
          <div className="space-y-3">
            {displayRecs.map((rec) => (
              <RecommendationCard
                key={rec.id}
                rec={rec}
                status={rec.status}
                currency={currency}
                onTrack={onTrack}
                onDismiss={onDismiss}
                onApplied={onApplied}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            title="No recommendations yet"
            body="Add closed trades with setup, session and timeframe, plus journal entries, then reload the coach."
          />
        )}
      </Panel>

      <Panel
        title="Progress Tracking"
        subtitle="Track a recommendation, then compare its baseline with later trades."
        action={
          progressRows.length > 0 ? (
            <button
              type="button"
              onClick={onClearTracking}
              className="rounded-lg border border-slate-700 bg-slate-800/60 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Clear
            </button>
          ) : undefined
        }
      >
        {progressRows.length > 0 ? (
          <div className="space-y-3">
            {progressRows.map((row) => (
              <ProgressRow key={row.rec.id} row={row} />
            ))}
          </div>
        ) : (
          <EmptyState
            title="No tracked recommendations"
            body="Click Track on a recommendation you plan to act on. The baseline is stored; later trades are compared against it."
          />
        )}
      </Panel>
    </div>
  );
}

export function AllView({
  analysis,
  displayRecs,
  progressRows,
  onTrack,
  onDismiss,
  onApplied,
  onClearTracking,
}: {
  analysis: AllCoachAnalysis;
  displayRecs: DisplayRecommendation[];
  progressRows: ProgressRowData[];
  onTrack: (rec: DisplayRecommendation) => void;
  onDismiss: (rec: DisplayRecommendation) => void;
  onApplied: (rec: DisplayRecommendation) => void;
  onClearTracking: () => void;
}) {
  const best = analysis.bestAccount;
  const worst = analysis.worstAccount;
  const sortedComparison = [...analysis.comparison].sort((a, b) => {
    const aExp = a.analysis.exp ?? Number.NEGATIVE_INFINITY;
    const bExp = b.analysis.exp ?? Number.NEGATIVE_INFINITY;
    return bExp - aExp;
  });

  return (
    <div className="animate-fade-up mt-6 space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Accounts"
          value={String(analysis.accounts.length)}
          hint={`${analysis.marketGroups.length} markets`}
        />
        <StatCard
          label="Closed Trades"
          value={String(analysis.totalClosed)}
          hint="Across accounts"
        />
        <StatCard
          label="Net P&L"
          value={signedMoney(analysis.totalNetPnl, "USD")}
          color={analysis.totalNetPnl >= 0 ? "text-emerald-400" : "text-red-400"}
          hint="Mixed currencies summed as-is"
        />
        <StatCard
          label="Best Account"
          value={best?.account.name ?? "—"}
          hint={
            best
              ? `${best.analysis.stats.winRate.toFixed(0)}% win · ${signedMoney(
                  best.analysis.stats.netPnl,
                  "USD",
                )} net`
              : "No data"
          }
          color="text-emerald-400"
        />
        <StatCard
          label="Worst Account"
          value={worst?.account.name ?? "—"}
          hint={
            worst
              ? `${worst.analysis.stats.winRate.toFixed(0)}% win · ${signedMoney(
                  worst.analysis.stats.netPnl,
                  "USD",
                )} net`
              : "No data"
          }
          color="text-red-400"
        />
        <StatCard
          label="Accounts with Flags"
          value={String(analysis.behaviorAccounts)}
          hint="Re-entry, overtrading, high-risk or broken plan"
        />
        <StatCard
          label="Repeated Setups"
          value={String(analysis.repeatedSetupCount)}
          hint="Setup labels in 2+ accounts"
        />
        <StatCard
          label="Tracked Recs"
          value={String(progressRows.length)}
          hint="Recommendations you are tracking"
        />
      </div>

      <Panel
        title="Account & Market Overview"
        subtitle="Account-specific analysis; markets are grouped for context."
      >
        <div className="space-y-4">
          {analysis.marketGroups.map((group) => (
            <div key={group.market}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-white">{group.market}</h3>
                <Badge tone="slate">
                  {group.analyses.length} account
                  {group.analyses.length === 1 ? "" : "s"} · {group.trades} trades
                  · {signedMoney(group.netPnl, "USD")}
                </Badge>
              </div>
              <div className="mt-2 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {group.analyses.map((item) => (
                  <AccountCard key={item.account.id} analysis={item} />
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-6">
          <h3 className="text-sm font-semibold text-white">
            Cross-Account Comparison
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Sorted by expectancy. Mixed currencies are summed as-is.
          </p>
          <AccountComparisonTable rows={sortedComparison} />
        </div>
      </Panel>

      <Panel
        title="Strengths & Weaknesses"
        subtitle="Account-level patterns and the cross-account summary."
      >
        <ul className="space-y-2 text-xs text-slate-300">
          {analysis.summary.map((item, index) => (
            <li key={index} className="flex gap-2">
              <span className="text-blue-400">•</span>
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div>
            <h3 className="text-sm font-medium text-slate-300">
              Strongest setup per account
            </h3>
            <BulletList
              items={analysis.accountAnalyses
                .filter((item) => item.bestSetup)
                .map(
                  (item) =>
                    `${item.account.name}: ${item.bestSetup!.label} — ${
                      item.bestSetup!.trades
                    } trades, ${signedMoney(
                      item.bestSetup!.netPnl,
                      item.account.currency,
                    )}`,
                )}
              empty="No account has a setup with at least 2 trades."
            />
          </div>
          <div>
            <h3 className="text-sm font-medium text-slate-300">
              Weakest setup per account
            </h3>
            <BulletList
              items={analysis.accountAnalyses
                .filter((item) => item.worstSetup)
                .map(
                  (item) =>
                    `${item.account.name}: ${item.worstSetup!.label} — ${
                      item.worstSetup!.trades
                    } trades, ${signedMoney(
                      item.worstSetup!.netPnl,
                      item.account.currency,
                    )}`,
                )}
              empty="No account has a setup with at least 2 trades."
            />
          </div>
        </div>
      </Panel>

      <Panel
        title="Strategy Evaluation"
        subtitle="Same setup label across accounts. Rules and instruments may differ."
      >
        <CrossStrategyTable rows={analysis.crossStrategies} />
      </Panel>

      <Panel
        title="Behavioural Analysis"
        subtitle="Per-account behavior flags. These are prompts for review, not judgments."
      >
        <BehaviorTable analyses={analysis.accountAnalyses} />
      </Panel>

      <Panel
        title="Recommendations"
        subtitle="Cross-account checks. Select an account for account-specific recommendations."
        action={<Badge tone="blue">Rule-based v1</Badge>}
      >
        {displayRecs.length > 0 ? (
          <div className="space-y-3">
            {displayRecs.map((rec) => (
              <RecommendationCard
                key={rec.id}
                rec={rec}
                status={rec.status}
                currency="USD"
                onTrack={onTrack}
                onDismiss={onDismiss}
                onApplied={onApplied}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            title="No cross-account recommendations yet"
            body="Add more closed trades and journal entries across accounts, then reload the coach."
          />
        )}
      </Panel>

      <Panel
        title="Progress Tracking"
        subtitle="Track a cross-account recommendation, then compare its baseline with later trades."
        action={
          progressRows.length > 0 ? (
            <button
              type="button"
              onClick={onClearTracking}
              className="rounded-lg border border-slate-700 bg-slate-800/60 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Clear
            </button>
          ) : undefined
        }
      >
        {progressRows.length > 0 ? (
          <div className="space-y-3">
            {progressRows.map((row) => (
              <ProgressRow key={row.rec.id} row={row} />
            ))}
          </div>
        ) : (
          <EmptyState
            title="No tracked recommendations"
            body="Click Track on a cross-account recommendation you plan to act on."
          />
        )}
      </Panel>
    </div>
  );
}