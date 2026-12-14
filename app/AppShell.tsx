"use client";

import type { Session } from "@supabase/supabase-js";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import gsap from "gsap";
import { useRouter } from "next/navigation";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";
import ThreeBackdrop from "./ThreeBackdrop";
import { supabase } from "./lib/supabase";
import { setCurrentUserId, userGet } from "./userStorage";

export default function AppShell({
  title,
  children,
  showTitle = false,
}: {
  title: string;
  children?: ReactNode;
  showTitle?: boolean;
}) {
  const router = useRouter();
    const [status, setStatus] = useState<"checking" | "ready" | "error">("checking");
    const [errorMessage, setErrorMessage] = useState("");
      const [retryKey, setRetryKey] = useState(0);
  const [collapsed, setCollapsed] = useState(false);
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const applyPrefs = () => {
      const raw = userGet("settings_prefs");
      if (!raw) return;
      try {
        const prefs = JSON.parse(raw) as {
          sidebarCollapsed?: boolean;
          density?: string;
        };
        setCollapsed(Boolean(prefs.sidebarCollapsed));
        document.documentElement.classList.toggle(
          "compact",
          prefs.density === "compact",
        );
      } catch {
        // Ignore malformed preferences.
      }
    };

    applyPrefs();
    window.addEventListener("monaarchx_prefs", applyPrefs);
    return () => window.removeEventListener("monaarchx_prefs", applyPrefs);
  }, []);

    useEffect(() => {
      setStatus("checking");
      setErrorMessage("");

      let active = true;
      let done = false;
      let retry: number | undefined;
      let timeout: number | undefined;

      const finish = (session: Session | null) => {
        if (!active || done) return;
        done = true;
        window.clearTimeout(retry);
        window.clearTimeout(timeout);
        if (!session) {
          router.replace("/login");
          return;
        }
        setCurrentUserId(session.user.id);
        setStatus("ready");
      };

      const check = async (attempt: number) => {
        if (!active || done) return;
        try {
          const result = (await Promise.race([
            supabase.auth.getSession().then(({ data, error }) => ({
              error,
              session: data.session,
            })),
            new Promise<null>((resolve) => {
              timeout = window.setTimeout(() => resolve(null), 5000);
            }),
          ])) as { error: Error | null; session: Session | null } | null;

          if (!active || done) return;
          if (result === null) {
            if (attempt < 2) {
              retry = window.setTimeout(() => void check(attempt + 1), 1500);
              return;
            }
            setStatus("error");
            setErrorMessage(
              "We couldn’t confirm your sign-in session. Check your connection and try again.",
            );
            return;
          }
          if (result.error) throw result.error;
          finish(result.session);
        } catch (problem) {
          if (!active || done) return;
          if (attempt < 2) {
            retry = window.setTimeout(() => void check(attempt + 1), 1500);
            return;
          }
          setStatus("error");
          setErrorMessage(
            problem instanceof Error
              ? problem.message
              : "We couldn’t confirm your sign-in session. Check your connection and try again.",
          );
        }
      };

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, session) => {
        finish(session);
      });

      void check(0);

      return () => {
        active = false;
        window.clearTimeout(retry);
        window.clearTimeout(timeout);
        subscription.unsubscribe();
      };
    }, [router, retryKey]);

    useLayoutEffect(() => {
      if (status !== "ready") return;

      const main = mainRef.current;
      if (!main) return;

      if (
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        return;
      }

      const context = gsap.context(() => {
        gsap.fromTo(
          main.children,
          { opacity: 0, y: 14 },
          {
            opacity: 1,
            y: 0,
            duration: 0.55,
            delay: 0.05,
            stagger: 0.06,
            ease: "power3.out",
          },
        );
      }, main);

      return () => context.revert();
    }, [status, title]);

    if (status === "checking") {
      return (
        <div className="grid min-h-screen place-items-center bg-slate-950 text-slate-400">
          Checking login...
        </div>
      );
    }

    if (status === "error") {
      return (
        <div className="grid min-h-screen place-items-center bg-slate-950 px-4 text-white">
          <div
            role="alert"
            className="w-full max-w-sm rounded-xl border border-red-500/30 bg-red-500/10 p-5 text-center"
          >
            <p className="text-sm font-semibold text-red-200">
              Couldn’t confirm your sign-in
            </p>
            <p className="mt-2 text-xs leading-relaxed text-red-200/70">
              {errorMessage}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => setRetryKey((key) => key + 1)}
                className="min-h-11 rounded-lg border border-red-400/40 bg-red-500/10 px-3 text-xs font-medium text-red-100 transition-colors hover:bg-red-500/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-300"
              >
                Retry
              </button>
              <Link
                href="/login"
                className="min-h-11 rounded-lg border border-slate-700 bg-slate-800/60 px-3 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-300"
              >
                Sign in
              </Link>
            </div>
          </div>
        </div>
      );
    }

  return (
    <div className="relative min-h-screen overflow-x-hidden text-white md:flex">
      <div className="pointer-events-none fixed inset-0 -z-10">
        <ThreeBackdrop />
        <div className="absolute inset-0 bg-[radial-gradient(70%_50%_at_50%_0%,rgba(37,99,235,0.18),transparent_70%)]" />
      </div>

      <Sidebar
        collapsed={collapsed}
        onToggleCollapsed={() => setCollapsed((value) => !value)}
      />

      <Topbar
        title={title}
        collapsed={collapsed}
        onToggleCollapsed={() => setCollapsed((value) => !value)}
      />

      <main
        ref={mainRef}
        className={`relative z-10 min-w-0 flex-1 px-4 pt-20 sm:px-6 md:pt-[88px] ${
          collapsed ? "md:pl-[72px]" : "md:pl-[250px]"
        } md:pr-8`}
      >
        <div className="mb-4 h-px w-full bg-gradient-to-r from-transparent via-blue-400/40 to-transparent" />
        {showTitle && (
          <h1 className="mx-display wrap-break-word text-2xl font-semibold sm:text-3xl">
            {title}
          </h1>
        )}
        <div className="mx-auto w-full max-w-[1600px] space-y-3 pb-8">
          {children}
        </div>
      </main>
    </div>
  );
}
