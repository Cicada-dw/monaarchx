"use client";

import { useEffect, useState, type MouseEvent } from "react";
import Link from "next/link";
import MarketSwitch from "./MarketSwitch";
import ProfileMenu from "./ProfileMenu";

const navItems = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "Journal", href: "/journal" },
  { label: "Trading Plan", href: "/trading-plan" },
  { label: "Trades", href: "/trades" },
  { label: "Analytics", href: "/analytics" },
  { label: "Calendar", href: "/calendar" },
  { label: "Achievements", href: "/achievements" },
];

export default function Sidebar() {
  // Only used on small screens, where the sidebar becomes a pop-over menu.
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;

    const desktop = window.matchMedia("(min-width: 48rem)");
    const closeMenu = () => setOpen(false);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeMenu();
    };

    // Stop the page behind the menu from scrolling while it is open.
    document.body.style.overflow = "hidden";
    desktop.addEventListener("change", closeMenu);
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = "";
      desktop.removeEventListener("change", closeMenu);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  // Close the menu after any link inside it is tapped.
  function closeOnLinkClick(event: MouseEvent<HTMLElement>) {
    if ((event.target as HTMLElement).closest("a")) setOpen(false);
  }

  return (
    <>
      {/* Top bar: phones and small tablets only */}
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-slate-800 bg-slate-900 px-4 py-2 md:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          aria-expanded={open}
          className="grid h-10 w-10 place-items-center rounded-lg border border-slate-700 text-slate-200 hover:bg-slate-800"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>

        <Link href="/dashboard" className="text-lg font-semibold text-blue-400">
          Monaarchx
        </Link>
      </header>

      {/* Dark background behind the open menu */}
      {open && (
        <button
          type="button"
          aria-label="Close menu"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-40 bg-black/60 md:hidden"
        />
      )}

      <aside
        onClick={closeOnLinkClick}
        className={`${
          open ? "fixed inset-y-0 left-0 z-50 flex" : "hidden"
        } w-64 flex-col overflow-y-auto border-r border-slate-800 bg-slate-900 p-4 md:static md:z-auto md:flex md:w-60 md:shrink-0 md:overflow-visible`}
      >
        <div className="mb-6 flex items-center justify-between">
          <Link
            href="/dashboard"
            className="text-xl font-semibold text-blue-400"
          >
            Monaarchx
          </Link>

          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close menu"
            className="rounded-lg px-3 py-1.5 text-slate-400 hover:bg-slate-800 hover:text-white md:hidden"
          >
            ✕
          </button>
        </div>

        <MarketSwitch />

        <nav className="flex flex-col gap-1">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-lg px-3 py-2 text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="mt-auto">
          <ProfileMenu />
        </div>
      </aside>
    </>
  );
}
