"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getMarket, type Market } from "./store";

export default function MarketSwitch() {
  const [market, setMarket] = useState<Market | null>(null);

  useEffect(() => {
    setMarket(getMarket());
  }, []);

  return (
    <Link
      href="/select-market"
      aria-label={`Switch market${market ? ` (current: ${market})` : ""}`}
      className="group mb-6 block rounded-2xl border border-[#1E2B45] bg-gradient-to-r from-[#101A30] to-[#14213A] p-1.5 shadow-[0_18px_40px_-28px_rgba(37,131,245,.75)] transition-all duration-200 hover:-translate-y-px hover:border-blue-400/40 hover:shadow-[0_22px_50px_-24px_rgba(37,131,245,.9)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B1220] active:translate-y-0 active:scale-[0.995]"
    >
      <div className="flex items-center gap-3 rounded-lg px-1.5 py-1.5 transition-colors duration-200 group-hover:bg-white/[0.03]">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-blue-400/20 bg-blue-500/10 text-blue-300">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3 17l5-5 4 3 5-6 4 3" />
            <path d="M14 9h4v4" />
          </svg>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-slate-500">
            Market
          </p>
          <p className="truncate text-sm font-semibold text-white">
            {market ?? "Choose a market"}
          </p>
        </div>
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-500 transition-all duration-200 group-hover:bg-white/5 group-hover:text-blue-300 group-hover:translate-x-0.5">
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m9 6 6 6-6 6" />
          </svg>
        </span>
      </div>
    </Link>
  );
}
