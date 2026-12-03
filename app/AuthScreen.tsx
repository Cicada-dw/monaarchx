"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "./lib/supabase";

export default function AuthScreen({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const isLogin = mode === "login";
  const title = isLogin ? "Log in" : "Create account";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const field =
    "mt-1 block min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-base text-white focus:border-blue-400 focus:outline-none";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!email.trim() || !password || (!isLogin && !name.trim())) {
      setError("Please fill in all the fields.");
      return;
    }

    setLoading(true);

    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) {
          setError(error.message);
          return;
        }

        router.replace("/select-market");
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { name: name.trim() },
          },
        });

        if (error) {
          setError(error.message);
          return;
        }

        if (data.session) {
          router.replace("/select-market");
        } else {
          setPassword("");
          setMessage(
            "Check your email for a confirmation link. After confirming, return here and log in.",
          );
        }
      }
    } catch {
      setError(
        "Could not connect. Check your internet connection and try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-slate-950 px-6 py-10 text-white">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-6"
      >
        <Link href="/" className="text-sm text-blue-400">
          ← Monaarchx home
        </Link>

        <h1 className="text-3xl font-semibold">{title}</h1>

        {!isLogin && (
          <label className="block text-sm text-slate-300">
            Name
            <input
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoComplete="name"
              className={field}
              required
            />
          </label>
        )}

        <label className="block text-sm text-slate-300">
          Email
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            className={field}
            required
          />
        </label>

        <label className="block text-sm text-slate-300">
          Password
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete={isLogin ? "current-password" : "new-password"}
            minLength={isLogin ? undefined : 8}
            className={field}
            required
          />
        </label>

        {!isLogin && (
          <p className="text-xs text-slate-400">
            Use a password with at least 8 characters.
          </p>
        )}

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
          className="min-h-11 w-full rounded-lg bg-blue-400 px-4 py-2 font-medium text-black hover:bg-blue-300 disabled:opacity-50"
        >
          {loading ? "Please wait..." : title}
        </button>

        <p className="text-sm text-slate-400">
          {isLogin ? "Don't have an account? " : "Already have an account? "}
          <Link
            href={isLogin ? "/register" : "/login"}
            className="text-blue-400 underline"
          >
            {isLogin ? "Create one" : "Log in"}
          </Link>
        </p>
      </form>
    </main>
  );
}
