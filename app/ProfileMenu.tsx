"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "./lib/supabase";
import { fetchProfile } from "./lib/supabaseData";

export default function ProfileMenu() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("Trader");
  const [style, setStyle] = useState("");
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    let active = true;

    fetchProfile()
      .then((p) => {
        if (!active) return;
        setName(p.name || "Trader");
        setStyle(p.tradingStyle ?? "");
      })
      .catch(() => {
        // Fall back to the menu default if the profile cannot be loaded.
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleSignOut() {
    setSigningOut(true);
    await supabase.auth.signOut();
    setOpen(false);
    router.replace("/login");
  }

  const initials = name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="relative border-t border-slate-800 pt-3">
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-slate-800"
      >
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-blue-400/20 font-semibold text-blue-400">
          {initials}
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-white">{name}</p>
          <p className="truncate text-xs text-slate-500">{style || "Trader"}</p>
        </div>
        <span className="ml-auto text-xs text-slate-500">
          {open ? "▴" : "▾"}
        </span>
      </button>

      {open && (
        <>
          <button
            aria-label="Close profile menu"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-10 cursor-default"
          />
          <div className="absolute bottom-full left-0 z-20 mb-2 w-full rounded-lg border border-slate-700 bg-slate-900 p-1 shadow-xl">
            <Link
              href="/profile"
              onClick={() => setOpen(false)}
              className="block rounded-lg px-3 py-2 text-sm text-slate-200 hover:bg-slate-800"
            >
              Profile
            </Link>
            <Link
              href="/settings"
              onClick={() => setOpen(false)}
              className="block rounded-lg px-3 py-2 text-sm text-slate-200 hover:bg-slate-800"
            >
              Settings
            </Link>
            <Link
              href="/help"
              onClick={() => setOpen(false)}
              className="block rounded-lg px-3 py-2 text-sm text-slate-200 hover:bg-slate-800"
            >
              Help
            </Link>
            <div className="my-1 border-t border-slate-800" />
            <button
              onClick={handleSignOut}
              disabled={signingOut}
              className="block w-full rounded-lg px-3 py-2 text-left text-sm text-red-400 hover:bg-slate-800 disabled:opacity-50"
            >
              {signingOut ? "Signing out..." : "Sign out"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
