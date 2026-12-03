import AppShell from "../AppShell";

const sections = [
  {
    title: "Record everything",
    body: "Every trade gets a record — entry, exit, stop, target, plan compliance, and session/timeframe/setup. Your AI insights only work when this data exists.",
  },
  {
    title: "Review weekly",
    body: "Open Analytics every week. Look at which sessions, pairs and setups are making money — and which are leaking. Make decisions from the data.",
  },
  {
    title: "Let the AI improve",
    body: "The AI Improvements tab in Trading Plan generates observations and recommendations from your own recorded trades. You accept or reject each recommendation — it never changes your plan on its own.",
  },
  {
    title: "Keep the journal honest",
    body: "Link Trade Reviews to trades, log emotion and discipline, and write mistakes and lessons. That's how Monaarchx spots recurring problems.",
  },
  {
    title: "Track the journey...",
    body: "Use Achievements for milestones and certificates, and the Calendar for monthly P&L and daily results. Make progress visible.",
  },
  {
    title: "Stay in control",
    body: "Nothing auto-applies. Accept recommendations deliberately, reject the noise, and keep your plan under your control — with a version trail for every change.",
  },
];

export default function HelpPage() {
  return (
    <AppShell title="Help">
      <p className="mt-2 text-slate-400">
        A quick guide to getting the most out of Monaarchx.
      </p>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {sections.map((s) => (
          <div
            key={s.title}
            className="rounded-xl border border-slate-800 bg-slate-900 p-5"
          >
            <h2 className="font-semibold text-blue-400">{s.title}</h2>
            <p className="mt-2 text-sm text-slate-300">{s.body}</p>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
