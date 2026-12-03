"use client";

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
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;

      if (!data.session) {
        router.replace("/login");
      } else {
        setCurrentUserId(data.session.user.id);
        setChecking(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        router.replace("/login");
      } else {
        setCurrentUserId(session.user.id);
        setChecking(false);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [router]);

  if (checking) {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-950 text-slate-400">
        Checking login...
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
