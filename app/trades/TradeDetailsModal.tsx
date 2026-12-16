"use client";

import { useEffect, useRef, useState } from "react";
import type { Trade } from "../store";
import { getScreenshotUrl } from "../lib/supabaseData";

function Row({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-slate-800 py-2.5 text-sm">
      <span className="shrink-0 text-slate-400">{label}</span>
      <span className="min-w-0 break-all text-right font-medium text-white">
        {value}
      </span>
    </div>
  );
}

export default function TradeDetailsModal({
  trade,
  onClose,
}: {
  trade: Trade;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [viewingImage, setViewingImage] = useState<string | null>(null);
  const [beforeUrls, setBeforeUrls] = useState<string[]>([]);
  const [afterUrls, setAfterUrls] = useState<string[]>([]);

  useEffect(() => {
    const dialog = dialogRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      document.body.style.overflow = previousOverflow;
      if (dialog?.open) dialog.close();
    };
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      const before = trade.screenshots?.before ?? [];
      const after = trade.screenshots?.after ?? [];

      const beforeResolved = await Promise.all(
        before.map((path) => getScreenshotUrl(path)),
      );
      if (active) setBeforeUrls(beforeResolved);

      const afterResolved = await Promise.all(
        after.map((path) => getScreenshotUrl(path)),
      );
      if (active) setAfterUrls(afterResolved);
    }
    load();
    return () => {
      active = false;
    };
  }, [trade.id, trade.screenshots?.before, trade.screenshots?.after]);

  const screenshotGroups = [
    { label: "Before entry", images: beforeUrls },
    { label: "After exit", images: afterUrls },
  ];

  const pnlText =
    trade.pnl === null
      ? trade.status === "Open"
        ? "Open"
        : "—"
      : `${trade.pnl >= 0 ? "+" : ""}${trade.pnl.toLocaleString("en-US", { maximumFractionDigits: 8 })}`;

  const pnlColor =
    trade.pnl === null
      ? "text-slate-300"
      : trade.pnl >= 0
        ? "text-emerald-400"
        : "text-red-400";

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="trade-details-title"
      onCancel={(event) => {
        event.preventDefault();
        if (viewingImage) setViewingImage(null);
        else onClose();
      }}
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 p-0 text-white shadow-2xl backdrop:bg-black/70"
    >
      <div className="flex max-h-[90dvh] flex-col">
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-800 p-4 sm:px-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="trade-details-title"
                className="wrap-break-word text-lg font-semibold sm:text-xl"
              >
                {trade.instrument}
              </h2>
              <span
                className={`rounded px-2 py-0.5 text-xs font-medium ${trade.direction === "BUY" ? "bg-emerald-400/10 text-emerald-400" : "bg-red-400/10 text-red-400"}`}
              >
                {trade.direction}
              </span>
              <span className="rounded bg-blue-400/10 px-2 py-0.5 text-xs text-blue-400">
                {trade.assetClass || "Forex"}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${trade.status === "Open" ? "bg-blue-400/10 text-blue-400" : "bg-slate-800 text-slate-300"}`}
              >
                {trade.status}
              </span>
            </div>
            <p className="mt-1 wrap-break-word text-xs text-slate-400">
              {trade.accountName} · {trade.date}
              {trade.exitDate ? ` → ${trade.exitDate}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close trade details"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800"
          >
            ✕
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">
          <div className="rounded-xl bg-slate-950 p-4">
            <p className="text-xs text-slate-400">P&L (account currency)</p>
            <p className={`mt-1 break-all text-2xl font-semibold ${pnlColor}`}>
              {pnlText}
            </p>
          </div>

          <div className="mt-4">
            <Row label="Entry price" value={trade.entryPrice} />
            <Row label="Exit price" value={trade.exitPrice ?? "—"} />
            <Row label="Stop loss" value={trade.stopLoss} />
            <Row label="Take profit" value={trade.takeProfit} />
            <Row label="Lot size" value={trade.lotSize} />
            <Row
              label="Risk amount"
              value={
                trade.riskAmount != null
                  ? trade.riskAmount.toFixed(2)
                  : "—"
              }
            />
            <Row label="Risk %" value={`${trade.riskPct}%`} />
            <Row label="Entry time" value={trade.entryTime || "—"} />
            <Row
              label="Timeframe (chart interval)"
              value={trade.timeframe || "—"}
            />
            <Row label="Session" value={trade.session || "—"} />
            <Row label="Setup" value={trade.setup || "—"} />
            <Row
              label="Trading plan"
              value={trade.compliant ? "Followed" : "Broken"}
            />
          </div>

          <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950 p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-blue-400">
              Trade notes
            </h3>
            <dl className="mt-3 space-y-3 text-sm">
              <div>
                <dt className="text-xs text-slate-500">
                  Psychological state
                </dt>
                <dd className="mt-1 text-white">{trade.psychology || "—"}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Mistakes made</dt>
                <dd className="mt-1 whitespace-pre-wrap text-slate-300">
                  {trade.mistakes || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Trade explanation</dt>
                <dd className="mt-1 whitespace-pre-wrap text-slate-300">
                  {trade.explanation || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Lesson / what I learned</dt>
                <dd className="mt-1 whitespace-pre-wrap text-slate-300">
                  {trade.lessons || "—"}
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-6 space-y-5">
            {screenshotGroups.map((group) => (
            <section key={group.label}>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-blue-400">
                {group.label}
              </h3>
              {group.images.length > 0 ? (
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {group.images.map((url, index) => (
                    <button
                      key={`${group.label}-${index}`}
                      type="button"
                      onClick={() => setViewingImage(url)}
                      title="View full size"
                      className="overflow-hidden rounded-lg border border-slate-800 hover:border-blue-400/60"
                    >
                      <img
                        src={url}
                        alt={`${trade.instrument} ${group.label} screenshot ${index + 1}`}
                        className="max-h-56 w-full bg-slate-950 object-contain"
                      />
                    </button>
                  ))}
                </div>
              ) : (
                <p className="mt-2 rounded-lg border border-dashed border-slate-700 p-4 text-sm text-slate-500">
                  No screenshot attached.
                </p>
              )}
            </section>
          ))}
          </div>
        </div>

        <footer className="shrink-0 border-t border-slate-800 bg-slate-900 p-4 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 w-full rounded-lg bg-slate-800 px-4 text-sm font-medium hover:bg-slate-700"
          >
            Close
          </button>
        </footer>
      </div>

      {viewingImage && (
        <div
          className="fixed inset-0 z-10 grid place-items-center bg-black/90 p-4"
          onClick={() => setViewingImage(null)}
        >
          <button
            type="button"
            onClick={() => setViewingImage(null)}
            aria-label="Close full-size screenshot"
            className="absolute right-4 top-4 min-h-11 rounded-lg bg-slate-800 px-4 text-sm text-white hover:bg-slate-700"
          >
            ✕ Close
          </button>
          <img
            src={viewingImage}
            alt="Trade screenshot, full size"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90dvh] max-w-full rounded-lg border border-slate-700 object-contain"
          />
        </div>
      )}
    </dialog>
  );
}
