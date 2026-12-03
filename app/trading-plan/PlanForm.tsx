"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { TradingPlan } from "../store";

type PlanField = Exclude<keyof TradingPlan, "version" | "updatedAt">;

type FieldDefinition = {
  key: PlanField;
  label: string;
  multiline?: boolean;
  wide?: boolean;
  required?: boolean;
};

type SectionDefinition = {
  title: string;
  fields: FieldDefinition[];
};

const sections: SectionDefinition[] = [
  {
    title: "Overview",
    fields: [
      {
        key: "planName",
        label: "Plan name",
        wide: true,
        required: true,
      },
      {
        key: "summary",
        label: "Strategy summary",
        multiline: true,
        wide: true,
      },
      {
        key: "tradingStyle",
        label: "Trading style",
      },
      {
        key: "riskPerTrade",
        label: "Risk parameters",
      },
      {
        key: "instruments",
        label: "Preferred instruments",
      },
      {
        key: "timeframes",
        label: "Timeframes",
      },
    ],
  },
  {
    title: "My Strategy",
    fields: [
      {
        key: "methodology",
        label: "Trading methodology",
        wide: true,
      },
      {
        key: "marketStructure",
        label: "Market structure",
        multiline: true,
        wide: true,
      },
      {
        key: "directionalBias",
        label: "Directional bias",
        multiline: true,
        wide: true,
      },
      {
        key: "keyLevels",
        label: "Key levels",
        multiline: true,
        wide: true,
      },
      {
        key: "liquidityConcepts",
        label: "Liquidity concepts",
        multiline: true,
        wide: true,
      },
      {
        key: "entryModels",
        label: "Entry models",
        multiline: true,
        wide: true,
      },
      {
        key: "exitModels",
        label: "Exit models",
        multiline: true,
        wide: true,
      },
    ],
  },
  {
    title: "Trading Rules",
    fields: [
      {
        key: "maxDailyLoss",
        label: "Maximum daily loss",
      },
      {
        key: "maxTradesPerDay",
        label: "Maximum trades per day",
      },
      {
        key: "tradingSessions",
        label: "Trading sessions",
        wide: true,
      },
      {
        key: "entryRequirements",
        label: "Entry requirements",
        multiline: true,
        wide: true,
      },
      {
        key: "exitRequirements",
        label: "Exit requirements",
        multiline: true,
        wide: true,
      },
      {
        key: "riskManagement",
        label: "Risk management",
        multiline: true,
        wide: true,
      },
    ],
  },
];

const field =
  "mt-1 block min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-400/20";

export default function PlanForm({
  plan,
  onSave,
  onClose,
}: {
  plan: TradingPlan;
  onSave: (updatedPlan: TradingPlan) => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  // Work on a draft. The active plan changes only when Save succeeds.
  const [form, setForm] = useState<TradingPlan>({ ...plan });
  const [error, setError] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    if (!dialog.open) {
      dialog.showModal();
    }

    return () => {
      document.body.style.overflow = previousOverflow;

      if (dialog.open) {
        dialog.close();
      }
    };
  }, []);

  function updateField(key: PlanField, value: string) {
    setForm((previous) => ({
      ...previous,
      [key]: value,
    }));

    setError("");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!form.planName.trim()) {
      setError("Please enter a name for your trading plan.");
      return;
    }

    try {
      // The parent page creates and saves the new version.
      onSave({
        ...form,
        planName: form.planName.trim(),
      });
    } catch {
      setError(
        "Could not save your plan. Browser storage may be full. Your changes are still in this form.",
      );
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="edit-plan-title"
      aria-describedby="edit-plan-description"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)]w-[calc(100%-2rem)] max-w-2xl overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 p-0 text-white shadow-2xl backdrop:bg-black/70"
    >
      <form onSubmit={handleSubmit} className="flex max-h-[90dvh] flex-col">
        {/* Header stays visible */}
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-800 p-4 sm:px-6">
          <div className="min-w-0">
            <h2
              id="edit-plan-title"
              className="text-lg font-semibold sm:text-xl"
            >
              Edit Trading Plan
            </h2>

            <p
              id="edit-plan-description"
              className="mt-1 text-xs leading-relaxed text-slate-400"
            >
              Editing version {plan.version}. Saving creates a new version; your
              previous version stays in history.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close plan editor"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-blue-400"
          >
            ✕
          </button>
        </header>

        {/* Long form scrolls inside the popup */}
        <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain p-4 sm:p-6">
          {sections.map((section, index) => (
            <section
              key={section.title}
              aria-labelledby={`plan-section-${index}`}
              className="space-y-4"
            >
              <h3
                id={`plan-section-${index}`}
                className="border-b border-slate-800 pb-2 text-xs font-semibold uppercase tracking-wider text-blue-400"
              >
                {section.title}
              </h3>

              <div className="grid gap-4 sm:grid-cols-2">
                {section.fields.map((item) => (
                  <label
                    key={item.key}
                    className={`block min-w-0 text-sm text-slate-300 ${
                      item.wide ? "sm:col-span-2" : ""
                    }`}
                  >
                    {item.label}
                    {item.required && (
                      <span className="ml-1 text-blue-400">*</span>
                    )}

                    {item.multiline ? (
                      <textarea
                        name={item.key}
                        value={form[item.key]}
                        onChange={(event) =>
                          updateField(item.key, event.target.value)
                        }
                        rows={3}
                        required={item.required}
                        className={`${field} min-h-24 resize-y`}
                      />
                    ) : (
                      <input
                        name={item.key}
                        type="text"
                        value={form[item.key]}
                        onChange={(event) =>
                          updateField(item.key, event.target.value)
                        }
                        required={item.required}
                        className={field}
                      />
                    )}
                  </label>
                ))}
              </div>
            </section>
          ))}
        </div>

        {/* Save and Cancel stay visible */}
        <footer className="shrink-0 space-y-3 border-t border-slate-800 bg-slate-900 p-4 sm:px-6">
          {error && (
            <p role="alert" className="text-sm text-red-400">
              {error}
            </p>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium hover:bg-slate-800"
            >
              Cancel
            </button>

            <button
              type="submit"
              className="min-h-11 rounded-lg bg-blue-400 px-4 py-2 text-sm font-medium text-black hover:bg-blue-300"
            >
              Save as New Version
            </button>
          </div>
        </footer>
      </form>
    </dialog>
  );
}
