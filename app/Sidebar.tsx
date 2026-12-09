"use client";

import { useEffect, useState, type MouseEvent, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import MarketSwitch from "./MarketSwitch";
import ProfileMenu from "./ProfileMenu";

function Icon({
  name,
  className = "h-4 w-4",
}: {
  name: string;
  className?: string;
}) {
  const paths: Record<string, ReactNode> = {
    dashboard: (
      <>
        <rect x="3" y="3" width="7" height="9" rx="1" />
        <rect x="14" y="3" width="7" height="5" rx="1" />
        <rect x="14" y="12" width="7" height="9" rx="1" />
        <rect x="3" y="16" width="7" height="5" rx="1" />
      </>
    ),
    accounts: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </>
    ),
    trades: (
      <>
        <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
        <polyline points="16 7 22 7 22 13" />
      </>
    ),
    journal: (
      <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
    ),
    calendar: (
      <>
        <rect x="3" y="4" width="18" height="18" rx="2" />
        <path d="M16 2v4M8 2v4M3 10h18" />
      </>
    ),
    analytics: (
      <>
        <line x1="12" y1="20" x2="12" y2="10" />
        <line x1="18" y1="20" x2="18" y2="4" />
        <line x1="6" y1="20" x2="6" y2="16" />
      </>
    ),
    plan: (
      <>
        <rect x="8" y="2" width="8" height="4" rx="1" />
        <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      </>
    ),
    trophy: (
      <>
        <path d="M8 21h8M12 17v4M7 4h10v6a5 5 0 0 1-10 0V4z" />
        <path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3" />
      </>
    ),
    help: (
      <>
        <circle cx="12" cy="12" r="10" />
        <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
        <path d="M12 17h.01" />
      </>
    ),
    settings: (
      <>
        <line x1="4" y1="21" x2="4" y2="14" />
        <line x1="4" y1="10" x2="4" y2="3" />
        <line x1="12" y1="21" x2="12" y2="12" />
        <line x1="12" y1="8" x2="12" y2="3" />
        <line x1="20" y1="21" x2="20" y2="16" />
        <line x1="20" y1="12" x2="20" y2="3" />
        <line x1="1" y1="14" x2="7" y2="14" />
        <line x1="9" y1="8" x2="15" y2="8" />
        <line x1="17" y1="16" x2="23" y2="16" />
      </>
    ),
  };

  return (
    <svg
      className={`${className} shrink-0`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}

const navItems = [
  { label: "Dashboard", href: "/dashboard", icon: "dashboard" },
  { label: "Trades", href: "/trades", icon: "trades" },
  { label: "Journal", href: "/journal", icon: "journal" },
  { label: "Calendar", href: "/calendar", icon: "calendar" },
  { label: "Analytics", href: "/analytics", icon: "analytics" },
  { label: "Trading Plan", href: "/trading-plan", icon: "plan" },
  { label: "Certificates", href: "/achievements", icon: "trophy" },
  { label: "Trading Resources", href: "/help", icon: "help" },
  { label: "Settings", href: "/settings", icon: "settings" },
];

export default function Sidebar() {
  // Only used on small screens, where the sidebar becomes a pop-over menu.
  const [open, setOpen] = useState(false);
  const pathname = usePathname() ?? "";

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

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  return (
    <>
      {/* Top bar: phones and small tablets only */}
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-white/10 bg-[#0b1220] px-4 py-2 md:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          aria-expanded={open}
          className="grid h-10 w-10 place-items-center rounded-lg border border-white/10 text-slate-200 hover:bg-white/10"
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

        <Link href="/dashboard" className="text-lg font-semibold text-white">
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
        } w-64 flex-col overflow-y-auto border-r border-white/10 bg-[#0b1220] p-4 md:sticky md:top-0 md:z-30 md:flex md:h-screen md:w-60 md:shrink-0 md:overflow-y-auto`}
      >
        <div className="mb-6 flex items-center gap-3 px-1">
          <div className="grid h-9 w-9 place-items-center rounded-lg bg-blue-500/20 text-sm font-bold text-blue-300">
            M
          </div>
          <div className="leading-tight">
            <Link href="/dashboard" className="block text-lg font-semibold text-white">
              Monaarchx
            </Link>
            <p className="text-[10px] uppercase tracking-wider text-slate-500">
              Trading journal
            </p>
          </div>
        </div>

        <MarketSwitch />

        <nav className="mt-4 flex flex-col gap-1">
          {navItems.map((item) => {
            const active = isActive(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`group flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                  active
                    ? "bg-blue-500/20 text-white"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon
                  name={item.icon}
                  className={`h-4 w-4 ${
                    active ? "text-blue-400" : "text-slate-400 group-hover:text-white"
                  }`}
                />
                <span className="flex-1">{item.label}</span>
                {active && <span className="h-4 w-1 rounded-full bg-blue-400" />}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto pt-6">
          <ProfileMenu />
        </div>
      </aside>
    </>
  );
}