"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import type { JournalCategory, JournalEntry, Market, Trade } from "../store";

const field =
  "mt-1 block min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-400/20";

const MAX_IMAGES = 10;
const MAX_IMAGE_SIZE = 700_000;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

function readImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("The image could not be read."));
      }
    };

    reader.onerror = () => {
      reject(new Error("The image could not be read."));
    };

    reader.readAsDataURL(file);
  });
}

export default function JournalForm({
  trades,
  market,
  onSave,
  onClose,
}: {
  trades: Trade[];
  market: Market;
  onSave: (entry: JournalEntry) => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const mountedRef = useRef(false);

  const [category, setCategory] = useState<JournalCategory>("Pre-Market");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [tradeId, setTradeId] = useState("");
  const [content, setContent] = useState("");

  const [emotion, setEmotion] = useState("");
  const [confidence, setConfidence] = useState("");
  const [discipline, setDiscipline] = useState("");
  const [mistakes, setMistakes] = useState("");
  const [lessons, setLessons] = useState("");

  const [screenshots, setScreenshots] = useState<string[]>([]);
  const [imageError, setImageError] = useState("");
  const [formError, setFormError] = useState("");
  const [reading, setReading] = useState(false);

  const showPsychology =
    category === "Trade Review" || category === "Psychology";

  const showReview = category === "Trade Review";

  useEffect(() => {
    mountedRef.current = true;

    // Read the current date in the browser, not during prerendering.
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");

    setDate(`${year}-${month}-${day}`);

    const dialog = dialogRef.current;
    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";

    if (dialog && !dialog.open) {
      dialog.showModal();
    }

    return () => {
      mountedRef.current = false;
      document.body.style.overflow = previousOverflow;

      if (dialog?.open) {
        dialog.close();
      }
    };
  }, []);

  async function handleImages(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const files = Array.from(input.files ?? []);

    // Allow choosing the same file again after removing it.
    input.value = "";

    if (reading || files.length === 0) return;

    const remaining = MAX_IMAGES - screenshots.length;
    const accepted: File[] = [];
    const problems: string[] = [];

    for (const file of files) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        problems.push(`${file.name}: use JPG, PNG, or WebP.`);
      } else if (file.size > MAX_IMAGE_SIZE) {
        problems.push(`${file.name}: image must be under 700KB.`);
      } else if (accepted.length >= remaining) {
        problems.push(`${file.name}: maximum ${MAX_IMAGES} screenshots.`);
      } else {
        accepted.push(file);
      }
    }

    if (accepted.length === 0) {
      setImageError(problems.join(" "));
      return;
    }

    setReading(true);
    setImageError("");

    const loaded: string[] = [];

    for (const file of accepted) {
      try {
        loaded.push(await readImage(file));
      } catch {
        problems.push(`${file.name}: could not read this image.`);
      }

      // Do not update a form that has already been closed.
      if (!mountedRef.current) return;
    }

    setScreenshots((previous) => [...previous, ...loaded].slice(0, MAX_IMAGES));

    setImageError(problems.join(" "));
    setReading(false);
  }

  function removeImage(index: number) {
    setScreenshots((previous) =>
      previous.filter((_, imageIndex) => imageIndex !== index),
    );
    setImageError("");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");

    if (reading) return;

    if (!title.trim() || !content.trim() || !date) {
      setFormError("Please enter a title, date, and journal content.");
      return;
    }

    if (
      showReview &&
      tradeId &&
      !trades.some((trade) => trade.id === tradeId)
    ) {
      setFormError("Please choose an available trade or select None.");
      return;
    }

    if (showPsychology) {
      const ratings = [confidence, discipline];

      const invalidRating = ratings.some((value) => {
        if (value === "") return false;

        const number = Number(value);

        return !Number.isInteger(number) || number < 1 || number > 10;
      });

      if (invalidRating) {
        setFormError(
          "Confidence and discipline must be whole numbers from 1 to 10.",
        );
        return;
      }
    }

    const entry: JournalEntry = {
      id: crypto.randomUUID(),
      category,
      title: title.trim(),
      date,
      market,
      content: content.trim(),
      tradeId: showReview ? tradeId || undefined : undefined,
      emotion: showPsychology ? emotion || undefined : undefined,
      confidence:
        showPsychology && confidence !== "" ? Number(confidence) : undefined,
      discipline:
        showPsychology && discipline !== "" ? Number(discipline) : undefined,
      mistakes: showReview ? mistakes.trim() || undefined : undefined,
      lessons: showReview ? lessons.trim() || undefined : undefined,
      screenshots: screenshots.length > 0 ? screenshots : undefined,
    };

    try {
      // The Journal page saves the entry and closes this form on success.
      onSave(entry);
    } catch {
      setFormError(
        "Could not save your entry. Browser storage may be full. Your text and images are still in this form.",
      );
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="journal-form-title"
      aria-describedby="journal-form-description"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 p-0 text-white shadow-2xl backdrop:bg-black/70"
    >
      <form onSubmit={handleSubmit} className="flex max-h-[90dvh] flex-col">
        {/* Header stays visible */}
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-800 p-4 sm:px-6">
          <div className="min-w-0">
            <h2
              id="journal-form-title"
              className="text-lg font-semibold sm:text-xl"
            >
              New Journal Entry
            </h2>

            <p
              id="journal-form-description"
              className="mt-1 text-xs leading-relaxed text-slate-400"
            >
              Saved to your <span className="text-blue-400">{market}</span>{" "}
              journal.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close journal form"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-blue-400"
          >
            ✕
          </button>
        </header>

        {/* Scrollable form content */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm text-slate-300">
              Category
              <select
                value={category}
                onChange={(event) =>
                  setCategory(event.target.value as JournalCategory)
                }
                className={field}
              >
                <option value="Pre-Market">Pre-Market Analysis</option>
                <option value="Trade Review">Trade Review</option>
                <option value="Psychology">Psychology Journal</option>
              </select>
            </label>

            <label className="block text-sm text-slate-300">
              Date
              <input
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                className={field}
                required
              />
            </label>
          </div>

          <label className="block text-sm text-slate-300">
            Title
            <input
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Give this entry a title"
              className={field}
              required
            />
          </label>

          {showReview && (
            <label className="block text-sm text-slate-300">
              Link to a {market} trade
              <select
                value={tradeId}
                onChange={(event) => setTradeId(event.target.value)}
                className={field}
              >
                <option value="">None</option>

                {trades.map((trade) => (
                  <option key={trade.id} value={trade.id}>
                    {trade.date} · {trade.instrument} {trade.direction}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="block text-sm text-slate-300">
            {category === "Pre-Market"
              ? "Market analysis"
              : category === "Trade Review"
                ? "What happened in the trade?"
                : "What's on your mind?"}

            <textarea
              value={content}
              onChange={(event) => setContent(event.target.value)}
              rows={5}
              className={`${field} min-h-32 resize-y`}
              required
            />
          </label>

          {showPsychology && (
            <section className="space-y-4 rounded-xl border border-slate-800 p-4">
              <h3 className="text-sm font-medium text-blue-400">Psychology</h3>

              <label className="block text-sm text-slate-300">
                Emotion
                <select
                  value={emotion}
                  onChange={(event) => setEmotion(event.target.value)}
                  className={field}
                >
                  <option value="">Select an emotion</option>
                  <option value="Confident">Confident</option>
                  <option value="Calm">Calm</option>
                  <option value="Impatient">Impatient</option>
                  <option value="Frustrated">Frustrated</option>
                  <option value="Fearful">Fearful</option>
                  <option value="Greedy">Greedy</option>
                </select>
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm text-slate-300">
                  Confidence (1–10)
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={10}
                    step={1}
                    value={confidence}
                    onChange={(event) => setConfidence(event.target.value)}
                    className={field}
                  />
                </label>

                <label className="block text-sm text-slate-300">
                  Discipline (1–10)
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={10}
                    step={1}
                    value={discipline}
                    onChange={(event) => setDiscipline(event.target.value)}
                    className={field}
                  />
                </label>
              </div>
            </section>
          )}

          {showReview && (
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm text-slate-300">
                Mistakes
                <textarea
                  value={mistakes}
                  onChange={(event) => setMistakes(event.target.value)}
                  rows={3}
                  className={`${field} resize-y`}
                />
              </label>

              <label className="block text-sm text-slate-300">
                Lessons
                <textarea
                  value={lessons}
                  onChange={(event) => setLessons(event.target.value)}
                  rows={3}
                  className={`${field} resize-y`}
                />
              </label>
            </div>
          )}

          <section className="rounded-xl border border-slate-800 bg-slate-950 p-4">
            <label className="block text-sm text-slate-300">
              Screenshots ({screenshots.length}/{MAX_IMAGES})
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                multiple
                disabled={reading || screenshots.length >= MAX_IMAGES}
                onChange={handleImages}
                className="mt-3 block w-full min-w-0 text-sm text-slate-400 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-400 file:px-3 file:py-3 file:text-sm file:font-medium file:text-black disabled:opacity-50"
              />
            </label>

            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              Select several images at once. Up to 10 images. JPG, PNG, or
              WebP under 700KB each. Images are uploaded to your account.
            </p>

            {reading && (
              <p role="status" className="mt-3 text-sm text-blue-400">
                Loading screenshots...
              </p>
            )}

            {imageError && (
              <p role="alert" className="mt-3 text-sm text-red-400">
                {imageError}
              </p>
            )}

            {screenshots.length > 0 && (
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {screenshots.map((image, index) => (
                  <div key={index} className="min-w-0">
                    <img
                      src={image}
                      alt={`Journal screenshot ${index + 1} preview`}
                      className="h-24 w-full rounded-lg border border-slate-700 bg-slate-900 object-contain sm:h-28"
                    />

                    <button
                      type="button"
                      disabled={reading}
                      onClick={() => removeImage(index)}
                      aria-label={`Remove screenshot ${index + 1}`}
                      className="mt-1 min-h-11 w-full rounded-lg text-sm text-red-400 hover:bg-red-400/10 disabled:opacity-50"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Buttons stay visible */}
        <footer className="shrink-0 space-y-3 border-t border-slate-800 bg-slate-900 p-4 sm:px-6">
          {formError && (
            <p role="alert" className="text-sm text-red-400">
              {formError}
            </p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium hover:bg-slate-800"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={reading}
              className="min-h-11 rounded-lg bg-blue-400 px-4 py-2 text-sm font-medium text-black hover:bg-blue-300 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {reading ? "Loading..." : "Save Entry"}
            </button>
          </div>
        </footer>
      </form>
    </dialog>
  );
}
