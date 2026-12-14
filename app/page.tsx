"use client";

import { useRef } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import LandingPage from "./landing-page";

gsap.registerPlugin(useGSAP);

const ThreeBackdrop = dynamic(() => import("./ThreeBackdrop"), {
  ssr: false,
});

const headline = "Trading management, built around your process.".split(" ");

function OldHome() {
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
          );
      });

      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(".hero-eyebrow, .hero-word, .hero-copy, .hero-button", {
          opacity: 1,
        });
      });
    },
    { scope: container },
  );

  return (
    <main
      ref={container}
      className="relative min-h-screen overflow-hidden bg-slate-950 text-white"
    >
      <ThreeBackdrop />

      {/* Keeps the text readable over the animation */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/60 to-transparent"
      />

      <div className="relative z-10 mx-auto grid w-full max-w-6xl flex-col justify-center gap-12 px-6 py-16 lg:grid-cols-[1.05fr_0.95fr] lg:py-24">
        <div className="max-w-xl">
          <p className="hero-eyebrow text-sm uppercase tracking-[0.3em] text-blue-400 opacity-0">
            Monaarchx
          </p>

          <h1 className="mt-4 text-4xl font-semibold sm:text-5xl">
            {headline.map((word, index) => (
              <span key={index}>
                <span className="hero-word inline-block opacity-0">
                  {word}
                </span>{" "}
              </span>
            ))}
          </h1>

          <p className="hero-copy mt-6 max-w-xl text-lg text-slate-400 opacity-0">
            Record trades, review your journal, and measure whether your plan is
            actually improving.
          </p>

          <div className="mt-10 flex flex-wrap gap-4">
            <Link
              href="/register"
              className="hero-button min-h-12 rounded-lg bg-blue-400 px-5 py-3 font-medium text-black opacity-0 transition hover:bg-blue-300"
            >
              Create account
            </Link>

            <Link
              href="/login"
              className="hero-button min-h-12 rounded-lg border border-slate-700 px-5 py-3 text-slate-200 opacity-0 transition hover:bg-slate-800"
            >
              Log in
            </Link>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">
            <span>Prop-firm ready</span>
            <span>Forex · Synthetic · Crypto · Stocks</span>
            <span>Your data stays private</span>
          </div>
        </div>

        <div className="lg:justify-self-end">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 shadow-2xl backdrop-blur">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-slate-500">
                  Today’s P&L
                </p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">
                  +$1,284
                </p>
              </div>
              <span className="rounded-full bg-emerald-400/10 px-2 py-1 text-[11px] font-medium text-emerald-400">
                +4.2% this week
              </span>
            </div>

            <svg
              viewBox="0 0 320 100"
              className="mt-4 h-28 w-full"
              role="img"
              aria-label="Example equity curve rising over the week"
            >
              <defs>
                <linearGradient id="home-preview-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#60a5fa" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#60a5fa" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M0 82 C35 78 48 64 78 66 C108 68 120 48 150 50 C180 52 196 30 226 34 C252 37 282 24 320 18 L320 100 L0 100 Z"
                fill="url(#home-preview-fill)"
              />
              <path
                d="M0 82 C35 78 48 64 78 66 C108 68 120 48 150 50 C180 52 196 30 226 34 C252 37 282 24 320 18"
                fill="none"
                stroke="#60a5fa"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>

            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="text-base font-semibold tabular-nums">12</p>
                <p className="text-[11px] text-slate-500">Trades</p>
              </div>
              <div>
                <p className="text-base font-semibold tabular-nums">68%</p>
                <p className="text-[11px] text-slate-500">Win rate</p>
              </div>
              <div>
                <p className="text-base font-semibold tabular-nums">1.8</p>
                <p className="text-[11px] text-slate-500">Profit factor</p>
              </div>
            </div>

            <div className="mt-4 rounded-xl bg-slate-950/60 p-3">
              <p className="text-[11px] uppercase tracking-wider text-slate-500">
                Journal note
              </p>
              <p className="mt-1 text-sm text-slate-300">
                “Took the plan, skipped the revenge trade.”
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3 lg:col-span-2">
          {[
            {
              title: "Journal every trade",
              body: "Notes, screenshots, and mistakes in one structured entry.",
            },
            {
              title: "Track prop-firm rules",
              body: "Challenges, drawdowns, and payout timing in one view.",
            },
            {
              title: "See what improves",
              body: "Rule-based insights that point to your next process change.",
            },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-xl border border-slate-800 bg-slate-900/50 p-4"
            >
              <p className="text-sm font-medium text-white">{item.title}</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                {item.body}
              </p>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}

export default function Home() {
  return <LandingPage />;
}
