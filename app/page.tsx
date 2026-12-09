"use client";

import { useRef } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

const ThreeBackdrop = dynamic(() => import("./ThreeBackdrop"), {
  ssr: false,
});

const headline = "Trading management, built around your process.".split(" ");

export default function Home() {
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

      <div className="relative z-10 mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-6">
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
            className="hero-button min-h-11 rounded-lg bg-blue-400 px-5 py-3 font-medium text-black opacity-0 transition hover:bg-blue-300"
          >
            Create account
          </Link>

          <Link
            href="/login"
            className="hero-button min-h-11 rounded-lg border border-slate-700 px-5 py-3 text-slate-200 opacity-0 transition hover:bg-slate-800"
          >
            Log in
          </Link>
        </div>
      </div>
    </main>
  );
}
