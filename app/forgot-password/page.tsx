"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { supabase } from "../lib/supabase";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!email.trim()) {
      setError("Enter the email address on your account.");
      return;
    }

    setLoading(true);

    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        {
          redirectTo: `${window.location.origin}/login`,
        },
      );

      if (resetError) {
        setError(resetError.message);
      } else {
        setMessage("If that email is registered, we’ve sent a reset link.");
      }
    } catch {
      setError("Could not request a password reset. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#050B18] px-5 py-10 text-white sm:px-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_20%_0%,rgba(37,99,235,0.18),transparent_70%),radial-gradient(50%_45%_at_90%_100%,rgba(14,165,233,0.12),transparent_70%)]"
      />

      <div className="relative w-full max-w-md">
        <Link
          href="/login"
          className="mb-6 inline-flex items-center gap-2 text-sm text-slate-400 transition-colors hover:text-white"
        >
          ← Back to login
        </Link>

        <div className="rounded-3xl border border-white/10 bg-[#0B1426] p-6 shadow-2xl shadow-black/40 sm:p-8">
          <p className="text-[11px] uppercase tracking-[0.24em] text-[#55B4FF]">
            Account access
          </p>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
            Reset your password
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            Enter the email address for your Monaarchx account and we’ll send a
            link to set a new password.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <label className="block">
              <span className="text-sm font-medium text-slate-300">
                Email address
              </span>
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                className="auth-input mt-1 block min-h-12 w-full rounded-xl border border-white/10 bg-[#101C30] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#55B4FF]/70 focus:outline-none"
                required
              />
            </label>

            {error && (
              <p role="alert" className="text-sm text-red-400">
                {error}
              </p>
            )}

            {message && (
              <p role="status" className="text-sm text-emerald-400">
                {message}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#2583F5] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#3b8dff] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading && (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
              )}
              {loading ? "Sending link..." : "Send reset link"}
            </button>
          </form>

          <p className="mt-4 text-center text-xs text-slate-500">
            Remember your password?{" "}
            <Link
              href="/login"
              className="font-medium text-[#55B4FF] transition-colors hover:text-white"
            >
              Log in
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}