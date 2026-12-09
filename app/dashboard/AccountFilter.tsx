"use client";

import { useEffect, useRef, useState } from "react";
import type { Account } from "../store";

export default function AccountFilter({
  accounts,
  value,
  onChange,
}: {
  accounts: Account[];
  value: string;
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const current = accounts.find((account) => account.id === value);

  useEffect(() => {
    if (!open) return;

    const onMouseDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const filtered = accounts.filter((account) => {
    const search = query.trim().toLowerCase();
    if (!search) return true;
    return `${account.name} ${account.number} ${account.broker}`
      .toLowerCase()
      .includes(search);
  });

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((isOpen) => !isOpen)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="flex max-w-[260px] items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white transition-colors hover:bg-white/10"
      >
        <span className="truncate">
          {current
            ? `${current.name} · MT5 · ${current.number}`
            : "Select account"}
        </span>
        <svg
          className="h-4 w-4 shrink-0 text-white/40"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div className="absolute left-0 z-40 mt-2 w-72 rounded-xl border border-white/10 bg-slate-900 p-2 shadow-2xl">
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search accounts..."
            className="mb-2 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-white/30 outline-none focus:border-blue-400/50"
          />

          <p className="px-2 py-1 text-[10px] font-semibold tracking-wider text-white/40 uppercase">
            ACTIVE
          </p>

          <div className="max-h-72 overflow-y-auto">
            {filtered.length === 0 ? (
              <p className="px-2 py-3 text-sm text-white/40">
                No accounts found.
              </p>
            ) : (
              filtered.map((account) => {
                const active = account.id === value;
                return (
                  <button
                    key={account.id}
                    type="button"
                    onClick={() => {
                      onChange(account.id);
                      setOpen(false);
                      setQuery("");
                    }}
                    className={`flex w-full flex-col items-start rounded-lg px-3 py-2 text-left transition-colors hover:bg-white/10 ${
                      active ? "bg-blue-500/20 text-white" : "text-white"
                    }`}
                  >
                    <span className="text-sm font-medium">{account.name}</span>
                    <span className="text-xs text-white/40">
                      MT5 · {account.number}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}