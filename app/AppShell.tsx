"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "./Sidebar";
import { supabase } from "./lib/supabase";
import { setCurrentUserId } from "./userStorage";

export default function AppShell({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  const router = useRouter();
    const [status, setStatus] = useState<"checking" | "ready" | "error">("checking");
    const [errorMessage, setErrorMessage] = useState("");
    const [retryKey, setRetryKey] = useState(0);

    useEffect(() => {
      let active = true;
      setStatus("checking");
      setErrorMessage("");

      const timeout = window.setTimeout(() => {
        if (!active) return;
        setStatus("error");
        setErrorMessage(
          "We couldn’t confirm your sign-in session. Check your connection and try again.",
        );
      }, 8000);

      async function checkSession() {
        try {
          const { data, error: sessionError } = await supabase.auth.getSession();
          if (!active) return;
          if (sessionError) throw sessionError;
          if (!data.session) {
            router.replace("/login");
            return;
          }
          setCurrentUserId(data.session.user.id);
          setStatus("ready");
        } catch (error) {
          if (!active) return;
          setStatus("error");
          setErrorMessage(
            error instanceof Error
              ? error.message
              : "Could not confirm your sign-in session.",
          );
        }
      }

      void checkSession();

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, session) => {
        if (!session) {
          router.replace("/login");
          return;
        }
        setCurrentUserId(session.user.id);
        setStatus("ready");
      });

      return () => {
        active = false;
        window.clearTimeout(timeout);
        subscription.unsubscribe();
      };
    }, [router, retryKey]);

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
    <div className="min-h-screen bg-slate-950 text-white md:flex">
      <Sidebar />

      <main className="min-w-0 flex-1 p-4 sm:p-6 md:p-8">
        <h1 className="wrap-break-word text-2xl font-semibold sm:text-3xl">
          {title}
        </h1>
        {children}
      </main>
    </div>
  );
}
