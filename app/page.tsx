import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-screen bg-zinc-950 text-white">
      <div className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-6">
        <p className="text-sm uppercase tracking-[0.3em] text-blue-400">
          Monaarchx
        </p>

        <h1 className="mt-4 text-5xl font-semibold">
          Trading management, built around your process.
        </h1>

        <p className="mt-6 max-w-xl text-lg text-zinc-400">
          Record trades, review your journal, and measure whether your plan is
          actually improving.
        </p>

        <div className="mt-10 flex gap-4">
          <Link
            href="/register"
            className="rounded-lg bg-blue-400 px-5 py-3 font-medium text-black"
          >
            Create account
          </Link>

          <Link
            href="/login"
            className="rounded-lg border border-zinc-700 px-5 py-3 text-zinc-200"
          >
            Log in
          </Link>
        </div>
      </div>
    </main>
  );
}