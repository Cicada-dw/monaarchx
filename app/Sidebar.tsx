"use client";

import { useEffect, useState, type MouseEvent, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import MarketSwitch from "./MarketSwitch";
import { fetchProfile } from "./lib/supabaseData";
import { getMarket, type Market } from "./store";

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
    payouts: (
      <>
        <path d="M3 8V6a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
        <path d="M3 12h18M16 15h2" />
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
    model: (
      <>
        <circle cx="12" cy="12" r="8" />
        <circle cx="12" cy="12" r="3" />
        <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
      </>
    ),
    insights: (
      <>
        <path d="M9 18h6M10 22h4" />
        <path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z" />
      </>
    ),
    backtest: (
      <>
        <path d="M9 3h6M10 3v5L5.5 17a2 2 0 0 0 1.8 3h9.4a2 2 0 0 0 1.8-3L14 8V3" />
        <path d="M7.5 15h9" />
      </>
    ),
    building: (
      <>
        <path d="M4 21V4a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v17" />
        <path d="M12 6h4a2 2 0 0 1 2 2v13" />
        <path d="M8 7h2M8 11h2M8 15h2M16 10h2M16 14h2" />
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
    bell: (
      <>
        <path d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
        <path d="M13.7 21a2 2 0 0 1-3.4 0" />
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

const sections = [
  {
    title: "Overview",
    items: [{ label: "Dashboard", href: "/dashboard", icon: "dashboard" }],
  },
  {
    title: "Trading",
    items: [
      { label: "Trading Model", href: "/trading-model", icon: "model" },
      { label: "Trading Plan", href: "/trading-plan", icon: "plan" },
      { label: "Trade Journal", href: "/trades", icon: "trades" },
      { label: "Backtesting", href: "/backtesting", icon: "backtest" },
      { label: "Performance Analytics", href: "/analytics", icon: "analytics" },
    ],
  },
  {
    title: "Intelligence",
    items: [{ label: "AI Insights", href: "/insights", icon: "insights" }],
  },
  {
    title: "Management",
    items: [
      { label: "Accounts", href: "/accounts", icon: "accounts" },
      { label: "Payouts", href: "/payouts", icon: "payouts" },
      { label: "Calendar", href: "/calendar", icon: "calendar" },
      { label: "Prop Firms", href: "/prop-firms", icon: "building" },
    ],
  },
  {
    title: "Other",
    items: [],
  },
];

export default function Sidebar({
  collapsed = false,
  onToggleCollapsed,
}: {
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
}) {
  // Only used on small screens, where the sidebar becomes a pop-over menu.
  const [open, setOpen] = useState(false);
  const pathname = usePathname() ?? "";
  const [currentMarket, setCurrentMarket] = useState<Market | null>(null);
  const [initials, setInitials] = useState("T");

  useEffect(() => {
    let active = true;
    fetchProfile()
      .then((profile) => {
        if (!active) return;
        const name = profile?.name || profile?.email || "";
        const parts = name.split(/\s+/).filter(Boolean);
        setInitials(
          parts.length
            ? (parts[0][0] + (parts[1]?.[1] ?? "")).toUpperCase()
            : "T",
        );
      })
      .catch(() => {
        if (active) setInitials("T");
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setCurrentMarket(getMarket());
  }, [pathname]);

  // Prop-firm accounts are Forex/Crypto only, so keep Prop Firms out of
  // Synthetic Indices, Stocks and Meme coins navigation.
  const visibleSections = sections
    .map((section) => ({
      ...section,
      items: section.items.filter(
        (item) =>
          !(item.label === "Prop Firms" &&
            ["Synthetic Indices", "Stocks", "Meme coins"].includes(
              currentMarket ?? "",
            )),
      ),
    }))
    .filter((section) => section.items.length > 0);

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
      <header className="fixed left-0 right-0 top-0 z-30 flex items-center gap-3 border-b border-white/10 bg-[#0b1220] px-4 py-2 md:hidden">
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

        <Link
          href="/dashboard"
          className="text-lg font-semibold text-white max-[359px]:hidden"
        >
          Monaarchx
        </Link>

        <div className="ml-auto flex items-center gap-1">
          <Link
            href="/trades/new"
            aria-label="Add trade"
            className="grid h-10 w-10 place-items-center rounded-lg border border-white/10 text-lg leading-none text-slate-200 hover:bg-white/10"
          >
            +
          </Link>
          <Link
            href="/notifications"
            aria-label="Notifications"
            className="grid h-10 w-10 place-items-center rounded-lg border border-white/10 text-slate-300 hover:bg-white/10"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
              <path d="M13.7 21a2 2 0 0 1-3.4 0" />
            </svg>
          </Link>
          <Link
            href="/help"
            aria-label="Help and support"
            className="grid h-10 w-10 place-items-center rounded-lg border border-white/10 text-slate-300 hover:bg-white/10"
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" />
              <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
              <path d="M12 17h.01" />
            </svg>
          </Link>
          <Link
            href="/profile"
            aria-label="Profile"
            className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-[#2583F5] to-[#55B4FF] text-xs font-semibold text-white"
          >
            {initials}
          </Link>
        </div>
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
        className={`fixed inset-y-0 left-0 z-40 flex flex-col overflow-y-auto border-r border-white/10 bg-gradient-to-b from-[#0b1220] to-[#070c16] p-4 transition-[width,transform] duration-300 ease-out md:z-40 md:top-[72px] md:w-[250px] ${
          collapsed ? "md:w-[72px]" : ""
        } ${
          open ? "visible translate-x-0 z-50" : "invisible -translate-x-full md:visible md:translate-x-0"
        }`}
      >
        <div className="mb-6 flex items-center gap-3 px-1">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-blue-400 to-cyan-300 text-sm font-black text-slate-950 shadow-lg shadow-blue-500/20">
            M
          </div>
          {!collapsed && (
            <div className="leading-tight">
              <Link href="/dashboard" className="block text-lg font-semibold text-white">
                Monaarchx
              </Link>
              <p className="text-[10px] uppercase tracking-wider text-slate-500">
                Trading journal
              </p>
            </div>
          )}
        </div>

        {!collapsed && <MarketSwitch />}

        <nav className="mt-4 flex flex-col gap-4">
          {visibleSections.map((section) => (
            <div key={section.title}>
              {!collapsed && (
                <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                  {section.title}
                </p>
              )}
              <div className="flex flex-col gap-1">
                {section.items.map((item) => {
                  const active = isActive(item.href);

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-label={collapsed ? item.label : undefined}
                      title={collapsed ? item.label : undefined}
                      className={`group flex items-center gap-3 rounded-lg border border-transparent px-3 py-2 text-sm transition-all duration-200 ${
                        active
                          ? "border-blue-400/20 bg-gradient-to-r from-blue-500/25 to-blue-500/5 text-white"
                          : "border-transparent text-slate-300 hover:border-white/5 hover:bg-white/5 hover:text-white hover:-translate-x-0.5"
                      }`}
                    >
                      <Icon
                        name={item.icon}
                        className={`h-4 w-4 shrink-0 ${
                          active
                            ? "text-blue-300"
                            : "text-slate-400 group-hover:text-white"
                        }`}
                      />
                      <span className="flex-1">
                        {!collapsed && item.label}
                      </span>
                      {active && (
                        <span className="h-4 w-1 rounded-full bg-blue-300 shadow-[0_0_12px_rgba(96,165,250,0.9)]" />
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </aside>
    </>
  );
}