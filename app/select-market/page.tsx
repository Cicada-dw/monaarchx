"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { MARKETS, getMarket, saveMarket, type Market } from "../store";

const descriptions: Record<Market, string> = {
  Forex: "Currency pairs and gold — GBPUSD, EURUSD, XAUUSD.",
  "Synthetic Indices": "Volatility 75, Boom 1000, Crash 500, running 24/7.",
  Cryptocurrency: "BTC, ETH, SOL and major alts around session opens.",
  Stocks: "Large-cap shares and ETFs across the US and European sessions.",
  "Meme coins": "High-volatility community tokens — small size only.",
};

const meta: Record<Market, string> = {
  Forex: "FX & gold",
  "Synthetic Indices": "24/7 indices",
  Cryptocurrency: "Major coins",
  Stocks: "Shares & ETFs",
  "Meme coins": "High-risk tokens",
};

function ForexIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3c2.5 2.5 3.8 5.6 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.6-3.8-9S9.5 5.5 12 3Z" />
    </svg>
  );
}

function SyntheticIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 18h4l3-6 3 4 3-7 3 5h3" />
      <path d="M4 21h16" />
    </svg>
  );
}

function CryptoIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m12 3 8 4.5-8 4.5-8-4.5L12 3Z" />
      <path d="m4 12 8 4.5 8-4.5" />
      <path d="m4 16.5 8 4.5 8-4.5" />
    </svg>
  );
}

function StocksIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 19V5" />
      <path d="M4 19h16" />
      <path d="M8 16v-4" />
      <path d="M12 16V7" />
      <path d="M16 16v-6" />
      <path d="M20 16V10" />
    </svg>
  );
}

function MemeIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3c4 0 7 3 7 7 0 5-7 11-7 11s-7-6-7-11c0-4 3-7 7-7Z" />
      <path d="M9.5 12h.01" />
      <path d="M14.5 12h.01" />
      <path d="M9 15.5c1 1.5 2 2 3 2s2-.5 3-2" />
    </svg>
  );
}

const icons: Record<Market, ReactNode> = {
  Forex: <ForexIcon />,
  "Synthetic Indices": <SyntheticIcon />,
  Cryptocurrency: <CryptoIcon />,
  Stocks: <StocksIcon />,
  "Meme coins": <MemeIcon />,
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
    <main className="mx-market-page">
      <div className="mx-market-wrap">
        <header className="mx-market-top">
          <div className="mx-market-brand">
            <span className="mx-market-mark text-blue-400">
              <svg
                viewBox="0 0 32 32"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M3 27h7v-7h7v-7h7V6" />
                <path d="M20 6h6v6" stroke="rgba(255,255,255,.28)" />
              </svg>
            </span>
            <span className="mx-market-word">MONAARCHX</span>
          </div>

          <div className="mx-market-top-actions">
            {current ? (
              <Link href="/dashboard" className="mx-btn mx-btn-ghost mx-btn-sm">
                Back to dashboard
              </Link>
            ) : (
              <span className="text-xs text-[var(--mx-fg-3)]">
                No market selected
              </span>
            )}
          </div>
        </header>

        <div className="mt-12">
          <p className="mx-market-eyebrow">Switch market</p>
          <h1 className="mx-market-title">Choose your market</h1>
          <p className="mx-market-sub">
            Forex, synthetic indices, crypto, stocks and meme coins each keep their
            own trades, plan and insights. Switching markets won&apos;t mix them
            together.
          </p>
        </div>

        <div className="mx-market-grid">
          {MARKETS.map((market, index) => {
            const isCurrent = current === market;
            const accent =
              market === "Forex"
                ? "forex"
                : market === "Synthetic Indices"
                  ? "synthetic"
                  : market === "Cryptocurrency"
                    ? "crypto"
                    : market === "Stocks"
                      ? "stocks"
                      : "meme";

            return (
              <button
                key={market}
                type="button"
                onClick={() => choose(market)}
                data-current={isCurrent ? "true" : undefined}
                style={{ animationDelay: `${index * 70}ms` }}
                className={`mx-market-card animate-fade-up mx-market-card--${accent}`}
              >
                <div className="mx-market-head">
                  <span className="mx-market-icon">{icons[market]}</span>
                  <h2 className="mx-market-name">{market}</h2>
                </div>

                <p className="mx-market-desc">{descriptions[market]}</p>

                <div className="mx-market-foot">
                  <span className={isCurrent ? "mx-market-selected" : undefined}>
                    {isCurrent ? "Currently selected" : meta[market]}
                  </span>
                  <span className="mx-market-arrow">→</span>
                </div>
              </button>
            );
          })}
        </div>

        <p className="mx-market-note">
          You can switch any time from the sidebar. Each market keeps its own
          trades, plan and insights.
        </p>
      </div>
    </main>
  );
}
