"use client";

import { useRef, type ReactNode } from "react";
import Link from "next/link";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#2583F5] text-sm font-semibold text-white shadow-[0_0_24px_rgba(37,131,245,0.35)]">
        M
      </span>
      {!compact && (
        <span className="text-sm font-semibold tracking-tight text-white">
          Monaarchx
        </span>
      )}
    </span>
  );
}

function Arrow() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
    >
      <path d="M4 10h12M11 5l5 5-5 5" />
    </svg>
  );
}

function Check() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4"
    >
      <path d="m5 10 3 3 7-7" />
    </svg>
  );
}

function JournalIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M6 3.5h9l4 4v13H6z" />
      <path d="M14 3.5v4h4M9 12h6M9 16h4" />
    </svg>
  );
}

function PlanIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <path d="M8 9h8M8 13h5M8 17h3" />
    </svg>
  );
}

function ChartIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M4 19V5M4 19h16" />
      <path d="m7 15 3-4 3 2 4-6" />
    </svg>
  );
}

function InsightIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M12 3v4M12 17v4M3 12h4M17 12h4" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function AccountIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M4 6h16v12H4z" />
      <path d="M4 10h16M9 14v3M15 14v3" />
    </svg>
  );
}

function Preview() {
  return (
    <div className="relative mx-auto w-full max-w-xl lg:max-w-none">
      <div className="landing-glow -right-10 -top-10 h-72 w-72 bg-[#2583F5]/25" />

      <div className="relative landing-panel rounded-[28px] p-2.5 sm:p-3">
        <div className="overflow-hidden rounded-[22px] bg-[#070B18] ring-1 ring-white/10">
          <div className="flex items-center justify-between border-b border-white/10 px-3 py-2.5">
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-red-400/70" />
              <span className="h-2 w-2 rounded-full bg-amber-400/70" />
              <span className="h-2 w-2 rounded-full bg-emerald-400/70" />
            </div>
            <p className="truncate text-[10px] uppercase tracking-[0.18em] text-slate-500">
              trading-overview
            </p>
            <span className="rounded-full bg-emerald-400/10 px-2 py-0.5 text-[10px] font-medium text-emerald-400">
              Live demo
            </span>
          </div>

          <div className="space-y-3 p-3 sm:p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-slate-500">
                  Overview
                </p>
                <p className="mt-0.5 text-lg font-semibold leading-tight">
                  Trading Overview
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10px] text-slate-500">Forex</p>
                <p className="text-[11px] font-medium text-slate-300">
                  Dec 1–31, 2026
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                ["Net P&L", "+$4,250", "text-emerald-400"],
                ["Win rate", "72.4%", "text-white"],
                ["Trades", "124", "text-white"],
                ["Profit factor", "2.12", "text-white"],
              ].map(([label, value, color]) => (
                <div
                  key={label}
                  className="rounded-xl border border-white/10 bg-white/[0.035] p-2.5"
                >
                  <p className="text-[9px] uppercase tracking-wider text-slate-500">
                    {label}
                  </p>
                  <p className={`mt-1 text-sm font-semibold tabular-nums ${color}`}>
                    {value}
                  </p>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.025] p-3">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[11px] font-medium text-slate-300">
                  Equity curve
                </p>
                <div className="flex items-center gap-2 text-[10px] text-slate-500">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#55B4FF]" />
                  Equity
                </div>
              </div>

              <svg
                viewBox="0 0 420 130"
                className="mt-2 h-28 w-full sm:h-32"
                role="img"
                aria-label="Mock equity curve rising over the month"
              >
                <defs>
                  <linearGradient id="preview-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#55B4FF" stopOpacity="0.32" />
                    <stop offset="100%" stopColor="#55B4FF" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path
                  d="M0 105 C35 100 52 84 82 86 C112 88 128 64 160 66 C192 68 210 44 244 48 C276 52 294 30 330 34 C360 37 392 22 420 18 L420 130 L0 130 Z"
                  fill="url(#preview-fill)"
                />
                <path
                  d="M0 105 C35 100 52 84 82 86 C112 88 128 64 160 66 C192 68 210 44 244 48 C276 52 294 30 330 34 C360 37 392 22 420 18"
                  fill="none"
                  stroke="#55B4FF"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </svg>

              <div className="mt-1 flex items-center justify-between text-[9px] text-slate-600">
                <span>Dec 1</span>
                <span>Dec 8</span>
                <span>Dec 15</span>
                <span>Dec 22</span>
                <span>Dec 31</span>
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-[1.2fr_0.8fr]">
              <div className="rounded-xl border border-white/10 bg-white/[0.025] p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-medium text-slate-300">
                    Recent trades
                  </p>
                  <span className="text-[9px] text-slate-500">View all</span>
                </div>
                <div className="mt-2 space-y-2">
                  {[
                    ["EURUSD", "Buy", "+$320.50", "text-emerald-400"],
                    ["GBPUSD", "Sell", "+$180.00", "text-emerald-400"],
                    ["XAUUSD", "Sell", "-$95.00", "text-red-400"],
                  ].map(([instrument, direction, pnl, color]) => (
                    <div
                      key={instrument}
                      className="flex items-center justify-between gap-2 text-[11px]"
                    >
                      <span className="text-slate-400">
                        {instrument} · {direction}
                      </span>
                      <span className={`font-medium tabular-nums ${color}`}>
                        {pnl}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-white/[0.025] p-3">
                <p className="text-[11px] font-medium text-slate-300">
                  Payouts
                </p>
                <p className="mt-2 text-xl font-semibold tabular-nums">
                  $3,800
                </p>
                <p className="mt-1 text-[10px] text-emerald-400">
                  +27.1% vs last month
                </p>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full w-3/4 rounded-full bg-[#2583F5]" />
                </div>
                <p className="mt-2 text-[9px] text-slate-500">
                  75% of monthly target
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SectionHeading({
  eyebrow,
  title,
  body,
}: {
  eyebrow: string;
  title: string;
  body?: string;
}) {
  return (
    <div className="max-w-2xl">
      <p className="text-[11px] uppercase tracking-[0.24em] text-[#55B4FF]">
        {eyebrow}
      </p>
      <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
        {title}
      </h2>
      {body && <p className="mt-3 text-sm leading-relaxed text-slate-400">{body}</p>}
    </div>
  );
}

function FeatureCard({
  index,
  title,
  body,
  tag,
  children,
}: {
  index: string;
  title: string;
  body: string;
  tag: string;
  children: ReactNode;
}) {
  return (
    <div className="landing-panel group relative overflow-hidden rounded-2xl p-5 transition-colors duration-200 hover:border-[#55B4FF]/40">
      <div className="flex items-start justify-between gap-4">
        <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#2583F5]/10 text-[#55B4FF] ring-1 ring-inset ring-white/10">
          {children}
        </div>
        <span className="text-[11px] font-medium tabular-nums text-slate-600">
          {index}
        </span>
      </div>
      <h3 className="mt-4 text-base font-semibold text-white">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-slate-400">{body}</p>
      <p className="mt-4 inline-flex rounded-full border border-white/10 px-2 py-1 text-[10px] uppercase tracking-wider text-slate-500">
        {tag}
      </p>
    </div>
  );
}

export default function LandingPage() {
  const container = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

        tl.fromTo(
          ".hero-eyebrow",
          { y: 16, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.6 },
        )
          .fromTo(
            ".hero-word",
            { y: 36, opacity: 0 },
            { y: 0, opacity: 1, duration: 0.8, stagger: 0.06 },
            "-=0.3",
          )
          .fromTo(
            ".hero-copy",
            { y: 20, opacity: 0 },
            { y: 0, opacity: 1, duration: 0.7 },
            "-=0.4",
          )
          .fromTo(
            ".hero-button",
            { y: 20, opacity: 0 },
            { y: 0, opacity: 1, duration: 0.6, stagger: 0.12 },
            "-=0.4",
          )
          .fromTo(
            ".hero-preview",
            { y: 28, opacity: 0 },
            { y: 0, opacity: 1, duration: 0.9 },
            "-=0.6",
          );
      });

      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(
          ".hero-eyebrow, .hero-word, .hero-copy, .hero-button, .hero-preview",
          { opacity: 1 },
        );
      });
    },
    { scope: container },
  );

  return (
    <main
      ref={container}
      className="relative min-h-screen overflow-hidden bg-[#050B18] text-white"
    >
      <div className="pointer-events-none fixed inset-0">
        <div className="landing-glow left-1/2 top-[-18rem] h-[38rem] w-[38rem] -translate-x-1/2 bg-[#2583F5]/15" />
        <div className="landing-glow bottom-[-20rem] left-[-12rem] h-[34rem] w-[34rem] bg-[#55B4FF]/10" />
      </div>

      <header className="sticky top-0 z-50 border-b border-white/10 bg-[#050B18]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3 sm:px-8">
          <Link href="/" aria-label="Monaarchx home">
            <Logo />
          </Link>

          <nav className="hidden items-center gap-7 md:flex">
            <a
              href="#features"
              className="text-sm text-slate-400 transition-colors hover:text-white"
            >
              Features
            </a>
            <a
              href="#markets"
              className="text-sm text-slate-400 transition-colors hover:text-white"
            >
              Markets
            </a>
            <a
              href="#about"
              className="text-sm text-slate-400 transition-colors hover:text-white"
            >
              About
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="hidden rounded-lg px-3 py-2 text-sm text-slate-300 transition-colors hover:text-white sm:block"
            >
              Log in
            </Link>
            <Link
              href="/register"
              className="group inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#2583F5] px-3.5 text-sm font-medium text-white transition-colors hover:bg-[#3b8dff]"
            >
              Get Started
              <Arrow />
            </Link>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden">
        <div className="landing-grid absolute inset-0" />
        <div className="relative mx-auto max-w-7xl px-5 pb-20 pt-12 sm:px-8 lg:pb-28 lg:pt-20">
          <div className="grid items-center gap-12 lg:grid-cols-[1.02fr_0.98fr] lg:gap-16">
            <div className="max-w-xl">
              <p className="hero-eyebrow inline-flex items-center rounded-full border border-[#55B4FF]/25 bg-[#2583F5]/10 px-3 py-1 text-[11px] uppercase tracking-[0.2em] text-[#55B4FF] opacity-0">
                Trading management, built around your process
              </p>

              <h1 className="mt-5 text-4xl font-semibold leading-[1.04] tracking-tight sm:text-6xl">
                <span className="hero-word inline-block opacity-0">
                  Trade with a plan.
                </span>{" "}
                <span className="hero-word inline-block opacity-0 text-gradient">
                  Improve with evidence.
                </span>
              </h1>

              <p className="hero-copy mt-6 max-w-xl text-base leading-relaxed text-slate-400 opacity-0 sm:text-lg">
                Build your trading model, manage your trading plan, journal every
                trade, and discover what actually drives your performance.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href="/register"
                  className="hero-button group inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#2583F5] px-5 text-sm font-medium text-white shadow-[0_18px_40px_-22px_rgba(37,131,245,0.9)] transition-colors hover:bg-[#3b8dff] opacity-0"
                >
                  Create account
                  <Arrow />
                </Link>
                <Link
                  href="/login"
                  className="hero-button inline-flex min-h-12 items-center rounded-xl border border-white/15 px-5 text-sm font-medium text-slate-200 transition-colors hover:bg-white/5 opacity-0"
                >
                  Log in
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">
                <span>Forex</span>
                <span>Cryptocurrency</span>
                <span>Synthetic Indices</span>
                <span>Prop firms</span>
              </div>
            </div>

            <div className="hero-preview opacity-0">
              <Preview />
            </div>
          </div>
        </div>
      </section>

      <section
        id="markets"
        className="scroll-mt-24 border-y border-white/10 bg-white/[0.025]"
      >
        <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-[11px] uppercase tracking-[0.22em] text-slate-500">
              Built for how you trade
            </p>
            <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-4 lg:max-w-3xl">
              {[
                ["Forex", "FX, gold, and metals"],
                ["Cryptocurrency", "Major coins and pairs"],
                ["Synthetic Indices", "24/7 volatility markets"],
                ["Stocks", "Shares and ETFs"],
                ["Meme coins", "High-risk tokens"],
                ["Prop firms", "Challenges and funded"],
              ].map(([title, body]) => (
                <div
                  key={title}
                  className="rounded-xl border border-white/10 bg-[#070B18]/60 px-3 py-3"
                >
                  <p className="text-sm font-medium text-white">{title}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                    {body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="scroll-mt-24 py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <SectionHeading
              eyebrow="Core features"
              title="Everything in one trading workflow."
              body="Stop stitching together spreadsheets, screenshots, and notes. Monaarchx keeps your process in one place."
            />
            <p className="max-w-xs text-xs leading-relaxed text-slate-500">
              Built for traders who want evidence, not another black box.
            </p>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-3">
            <FeatureCard
              index="01"
              title="Trading Journal"
              body="Record trades, attach screenshots, document mistakes, and track execution."
              tag="Every trade"
            >
              <JournalIcon />
            </FeatureCard>
            <FeatureCard
              index="02"
              title="Account Management"
              body="Manage personal, demo, challenge, and funded accounts in one place."
              tag="All account types"
            >
              <AccountIcon />
            </FeatureCard>
            <FeatureCard
              index="03"
              title="Performance Intelligence"
              body="Identify recurring mistakes, measure consistency, and find your next improvement."
              tag="Evidence-based"
            >
              <ChartIcon />
            </FeatureCard>
          </div>
        </div>
      </section>

      <section id="about" className="scroll-mt-24 border-t border-white/10 bg-white/[0.015] py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <SectionHeading
            eyebrow="Platform"
            title="Everything you need to manage your trading."
            body="From model and plan to journal, backtests, analytics, and insights — one connected workspace."
          />

          <div className="mt-10 grid gap-4 md:grid-cols-2">
            <div className="landing-panel rounded-2xl p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#2583F5]/10 text-[#55B4FF] ring-1 ring-inset ring-white/10">
                  <PlanIcon />
                </div>
                <span className="text-[11px] text-slate-600">01</span>
              </div>
              <h3 className="mt-4 text-base font-semibold">Trading Model & Plan</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">
                Define your model, version your plan, and keep every rule in one
                place.
              </p>
              <div className="mt-4 space-y-2">
                {["Entry and exit rules", "Risk and position sizing", "Daily routine"].map(
                  (item) => (
                    <div
                      key={item}
                      className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.025] px-3 py-2 text-[11px] text-slate-400"
                    >
                      <span className="text-[#55B4FF]">
                        <Check />
                      </span>
                      {item}
                    </div>
                  ),
                )}
              </div>
            </div>

            <div className="landing-panel rounded-2xl p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#2583F5]/10 text-[#55B4FF] ring-1 ring-inset ring-white/10">
                  <JournalIcon />
                </div>
                <span className="text-[11px] text-slate-600">02</span>
              </div>
              <h3 className="mt-4 text-base font-semibold">
                Trade Journal & Backtesting
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">
                Capture what happened, why it happened, and what you would do
                differently.
              </p>
              <div className="mt-4 rounded-xl border border-white/10 bg-[#070B18]/70 p-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[11px] font-medium text-slate-300">
                    EURUSD · Buy
                  </p>
                  <span className="text-[11px] font-medium text-emerald-400">
                    +$320.50
                  </span>
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
                  “Followed the plan. Took the partial at 1R.”
                </p>
                <div className="mt-3 flex items-center gap-2">
                  <span className="rounded-md border border-white/10 px-2 py-1 text-[9px] uppercase tracking-wider text-slate-500">
                    Screenshot
                  </span>
                  <span className="rounded-md border border-white/10 px-2 py-1 text-[9px] uppercase tracking-wider text-slate-500">
                    Journal
                  </span>
                </div>
              </div>
            </div>

            <div className="landing-panel rounded-2xl p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#2583F5]/10 text-[#55B4FF] ring-1 ring-inset ring-white/10">
                  <ChartIcon />
                </div>
                <span className="text-[11px] text-slate-600">03</span>
              </div>
              <h3 className="mt-4 text-base font-semibold">
                Performance Analytics
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">
                See P&L, win rate, profit factor, and consistency by account and
                period.
              </p>
              <div className="mt-4 grid grid-cols-3 gap-2">
                {[
                  ["Win rate", "72.4%"],
                  ["P&L", "+$4.2k"],
                  ["Avg trade", "$34"],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="rounded-lg border border-white/10 bg-white/[0.025] p-3"
                  >
                    <p className="text-[9px] uppercase tracking-wider text-slate-500">
                      {label}
                    </p>
                    <p className="mt-1 text-sm font-semibold tabular-nums">
                      {value}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="landing-panel rounded-2xl p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#2583F5]/10 text-[#55B4FF] ring-1 ring-inset ring-white/10">
                  <InsightIcon />
                </div>
                <span className="text-[11px] text-slate-600">04</span>
              </div>
              <h3 className="mt-4 text-base font-semibold">AI Insights</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">
                Rule-based reviews that surface patterns and next actions.
              </p>
              <div className="mt-4 rounded-xl border border-[#55B4FF]/20 bg-[#2583F5]/10 p-3">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-[#55B4FF]/15 px-2 py-0.5 text-[9px] uppercase tracking-wider text-[#55B4FF]">
                    Watch
                  </span>
                  <p className="text-[11px] font-medium text-slate-200">
                    Revenge trading on 2 of 5 losses
                  </p>
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
                  Add a post-loss cooldown and review the next session.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Personal", "Your live accounts"],
              ["Demo", "Practice without risk"],
              ["Challenge", "Phase rules and progress"],
              ["Funded", "Post-evaluation balances"],
            ].map(([title, body]) => (
              <div
                key={title}
                className="rounded-xl border border-white/10 bg-[#070B18]/60 px-4 py-4"
              >
                <p className="text-sm font-medium text-white">{title}</p>
                <p className="mt-1 text-xs text-slate-500">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="pb-20 pt-4 sm:pb-28">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <div className="landing-panel relative overflow-hidden rounded-3xl px-6 py-12 text-center sm:px-12">
            <div className="landing-glow left-1/2 top-0 h-64 w-[38rem] -translate-x-1/2 -translate-y-1/2 bg-[#2583F5]/20" />
            <div className="relative">
              <p className="text-[11px] uppercase tracking-[0.24em] text-[#55B4FF]">
                Ready when you are
              </p>
              <h2 className="mx-auto mt-3 max-w-2xl text-2xl font-semibold tracking-tight sm:text-4xl">
                Ready to take control of your trading?
              </h2>
              <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-slate-400 sm:text-base">
                Create your account and turn your trading activity into a clear
                record of what works.
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href="/register"
                  className="group inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#2583F5] px-5 text-sm font-medium text-white transition-colors hover:bg-[#3b8dff]"
                >
                  Create account
                  <Arrow />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex min-h-12 items-center rounded-xl border border-white/15 px-5 text-sm font-medium text-slate-200 transition-colors hover:bg-white/5"
                >
                  Log in
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/10 bg-[#050B18]">
        <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
            <div className="max-w-sm">
              <Logo />
              <p className="mt-3 text-xs leading-relaxed text-slate-500">
                Trading management, built around your process.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-8 text-xs text-slate-500 sm:grid-cols-3">
              <div>
                <p className="font-medium text-slate-300">Product</p>
                <ul className="mt-3 space-y-2">
                  <li>
                    <a href="#features" className="hover:text-white">
                      Features
                    </a>
                  </li>
                  <li>
                    <a href="#markets" className="hover:text-white">
                      Markets
                    </a>
                  </li>
                  <li>
                    <a href="#about" className="hover:text-white">
                      Platform
                    </a>
                  </li>
                </ul>
              </div>
              <div>
                <p className="font-medium text-slate-300">Account</p>
                <ul className="mt-3 space-y-2">
                  <li>
                    <Link href="/login" className="hover:text-white">
                      Log in
                    </Link>
                  </li>
                  <li>
                    <Link href="/register" className="hover:text-white">
                      Create account
                    </Link>
                  </li>
                </ul>
              </div>
              <div>
                <p className="font-medium text-slate-300">Legal</p>
                <ul className="mt-3 space-y-2">
                  <li>
                    <a href="#" className="hover:text-white">
                      Privacy
                    </a>
                  </li>
                  <li>
                    <a href="#" className="hover:text-white">
                      Terms
                    </a>
                  </li>
                </ul>
              </div>
            </div>
          </div>
          <div className="mt-8 border-t border-white/10 pt-5 text-[11px] text-slate-600">
            © 2026 Monaarchx. Built for trading process and
            review.
          </div>
        </div>
      </footer>
    </main>
  );
}