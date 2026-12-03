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
      className="mb-6 block rounded-lg border border-slate-700 px-3 py-2 hover:bg-slate-800"
    >
      <p className="text-xs text-slate-500">Market</p>
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-blue-400">
          {market ?? "Choose a market"}
        </span>
        <span className="text-xs text-slate-500">Switch</span>
      </div>
    </Link>
  );
}
