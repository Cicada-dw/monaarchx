"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "./lib/supabase";

function AuthPreview() {
  return (
    <div className="relative mt-8 overflow-hidden rounded-2xl border border-white/10 bg-[#0B1426]/80 p-4">
      <div className="landing-glow -right-8 -top-10 h-40 w-40 bg-[#2583F5]/20" />
      <div className="relative">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-slate-500">
              Today’s P&L
            </p>
            <p className="mt-1 text-xl font-semibold tabular-nums">+$1,284</p>
          </div>
          <span className="rounded-full bg-emerald-400/10 px-2 py-1 text-[10px] font-medium text-emerald-400">
            +4.2% this week
          </span>
        </div>

        <svg
          viewBox="0 0 320 90"
          className="mt-3 h-20 w-full"
          role="img"
          aria-label="Example equity curve rising over the week"
        >
          <defs>
            <linearGradient id="auth-preview-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#55B4FF" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#55B4FF" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M0 74 C35 70 48 56 78 58 C108 60 120 40 150 42 C180 44 196 24 226 28 C252 31 282 18 320 14 L320 90 L0 90 Z"
            fill="url(#auth-preview-fill)"
          />
          <path
            d="M0 74 C35 70 48 56 78 58 C108 60 120 40 150 42 C180 44 196 24 226 28 C252 31 282 18 320 14"
            fill="none"
            stroke="#55B4FF"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>

        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div>
            <p className="text-sm font-semibold tabular-nums">12</p>
            <p className="text-[10px] text-slate-500">Trades</p>
          </div>
          <div>
            <p className="text-sm font-semibold tabular-nums">68%</p>
            <p className="text-[10px] text-slate-500">Win rate</p>
          </div>
          <div>
            <p className="text-sm font-semibold tabular-nums">1.8</p>
            <p className="text-[10px] text-slate-500">Profit factor</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AuthScreen({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const isLogin = mode === "login";
  const title = isLogin ? "Log in" : "Create account";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("monaarchx_remember_email");
      if (saved) setEmail(saved);
    } catch {
      // Ignore storage restrictions.
    }
  }, []);

  const field =
    "auth-input mt-1 block min-h-12 w-full rounded-xl border border-white/10 bg-[#101C30] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#55B4FF]/70 focus:outline-none";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!email.trim() || !password || (!isLogin && !name.trim())) {
      setError("Please fill in all the fields.");
      return;
    }

    if (!isLogin) {
      if (password !== confirmPassword) {
        setError("Passwords do not match.");
        return;
      }
      if (password.length < 8) {
        setError("Use a password with at least 8 characters.");
        return;
      }
      if (!acceptTerms) {
        setError("Please accept the Terms of Service and Privacy Policy.");
        return;
      }
    }

    if (isLogin) {
      try {
        if (remember) {
          window.localStorage.setItem("monaarchx_remember_email", email.trim());
        } else {
          window.localStorage.removeItem("monaarchx_remember_email");
        }
      } catch {
        // Ignore storage restrictions.
      }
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

  async function handleGoogle() {
    setGoogleLoading(true);
    setError("");
    setMessage("");

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/select-market`,
        },
      });

      if (error) setError(error.message);
    } catch {
      setError("Could not start Google sign-in. Try again.");
    } finally {
      setGoogleLoading(false);
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#050B18] text-white lg:grid lg:grid-cols-[1.04fr_0.96fr]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_15%_0%,rgba(37,99,235,0.18),transparent_70%),radial-gradient(50%_45%_at_95%_100%,rgba(14,165,233,0.12),transparent_70%)]"
      />

      <section className="relative hidden min-h-screen flex-col justify-between overflow-hidden px-10 py-8 xl:flex xl:px-16">
        <div className="landing-grid absolute inset-0 opacity-60" />
        <div className="landing-glow left-[-10rem] top-10 h-[32rem] w-[32rem] bg-[#2583F5]/20" />

        <div className="relative flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#2583F5] text-sm font-semibold text-white shadow-[0_0_24px_rgba(37,131,245,0.35)]">
              M
            </span>
            <span className="text-sm font-semibold tracking-tight text-white">
              Monaarchx
            </span>
          </Link>
          <span className="hidden rounded-full border border-white/10 px-3 py-1 text-[10px] uppercase tracking-[0.2em] text-slate-400 md:inline-block">
            Trading management
          </span>
        </div>

        <div className="relative max-w-xl py-12">
          <p className="text-[11px] uppercase tracking-[0.24em] text-[#55B4FF]">
            {isLogin ? "Welcome back." : "Build better trading habits."}
          </p>
          <h1 className="mt-4 text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">
            {isLogin
              ? "Your trading journey continues here."
              : "Your trading performance starts with understanding your process."}
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-400">
            {isLogin
              ? "Access your trading journal, monitor your performance and stay on top of your trading objectives."
              : "Monaarchx gives you the tools to organise your trading, measure your execution and identify opportunities to improve."}
          </p>

          {isLogin ? (
            <p className="mt-4 text-sm leading-relaxed text-slate-500">
              Your journal, plans and performance stay in one place — so you can
              review what worked and make the next session more deliberate.
            </p>
          ) : (
            <ul className="mt-5 space-y-2">
              {["Organise your trading.", "Track your performance.", "Improve through insights."].map(
                (item) => (
                  <li
                    key={item}
                    className="flex items-center gap-2 text-sm text-slate-400"
                  >
                    <span className="grid h-5 w-5 place-items-center rounded-full bg-[#2583F5]/15 text-[#55B4FF]">
                      <svg
                        viewBox="0 0 20 20"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="h-3 w-3"
                      >
                        <path d="m5 10 3 3 7-7" />
                      </svg>
                    </span>
                    {item}
                  </li>
                ),
              )}
            </ul>
          )}

          <AuthPreview />
        </div>

        <div className="relative flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">
          <span>Forex</span>
          <span>Cryptocurrency</span>
          <span>Synthetic Indices</span>
          <span>Stocks</span>
          <span>Meme coins</span>
          <span>Prop firms</span>
        </div>
      </section>

      <section className="flex min-h-screen items-center justify-center px-5 py-10 sm:px-8 lg:px-12">
        <div className="w-full max-w-md">
          <div className="mb-5 flex items-center justify-between lg:hidden">
            <Link
              href="/"
              className="text-sm text-slate-400 transition-colors hover:text-white"
            >
              ← Home
            </Link>
            <span className="text-sm font-semibold text-white">Monaarchx</span>
          </div>

          <div className="rounded-3xl border border-white/10 bg-[#0B1426] p-6 shadow-2xl shadow-black/40 sm:p-8">
            <p className="text-[11px] uppercase tracking-[0.24em] text-[#55B4FF]">
              {isLogin ? "Sign in" : "Create account"}
            </p>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
              {isLogin ? "Welcome back" : "Create your account"}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              {isLogin
                ? "Sign in to continue to your Monaarchx account."
                : "Start managing your trading journey with Monaarchx."}
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {!isLogin && (
                <label className="block">
                  <span className="text-sm font-medium text-slate-300">
                    Full name
                  </span>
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

              <label className="block">
                <span className="text-sm font-medium text-slate-300">
                  Email address
                </span>
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                  className={field}
                  required
                />
              </label>

              <label className="block">
                <span className="text-sm font-medium text-slate-300">
                  Password
                </span>
                <span className="relative block">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete={isLogin ? "current-password" : "new-password"}
                    minLength={isLogin ? undefined : 8}
                    className={`${field} auth-password-input`}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-xs font-medium text-slate-400 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-blue-400"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </span>
              </label>

              {!isLogin && (
                <label className="block">
                  <span className="text-sm font-medium text-slate-300">
                    Confirm password
                  </span>
                  <span className="relative block">
                    <input
                      type={showConfirmPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(event) =>
                        setConfirmPassword(event.target.value)
                      }
                      autoComplete="new-password"
                      minLength={8}
                      className={`${field} auth-password-input`}
                      required
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setShowConfirmPassword((visible) => !visible)
                      }
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-xs font-medium text-slate-400 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-blue-400"
                      aria-label={
                        showConfirmPassword
                          ? "Hide confirm password"
                          : "Show confirm password"
                      }
                    >
                      {showConfirmPassword ? "Hide" : "Show"}
                    </button>
                  </span>
                </label>
              )}

              {!isLogin && (
                <label className="flex items-start gap-2 text-xs leading-relaxed text-slate-400">
                  <input
                    type="checkbox"
                    checked={acceptTerms}
                    onChange={(event) => setAcceptTerms(event.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-white/20 bg-[#101C30] accent-[#2583F5]"
                  />
                  <span>
                    I agree to the{" "}
                    <span className="text-blue-400">Terms of Service</span> and{" "}
                    <span className="text-blue-400">Privacy Policy</span>.
                  </span>
                </label>
              )}

              {isLogin && (
                <div className="flex items-center justify-between gap-3">
                  <label className="flex items-center gap-2 text-xs text-slate-400">
                    <input
                      type="checkbox"
                      checked={remember}
                      onChange={(event) => setRemember(event.target.checked)}
                      className="h-4 w-4 rounded border-white/20 bg-[#101C30] accent-[#2583F5]"
                    />
                    Remember me
                  </label>
                  <Link
                    href="/forgot-password"
                    className="text-xs text-[#55B4FF] transition-colors hover:text-white"
                  >
                    Forgot password?
                  </Link>
                </div>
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
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#2583F5] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#3b8dff] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading && (
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                )}
                {loading ? "Please wait..." : title}
              </button>

              <button
                type="button"
                onClick={handleGoogle}
                disabled={googleLoading || loading}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:bg-white/[0.07] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {googleLoading && (
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                )}
                {googleLoading ? "Opening Google..." : "Continue with Google"}
              </button>

              <div className="flex items-center gap-3">
                <span className="h-px flex-1 bg-white/10" />
                <span className="text-[11px] uppercase tracking-[0.2em] text-slate-500">
                  or
                </span>
                <span className="h-px flex-1 bg-white/10" />
              </div>

              <p className="text-center text-sm text-slate-400">
                {isLogin ? "Don’t have an account?" : "Already have an account?"}{" "}
                <Link
                  href={isLogin ? "/register" : "/login"}
                  className="font-medium text-[#55B4FF] transition-colors hover:text-white"
                >
                  {isLogin ? "Create one" : "Log in"}
                </Link>
              </p>
            </form>
          </div>

          <p className="mt-4 text-center text-xs text-slate-500">
            Private by design. Your trading data stays yours.
          </p>
        </div>
      </section>
    </main>
  );
}
