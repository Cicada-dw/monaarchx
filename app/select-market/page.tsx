"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { MARKETS, getMarket, saveMarket, type Market } from "../store";

const descriptions: Record<Market, string> = {
  Forex: "Currency pairs and gold, e.g. GBPUSD, EURUSD, XAUUSD",
  "Synthetic Indices": "Volatility 75, Boom 1000, Crash 500",
  Cryptocurrency: "BTC, ETH, SOL",
  Stocks: "AAPL, TSLA, NVDA",
  "Meme Coins": "DOGE, PEPE, BONK",
};

export default function SelectMarketPage() {
  const router = useRouter();
  const [current, setCurrent] = useState<Market | null>(null);

  useEffect(() => {
    setCurrent(getMarket());
  }, []);

  function choose(market: Market) {
    saveMarket(market);
    router.push("/dashboard");
  }

  return (
    <main className="grid min-h-screen place-items-center bg-slate-950 px-6 py-10 text-white">
      <div className="w-full max-w-3xl">
        <p className="text-sm uppercase tracking-[0.3em] text-blue-400">
          Monaarchx
        </p>
        <h1 className="mt-3 text-3xl font-semibold">
          What are you trading today?
        </h1>
        <p className="mt-2 text-slate-400">
          Each market has its own trades, trading plan and AI insights, so they
          never get mixed together. You can switch any time from the sidebar.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {MARKETS.map((market, index) => (
            <button
              key={market}
              onClick={() => choose(market)}
              style={{ animationDelay: `${index * 70}ms` }}
              className={`animate-fade-up rounded-xl border bg-slate-900 p-5 text-left transition-all duration-200 ease-out hover:border-blue-400/60 hover:shadow-lg hover:shadow-blue-400/5 active:scale-[0.98] active:brightness-95 focus:outline-none focus:ring-2 focus:ring-blue-400/50 ${
                current === market
                  ? "border-blue-400 ring-1 ring-blue-400/50"
                  : "border-slate-800"
              }`}
            >
              <h2 className="font-semibold">{market}</h2>
              <p className="mt-1 text-sm text-slate-400">
                {descriptions[market]}
              </p>
              {current === market && (
                <p className="mt-3 text-xs text-blue-400">Currently selected</p>
              )}
            </button>
          ))}
        </div>
      </div>
    </main>
  );
}
