"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Trade } from "../store";

const field =
  "mt-1 block min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-400/20";

const MAX_IMAGE_SIZE = 700_000;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

export default function CloseTradeForm({
  trade,
  onSave,
  onClose,
}: {
  trade: Trade;
  onSave: (exitPrice: number, pnl: number, afterScreenshot?: string) => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const readerRef = useRef<FileReader | null>(null);

  const [exitPrice, setExitPrice] = useState("");
  const [pnl, setPnl] = useState("");
  const [afterScreenshot, setAfterScreenshot] = useState("");
  const [imageError, setImageError] = useState("");
  const [formError, setFormError] = useState("");
  const [reading, setReading] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    if (dialog && !dialog.open) dialog.showModal();

    return () => {
      document.body.style.overflow = previousOverflow;
      if (dialog?.open) dialog.close();

      const reader = readerRef.current;
      readerRef.current = null;
      if (reader && reader.readyState === FileReader.LOADING) reader.abort();
    };
  }, []);

  function handleImage(file: File | null) {
    const previous = readerRef.current;
    readerRef.current = null;
    if (previous && previous.readyState === FileReader.LOADING)
      previous.abort();

    setAfterScreenshot("");
    setImageError("");
    setReading(false);

    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      setImageError("Please select a JPG, PNG, or WebP image.");
      return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      setImageError("Image is too large. Please use one under 700KB.");
      return;
    }

    const reader = new FileReader();
    readerRef.current = reader;
    setReading(true);

    reader.onload = () => {
      if (readerRef.current !== reader) return;
      readerRef.current = null;
      setReading(false);

      if (typeof reader.result === "string") {
        setAfterScreenshot(reader.result);
      } else {
        setImageError("The image could not be read.");
      }
    };

    reader.onerror = () => {
      if (readerRef.current !== reader) return;
      readerRef.current = null;
      setReading(false);
      setImageError("The image could not be read. Please try another.");
    };

    reader.readAsDataURL(file);
  }

  function removeImage() {
    handleImage(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");

    if (reading || imageError) return;

    const price = Number(exitPrice);
    const result = Number(pnl);

    if (
      !exitPrice.trim() ||
      !pnl.trim() ||
      !Number.isFinite(price) ||
      price <= 0 ||
      !Number.isFinite(result)
    ) {
      setFormError("Enter a valid exit price and P&L.");
      return;
    }

    onSave(price, result, afterScreenshot || undefined);
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="close-trade-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 p-0 text-white shadow-2xl backdrop:bg-black/70"
    >
      <form onSubmit={handleSubmit} className="flex max-h-[90dvh] flex-col">
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-800 p-4 sm:px-6">
          <div className="min-w-0">
            <h2
              id="close-trade-title"
              className="wrap-break-word text-lg font-semibold sm:text-xl"
            >
              Close {trade.instrument}{" "}
              <span
                className={
                  trade.direction === "BUY"
                    ? "text-emerald-400"
                    : "text-red-400"
                }
              >
                {trade.direction}
              </span>
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Entry {trade.entryPrice} · Lot {trade.lotSize} ·{" "}
              {trade.accountName}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close form"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-blue-400"
          >
            ✕
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-6">
          <label className="block text-sm text-slate-300">
            Exit price
            <input
              type="number"
              inputMode="decimal"
              step="any"
              min="0.00000001"
              value={exitPrice}
              onChange={(event) => setExitPrice(event.target.value)}
              className={field}
              required
            />
          </label>

          <label className="block text-sm text-slate-300">
            Realized P&L in your account currency
            <input
              type="number"
              inputMode="decimal"
              step="any"
              value={pnl}
              onChange={(event) => setPnl(event.target.value)}
              placeholder="e.g. 100 or -50"
              className={field}
              required
            />
            <span className="mt-1 block text-xs text-slate-500">
              Use a minus sign for a loss. This updates the account balance.
            </span>
          </label>

          <section className="rounded-xl border border-slate-800 bg-slate-950 p-4">
            <label className="block text-sm text-slate-300">
              After-exit screenshot
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={reading}
                onChange={(event) =>
                  handleImage(event.target.files?.[0] ?? null)
                }
                className="mt-3 block w-full min-w-0 text-sm text-slate-400 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-400 file:px-3 file:py-3 file:text-sm file:font-medium file:text-black disabled:opacity-50"
              />
            </label>

            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              Optional. JPG, PNG, or WebP under 700KB.
            </p>

            {reading && (
              <p role="status" className="mt-3 text-sm text-blue-400">
                Loading image...
              </p>
            )}

            {imageError && (
              <p role="alert" className="mt-3 text-sm text-red-400">
                {imageError}
              </p>
            )}

            {afterScreenshot && (
              <img
                src={afterScreenshot}
                alt="After-exit screenshot preview"
                className="mt-3 max-h-56 w-full rounded-lg border border-slate-700 bg-slate-900 object-contain"
              />
            )}

            {(afterScreenshot || imageError) && (
              <button
                type="button"
                onClick={removeImage}
                className="mt-2 min-h-11 w-full rounded-lg text-sm text-red-400 hover:bg-red-400/10"
              >
                Remove screenshot
              </button>
            )}
          </section>
        </div>

        <footer className="shrink-0 space-y-3 border-t border-slate-800 bg-slate-900 p-4 sm:px-6">
          {formError && (
            <p role="alert" className="text-sm text-red-400">
              {formError}
            </p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 rounded-lg border border-slate-700 px-4 text-sm font-medium hover:bg-slate-800"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={reading || Boolean(imageError)}
              className="min-h-11 rounded-lg bg-blue-400 px-4 text-sm font-medium text-black hover:bg-blue-300 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {reading ? "Loading..." : "Close Trade"}
            </button>
          </div>
        </footer>
      </form>
    </dialog>
  );
}
