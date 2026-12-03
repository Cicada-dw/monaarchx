"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { getAccounts } from "../store";
import { userGet, userSet } from "../userStorage";

type Certificate = {
  id: string;
  title: string;
  propFirm: string;
  dateObtained: string;
  accountId: string;
  imageData?: string;
  verificationUrl?: string;
  isPublic: boolean;
};

const STORAGE_KEY = "monaarchx_certificates";
const MAX_IMAGE_SIZE = 700_000;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

const field =
  "mt-1 block min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-400/20";

function loadCertificates(): Certificate[] {
  try {
    const saved = userGet(STORAGE_KEY);
    return saved ? (JSON.parse(saved) as Certificate[]) : [];
  } catch {
    return [];
  }
}

export default function Certificates() {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [certs, setCerts] = useState<Certificate[]>([]);
  const [accounts, setAccounts] = useState<{ id: string; name: string }[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [viewingImage, setViewingImage] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [propFirm, setPropFirm] = useState("");
  const [date, setDate] = useState("");
  const [accountId, setAccountId] = useState("");
  const [imageData, setImageData] = useState("");
  const [verificationUrl, setVerificationUrl] = useState("");

  const [imageError, setImageError] = useState("");
  const [formError, setFormError] = useState("");
  const [reading, setReading] = useState(false);

  useEffect(() => {
    setCerts(loadCertificates());

    setAccounts(
      getAccounts().map((account) => ({
        id: account.id,
        name: account.name,
      })),
    );

    setLoaded(true);
  }, []);

  function persist(updated: Certificate[]) {
    setFormError("");

    try {
      userSet(STORAGE_KEY, JSON.stringify(updated));
      setCerts(updated);
      return true;
    } catch {
      setFormError(
        "Could not save. Browser storage may be full. Try a smaller image or delete old screenshots.",
      );
      return false;
    }
  }

  function handleImage(file: File | null) {
    setImageError("");
    setImageData("");

    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      setImageError("Please select a JPG, PNG, or WebP image.");
      return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      setImageError("Image is too large. Please use one under 700KB.");
      return;
    }

    const reader = new FileReader();
    setReading(true);

    reader.onload = () => {
      setReading(false);

      if (typeof reader.result === "string") {
        setImageData(reader.result);
      } else {
        setImageError("The image could not be read.");
      }
    };

    reader.onerror = () => {
      setReading(false);
      setImageError("The image could not be read.");
    };

    reader.readAsDataURL(file);
  }

  function removeImage() {
    setImageData("");
    setImageError("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function resetForm() {
    setTitle("");
    setPropFirm("");
    setDate("");
    setAccountId("");
    setVerificationUrl("");
    removeImage();
    setFormError("");
  }

  function addCertificate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");

    if (reading || imageError) return;

    if (!title.trim() || !date) {
      setFormError("Enter a certificate title and the date it was obtained.");
      return;
    }

    const url = verificationUrl.trim();

    if (url && !/^https?:\/\//i.test(url)) {
      setFormError("The verification link must start with http:// or https://");
      return;
    }

    const certificate: Certificate = {
      id: crypto.randomUUID(),
      title: title.trim(),
      propFirm: propFirm.trim(),
      dateObtained: date,
      accountId,
      imageData: imageData || undefined,
      verificationUrl: url || undefined,
      isPublic: false,
    };

    if (persist([certificate, ...certs])) {
      resetForm();
      setShowForm(false);
    }
  }

  function toggleVisibility(id: string) {
    persist(
      certs.map((certificate) =>
        certificate.id === id
          ? {
              ...certificate,
              isPublic: !certificate.isPublic,
            }
          : certificate,
      ),
    );
  }

  function deleteCertificate(id: string) {
    if (!window.confirm("Delete this certificate?")) return;

    persist(certs.filter((certificate) => certificate.id !== id));
  }

  function accountName(id: string) {
    return accounts.find((account) => account.id === id)?.name ?? "—";
  }

  return (
    <div className="mt-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">Certificates</h2>
          <p className="mt-1 text-sm text-slate-500">
            Prop firm passes, funded certificates, and payouts.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowForm((open) => !open);
            setFormError("");
          }}
          className="min-h-11 w-full rounded-lg bg-blue-400 px-4 text-sm font-medium text-black hover:bg-blue-300 sm:w-auto"
        >
          {showForm ? "Cancel" : "+ Add Certificate"}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={addCertificate}
          className="mt-4 space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-5"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm text-slate-300">
              Certificate title
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="e.g. FTMO Funded Certificate"
                maxLength={120}
                className={field}
                required
              />
            </label>

            <label className="block text-sm text-slate-300">
              Prop firm
              <input
                value={propFirm}
                onChange={(event) => setPropFirm(event.target.value)}
                placeholder="e.g. FTMO"
                maxLength={80}
                className={field}
              />
            </label>

            <label className="block text-sm text-slate-300">
              Date obtained
              <input
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                className={field}
                required
              />
            </label>

            <label className="block text-sm text-slate-300">
              Associated account
              <select
                value={accountId}
                onChange={(event) => setAccountId(event.target.value)}
                className={field}
              >
                <option value="">None</option>

                {accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <section className="rounded-xl border border-slate-800 bg-slate-950 p-4">
            <label className="block text-sm text-slate-300">
              Certificate image
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={reading}
                onChange={(event) =>
                  handleImage(event.target.files?.[0] ?? null)
                }
                className="mt-3 block w-full min-w-0 text-sm text-slate-400"
              />
            </label>

            <p className="mt-2 text-xs text-slate-400">
              Optional. JPG, PNG, or WebP under 700KB.
            </p>

            {reading && (
              <p className="mt-3 text-sm text-blue-400">Loading image...</p>
            )}

            {imageError && (
              <p role="alert" className="mt-3 text-sm text-red-400">
                {imageError}
              </p>
            )}

            {imageData && (
              <>
                <img
                  src={imageData}
                  alt="Certificate preview"
                  className="mt-3 max-h-56 w-full rounded-lg border border-slate-700 object-contain"
                />

                <button
                  type="button"
                  onClick={removeImage}
                  className="mt-2 min-h-11 w-full rounded-lg text-sm text-red-400 hover:bg-red-400/10"
                >
                  Remove image
                </button>
              </>
            )}
          </section>

          <label className="block text-sm text-slate-300">
            Verification link
            <input
              type="url"
              value={verificationUrl}
              onChange={(event) => setVerificationUrl(event.target.value)}
              placeholder="https://..."
              className={field}
            />
          </label>

          {formError && (
            <p role="alert" className="text-sm text-red-400">
              {formError}
            </p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="min-h-11 rounded-lg border border-slate-700 px-4 text-sm font-medium hover:bg-slate-800"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={reading || Boolean(imageError)}
              className="min-h-11 rounded-lg bg-blue-400 px-4 text-sm font-medium text-black hover:bg-blue-300 disabled:opacity-50"
            >
              Save Certificate
            </button>
          </div>
        </form>
      )}

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {!loaded ? (
          <p className="text-sm text-slate-400">Loading certificates...</p>
        ) : certs.length === 0 ? (
          <p className="text-sm text-slate-500">No certificates yet.</p>
        ) : (
          certs.map((certificate) => (
            <article
              key={certificate.id}
              className="rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="wrap-break-word font-semibold">
                    {certificate.title}
                  </h3>

                  <p className="mt-1 text-sm text-slate-400">
                    {certificate.propFirm || "No prop firm"} ·{" "}
                    {certificate.dateObtained}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    Account: {accountName(certificate.accountId)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => deleteCertificate(certificate.id)}
                  className="min-h-11 text-xs text-red-400"
                >
                  Delete
                </button>
              </div>

              {certificate.imageData && (
                <button
                  type="button"
                  onClick={() => setViewingImage(certificate.imageData ?? null)}
                  className="mt-3 block w-full overflow-hidden rounded-lg border border-slate-800"
                >
                  <img
                    src={certificate.imageData}
                    alt={certificate.title}
                    className="max-h-48 w-full object-contain"
                  />
                </button>
              )}

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                {certificate.verificationUrl ? (
                  <a
                    href={certificate.verificationUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 items-center text-xs text-blue-400 underline"
                  >
                    Verify
                  </a>
                ) : (
                  <span />
                )}

                <button
                  type="button"
                  onClick={() => toggleVisibility(certificate.id)}
                  className="min-h-11 rounded-lg border border-slate-700 px-3 text-xs hover:bg-slate-800"
                >
                  {certificate.isPublic ? "Marked public" : "Private"}
                </button>
              </div>
            </article>
          ))
        )}
      </div>

      {viewingImage && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/90 p-4"
          onClick={() => setViewingImage(null)}
        >
          <button
            type="button"
            onClick={() => setViewingImage(null)}
            className="absolute right-4 top-4 min-h-11 rounded-lg bg-slate-800 px-4 text-sm"
          >
            ✕ Close
          </button>

          <img
            src={viewingImage}
            alt="Certificate full size"
            onClick={(event) => event.stopPropagation()}
            className="max-h-[90dvh] max-w-full rounded-lg object-contain"
          />
        </div>
      )}
    </div>
  );
}
