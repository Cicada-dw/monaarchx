"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

export type FilterOption = {
  value: string;
  label: ReactNode;
  meta?: ReactNode;
  disabled?: boolean;
};

type FilterSelectProps = {
  value: string;
  options: FilterOption[];
  onChange: (value: string) => void;
  ariaLabel: string;
  placeholder?: string;
  className?: string;
};

export default function FilterSelect({
  value,
  options,
  onChange,
  ariaLabel,
  placeholder,
  className = "",
}: FilterSelectProps) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{
    top: number;
    left: number;
    width: number;
  } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  const selected = options.find((option) => option.value === value);

  useEffect(() => {
    if (!open) return;

    const updatePosition = () => {
      const rect = buttonRef.current?.getBoundingClientRect();
      if (!rect) return;

      const maxHeight = Math.min(280, Math.max(140, window.innerHeight - rect.bottom - 24));
      const width = Math.min(Math.max(rect.width, 280), window.innerWidth - 16);
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
      const top = Math.min(
        rect.bottom + 6,
        window.innerHeight - maxHeight - 8,
      );

      setPosition({ top, left, width });
    };

    updatePosition();

    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        !buttonRef.current?.contains(target) &&
        !panelRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    };

    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);

    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open]);

  function choose(value: string) {
    onChange(value);
    setOpen(false);
    buttonRef.current?.focus();
  }

  function onPanelKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      setOpen(false);
      buttonRef.current?.focus();
    }
  }

  return (
    <div className={`relative min-w-0 ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => setOpen((current) => !current)}
        className="mx-filter-select"
      >
        <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
          <span className="truncate text-[13px]">
            {selected ? selected.label : placeholder ?? value}
          </span>
          {selected?.meta && (
            <span className="max-w-full truncate text-[11px] text-[var(--mx-fg-3)]">
              {selected.meta}
            </span>
          )}
        </span>
        <svg
          className={`h-4 w-4 shrink-0 text-[var(--mx-fg-3)] transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && position && typeof document !== "undefined" &&
        createPortal(
          <div
            ref={panelRef}
            id={listId}
            role="listbox"
            aria-label={ariaLabel}
            onKeyDown={onPanelKeyDown}
            style={{ top: position.top, left: position.left, width: position.width }}
            className="mx-filter-panel fixed z-[100] overflow-y-auto rounded-xl border border-[#1E2B45] bg-[#0B1220] p-1 shadow-[0_24px_60px_-20px_rgba(0,0,0,.9)] ring-1 ring-white/[0.03]"
          >
            {options.map((option) => {
              const active = option.value === value;

              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={active}
                  disabled={option.disabled}
                  onClick={() => choose(option.value)}
                  className={`mx-filter-option ${active ? "is-active" : ""}`}
                >
                  <span className="min-w-0">
                    <span className="block break-words text-[13px] font-medium leading-snug">
                      {option.label}
                    </span>
                    {option.meta && (
                      <span className="mt-0.5 block truncate text-[11px] text-[var(--mx-fg-3)]">
                        {option.meta}
                      </span>
                    )}
                  </span>
                  {active && (
                    <svg
                      className="h-4 w-4 shrink-0 text-blue-300"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="m5 12 4 4L19 6" />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </div>
  );
}