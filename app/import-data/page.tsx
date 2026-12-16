"use client";

import { useEffect, useState } from "react";
import AppShell from "../AppShell";
import { supabase } from "../lib/supabase";
import { getAccounts, getJournal, getTrades } from "../store";

const BUCKET = "monaarchx-uploads";

function extensionFor(mime: string) {
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  return "jpg";
}

// Uploads a base64 screenshot to Supabase Storage and returns its file path.
async function uploadDataUrl(
  dataUrl: string,
  basePath: string,
): Promise<string | null> {
  try {
    const blob = await (await fetch(dataUrl)).blob();
    const path = `${basePath}.${extensionFor(blob.type)}`;

    const { error } = await supabase.storage
      .from(BUCKET)
      .upload(path, blob, { upsert: true, contentType: blob.type });

    return error ? null : path;
  } catch {
    return null;
  }
}

function check(error: { message: string } | null, step: string) {
  if (error) throw new Error(`${step}: ${error.message}`);
}

function chunk<T>(items: T[], size: number) {
  const parts: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    parts.push(items.slice(i, i + size));
  }
  return parts;
}

export default function ImportDataPage() {
  const [found, setFound] = useState({ accounts: 0, trades: 0, journal: 0 });
  const [running, setRunning] = useState(false);
  const [log, setLog] = useState<string[]>([]);

  useEffect(() => {
    setFound({
      accounts: getAccounts().length,
      trades: getTrades().length,
      journal: getJournal().length,
    });
  }, []);

  async function runImport() {
    setRunning(true);

    const lines: string[] = [];
    const say = (message: string) => {
      lines.push(message);
      setLog([...lines]);
    };

    setLog([]);

    try {
      const { data: userData, error: userError } =
        await supabase.auth.getUser();

      if (userError || !userData.user) {
        say("You are not logged in. Log in and try again.");
        return;
      }

      const userId = userData.user.id;
      const localAccounts = getAccounts();
      const localTrades = getTrades();
      const localJournal = getJournal();

      // ── Accounts ─────────────────────────────
      const accountMap = new Map<string, string>();

      const existingAccounts = await supabase
        .from("accounts")
        .select("id, legacy_id")
        .not("legacy_id", "is", null);
      check(existingAccounts.error, "Reading accounts");

      existingAccounts.data?.forEach((row) =>
        accountMap.set(row.legacy_id, row.id),
      );

      const newAccounts = localAccounts.filter(
        (account) => !accountMap.has(account.id),
      );

      if (newAccounts.length > 0) {
        const inserted = await supabase
          .from("accounts")
          .insert(
            newAccounts.map((a) => ({
              user_id: userId,
              legacy_id: a.id,
              name: a.name,
              type: a.type,
              broker: a.broker,
              market: a.market ?? "Forex",
              currency: a.currency || "USD",
              number: a.number,
              balance: a.balance,
              equity: a.equity,
              initial: a.initial,
              prop_firm: a.propFirm,
            })),
          )
          .select("id, legacy_id");
        check(inserted.error, "Saving accounts");

        inserted.data?.forEach((row) => accountMap.set(row.legacy_id, row.id));
      }

      say(`Accounts: ${newAccounts.length} added.`);

      // ── Trades ───────────────────────────────
      const tradeMap = new Map<string, string>();

      const existingTrades = await supabase
        .from("trades")
        .select("id, legacy_id")
        .not("legacy_id", "is", null);
      check(existingTrades.error, "Reading trades");

      existingTrades.data?.forEach((row) =>
        tradeMap.set(row.legacy_id, row.id),
      );

      const tradeRows: Record<string, unknown>[] = [];
      let skippedTrades = 0;
      let failedImages = 0;

      for (const t of localTrades) {
        if (tradeMap.has(t.id)) continue;

        const accountId = accountMap.get(t.accountId);

        if (!accountId) {
          skippedTrades += 1;
          continue;
        }

        const screenshots: Record<string, string[]> = {};

        for (const slot of ["before", "during", "after"] as const) {
          const images = t.screenshots?.[slot];
          if (!images?.length) continue;

          const paths: string[] = [];
          for (const image of images) {
            const path = await uploadDataUrl(
              image,
              `${userId}/trades/${t.id}/${slot}`,
            );
            if (path) paths.push(path);
            else failedImages += 1;
          }

          if (paths.length) screenshots[slot] = paths;
        }

        tradeRows.push({
          user_id: userId,
          account_id: accountId,
          legacy_id: t.id,
          account_name: t.accountName,
          asset_class: t.assetClass || "Forex",
          instrument: t.instrument,
          direction: t.direction,
          entry_price: t.entryPrice,
          exit_price: t.exitPrice,
          stop_loss: t.stopLoss,
          take_profit: t.takeProfit,
          lot_size: t.lotSize,
          risk_pct: t.riskPct,
          pnl: t.pnl,
          status: t.status,
          date: t.date,
          exit_date: t.exitDate ?? null,
          compliant: t.compliant,
          timeframe: t.timeframe || null,
          session: t.session || null,
          setup: t.setup || null,
          screenshots: Object.keys(screenshots).length ? screenshots : null,
        });
      }

      for (const part of chunk(tradeRows, 50)) {
        const inserted = await supabase
          .from("trades")
          .insert(part)
          .select("id, legacy_id");
        check(inserted.error, "Saving trades");

        inserted.data?.forEach((row) => tradeMap.set(row.legacy_id, row.id));
      }

      say(`Trades: ${tradeRows.length} added.`);

      if (skippedTrades > 0) {
        say(
          `Skipped ${skippedTrades} trade(s) whose account no longer exists.`,
        );
      }

      // ── Journal ──────────────────────────────
      const existingJournal = await supabase
        .from("journal_entries")
        .select("legacy_id")
        .not("legacy_id", "is", null);
      check(existingJournal.error, "Reading journal");

      const knownJournal = new Set(
        existingJournal.data?.map((row) => row.legacy_id),
      );

      const journalRows: Record<string, unknown>[] = [];

      for (const entry of localJournal) {
        if (knownJournal.has(entry.id)) continue;

        const paths: string[] = [];

        for (let i = 0; i < (entry.screenshots?.length ?? 0); i++) {
          const image = entry.screenshots?.[i];
          if (!image) continue;

          const path = await uploadDataUrl(
            image,
            `${userId}/journal/${entry.id}/${i + 1}`,
          );

          if (path) paths.push(path);
          else failedImages += 1;
        }

        journalRows.push({
          user_id: userId,
          legacy_id: entry.id,
          category: entry.category,
          title: entry.title,
          date: entry.date,
          trade_id: entry.tradeId
            ? (tradeMap.get(entry.tradeId) ?? null)
            : null,
          market: entry.market ?? "Forex",
          content: entry.content,
          emotion: entry.emotion ?? null,
          confidence: entry.confidence ?? null,
          discipline: entry.discipline ?? null,
          mistakes: entry.mistakes ?? null,
          lessons: entry.lessons ?? null,
          screenshots: paths.length ? paths : null,
        });
      }

      for (const part of chunk(journalRows, 50)) {
        const inserted = await supabase.from("journal_entries").insert(part);
        check(inserted.error, "Saving journal entries");
      }

      say(`Journal entries: ${journalRows.length} added.`);

      if (failedImages > 0) {
        say(
          `${failedImages} screenshot(s) could not be uploaded. Run the import again to retry them.`,
        );
      }

      say("Done. Your browser data was copied, not removed.");
    } catch (error) {
      say(
        error instanceof Error
          ? `Stopped: ${error.message}`
          : "Stopped: something went wrong.",
      );
    } finally {
      setRunning(false);
    }
  }

  return (
    <AppShell title="Import browser data">
      <p className="mt-2 text-sm text-slate-400 sm:text-base">
        Copy the accounts, trades and journal entries saved in this browser into
        your Monaarchx cloud account. Your browser data stays untouched as a
        backup.
      </p>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {[
          ["Accounts", found.accounts],
          ["Trades", found.trades],
          ["Journal entries", found.journal],
        ].map(([label, count]) => (
          <div
            key={label}
            className="rounded-xl border border-slate-800 bg-slate-900 p-4"
          >
            <p className="text-xs text-slate-400">{label} found</p>
            <p className="mt-1 text-2xl font-semibold">{count}</p>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={runImport}
        disabled={running}
        className="mt-6 min-h-11 w-full rounded-lg bg-blue-400 px-5 text-sm font-medium text-black hover:bg-blue-300 disabled:opacity-50 sm:w-auto"
      >
        {running ? "Importing..." : "Import to my account"}
      </button>

      {log.length > 0 && (
        <ul
          role="status"
          className="mt-4 space-y-1 rounded-xl border border-slate-800 bg-slate-900 p-4 text-sm text-slate-300"
        >
          {log.map((line, index) => (
            <li key={index}>{line}</li>
          ))}
        </ul>
      )}

      <p className="mt-4 text-xs leading-relaxed text-slate-500">
        Safe to run more than once: items already imported are skipped. Plans,
        goals, milestones and certificates move in a later step.
      </p>
    </AppShell>
  );
}
