"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { splitEntryModels, type Market, type TradingPlan } from "../store";

type PlanField = Exclude<keyof TradingPlan, "version" | "updatedAt">;

type FieldDefinition = {
  key: PlanField;
  label: string;
  multiline?: boolean;
  wide?: boolean;
  required?: boolean;
  entryModelsList?: boolean;
};

type SectionDefinition = {
  title: string;
  fields: FieldDefinition[];
};

type PlanScope = "model" | "plan";

const modelSections: SectionDefinition[] = [
  {
    title: "Overview",
    fields: [
      { key: "planName", label: "Plan name", wide: true, required: true },
      { key: "summary", label: "Strategy summary", multiline: true, wide: true },
      { key: "tradingStyle", label: "Trading style" },
      { key: "instruments", label: "Preferred instruments" },
      { key: "timeframes", label: "Timeframes" },
    ],
  },
  {
    title: "Strategy",
    fields: [
      { key: "methodology", label: "Trading methodology", wide: true },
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
      { key: "keyLevels", label: "Key levels", multiline: true, wide: true },
      {
        key: "liquidityConcepts",
        label: "Liquidity concepts",
        multiline: true,
        wide: true,
      },
    ],
  },
  {
    title: "Entry & Exit",
    fields: [
      { key: "entryModels", label: "Entry models", multiline: true, wide: true, entryModelsList: true },
      { key: "exitModels", label: "Exit models", multiline: true, wide: true },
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
    ],
  },
];

const planSections: SectionDefinition[] = [
  {
    title: "Plan details",
    fields: [{ key: "planName", label: "Plan name", required: true }],
  },
  {
    title: "Risk & Limits",
    fields: [
      { key: "riskPerTrade", label: "Risk per trade" },
      { key: "maxDailyLoss", label: "Maximum daily loss" },
      { key: "maxTradesPerDay", label: "Maximum trades per day" },
      {
        key: "riskManagement",
        label: "Risk management",
        multiline: true,
        wide: true,
      },
    ],
  },
  {
    title: "Sessions",
    fields: [
      { key: "tradingSessions", label: "Trading sessions", wide: true },
    ],
  },
];

const field =
  "mt-1 block min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-400/20";

function EntryModelsEditor({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [items, setItems] = useState<string[]>(() => splitEntryModels(value));

  function commit(next: string[]) {
    setItems(next);
    onChange(next.map((item) => item.trim()).filter(Boolean).join("\n"));
  }

  return (
    <div className="space-y-2">
      {items.map((item, index) => (
        <div key={index} className="flex gap-2">
          <input
            value={item}
            onChange={(event) => {
              const next = [...items];
              next[index] = event.target.value;
              commit(next);
            }}
            className={field}
            placeholder="Entry model name and rule"
          />
          <button
            type="button"
            onClick={() => commit(items.filter((_, i) => i !== index))}
            disabled={items.length <= 1}
            aria-label="Remove entry model"
            className="min-h-11 w-11 shrink-0 rounded-lg border border-slate-700 text-slate-400 hover:bg-slate-800 hover:text-red-300 disabled:opacity-40"
          >
            ✕
          </button>
        </div>
      ))}

      <button
        type="button"
        onClick={() => commit([...items, ""])}
        className="min-h-11 rounded-lg border border-slate-700 px-3 text-sm text-slate-300 hover:bg-slate-800"
      >
        + Add entry model
      </button>
    </div>
  );
}

export default function PlanForm({
  plan,
  onSave,
  onClose,
  scope = "model",
  importMode = false,
  market,
}: {
  plan: TradingPlan;
  onSave: (updatedPlan: TradingPlan) => void;
  onClose: () => void;
  scope?: PlanScope;
  importMode?: boolean;
  market?: Market | null;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const sections = scope === "model" ? modelSections : planSections;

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
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 p-0 text-white shadow-2xl backdrop:bg-black/70"
    >
      <form onSubmit={handleSubmit} className="flex max-h-[90dvh] flex-col">
        {/* Header stays visible */}
        <header className="flex shrink-0 items-start gap-3 border-b border-slate-800 bg-slate-900/80 p-4 sm:px-6">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-400/10 text-blue-300">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="h-5 w-5"
            >
              <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v18H6.5A2.5 2.5 0 0 1 4 18.5v-13Z" />
              <path d="M4 10h16M8 7h2M8 13h2M8 17h1" />
            </svg>
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="edit-plan-title"
                className="text-lg font-semibold sm:text-xl"
              >
                {importMode
                  ? "Import DR System"
                  : scope === "model"
                    ? "Edit Trading Model"
                    : "Edit Trading Plan"}
              </h2>
              {market && (
                <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-300">
                  {market}
                </span>
              )}
            </div>

            <p
              id="edit-plan-description"
              className="mt-1 text-xs leading-relaxed text-slate-400"
            >
              {importMode
                ? "This becomes a new version of your active model when you save."
                : `Editing version ${plan.version}. Saving creates a new version; your previous version stays in history.`}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close plan editor"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-slate-700 text-slate-300 transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-blue-400"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
              className="h-5 w-5"
            >
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </header>

        {/* Long form scrolls inside the popup */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-6">
          {sections.map((section, index) => (
            <section
              key={section.title}
              aria-labelledby={`plan-section-${index}`}
              className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/40 p-4"
            >
              <h3
                id={`plan-section-${index}`}
                className="text-xs font-semibold uppercase tracking-wider text-blue-400"
              >
                {section.title}
              </h3>

              <div className="grid gap-4 sm:grid-cols-2">
                {section.fields.map((item) => (
                  <label
                    key={item.key}
                    className={`block min-w-0 text-sm font-medium text-slate-300 ${
                      item.wide ? "sm:col-span-2" : ""
                    }`}
                  >
                    {item.label}
                    {item.required && (
                      <span className="ml-1 text-blue-400">*</span>
                    )}

                    {item.entryModelsList ? (
                      <EntryModelsEditor
                        value={form.entryModels}
                        onChange={(value) =>
                          updateField("entryModels", value)
                        }
                      />
                    ) : item.multiline ? (
                      <textarea
                        name={item.key}
                        value={form[item.key]}
                        onChange={(event) =>
                          updateField(item.key, event.target.value)
                        }
                        rows={4}
                        required={item.required}
                        className={`${field} min-h-28 resize-y`}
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

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs leading-relaxed text-slate-500">
              Saving creates a new version. Earlier versions stay in history.
            </p>

            <div className="grid gap-3 sm:flex sm:items-center">
              <button
                type="button"
                onClick={onClose}
                className="min-h-11 rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 transition hover:bg-slate-800"
              >
                Cancel
              </button>

              <button
                type="submit"
                className="min-h-11 rounded-lg bg-blue-400 px-4 py-2 text-sm font-semibold text-black transition hover:bg-blue-300"
              >
                Save as New Version
              </button>
            </div>
          </div>
        </footer>
      </form>
    </dialog>
  );
}
