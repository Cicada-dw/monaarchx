import { NextResponse } from "next/server";
import { buildEvidence } from "../../../lib/ai/evidence";
import { analyzeMock, analyzeWithFallback } from "../../../lib/ai/providers";
import { getServerSupabase } from "../../../lib/serverSupabase";

type CoachRequestBody = {
  accountId?: string | null;
  scope?: "account" | "all";
  market?: string | null;
};

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as
      | CoachRequestBody
      | null;

    const scope = body?.scope === "all" ? "all" : "account";
    const accountId =
      typeof body?.accountId === "string" && body.accountId.length > 0
        ? body.accountId
        : null;
    const market =
      typeof body?.market === "string" && body.market.length > 0
        ? body.market
        : null;

    if (scope === "account" && !accountId) {
      return NextResponse.json(
        { error: "accountId is required when scope is account." },
        { status: 400 },
      );
    }

    const mockMode =
      process.env.AI_MOCK_MODE === "true" && process.env.NODE_ENV !== "production";

    if (mockMode) {
      const accounts = accountId
        ? [
            {
              id: accountId,
              name: "Mock account",
              type: "Personal",
              broker: "MT5",
              market: market ?? "Forex",
              number: "0000",
              initial: 10000,
              balance: 10000,
            },
          ]
        : [];

      const evidence = buildEvidence({
        accounts,
        trades: [],
        journal: [],
        recommendations: [],
        accountId,
        scope,
        market,
      });

      if (!evidence) {
        return NextResponse.json({ error: "Account not found." }, { status: 404 });
      }

      return NextResponse.json(
        { ...analyzeMock(evidence), mode: "mock" as const },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    const supabase = await getServerSupabase();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json(
        { error: "You must be signed in to use the AI coach." },
        { status: 401 },
      );
    }

    const [accountsResult, tradesResult, journalResult, decisionsResult] =
      await Promise.all([
        supabase
          .from("accounts")
          .select("*")
          .eq("user_id", user.id),
        (() => {
          let query = supabase
            .from("trades")
            .select("*")
            .eq("user_id", user.id);

          if (scope === "account" && accountId) {
            query = query.eq("account_id", accountId);
          }

          return query.order("date", { ascending: false });
        })(),
        supabase
          .from("journal_entries")
          .select("*")
          .eq("user_id", user.id)
          .order("date", { ascending: false }),
        supabase
          .from("ai_decisions")
          .select("*")
          .eq("user_id", user.id)
          .order("decided_at", { ascending: false })
          .limit(20),
      ]);

    if (accountsResult.error) {
      return NextResponse.json(
        { error: accountsResult.error.message },
        { status: 502 },
      );
    }

    if (tradesResult.error) {
      return NextResponse.json(
        { error: tradesResult.error.message },
        { status: 502 },
      );
    }

    if (journalResult.error) {
      return NextResponse.json(
        { error: journalResult.error.message },
        { status: 502 },
      );
    }

    const accounts = ((accountsResult.data ?? []) as any[]).map((row) => ({
      id: row.id,
      name: row.name,
      type: row.type,
      broker: row.broker ?? "",
      market: row.market,
      number: row.number,
      initial: Number(row.initial ?? 0),
      balance: Number(row.balance ?? 0),
    }));

    const trades = ((tradesResult.data ?? []) as any[]).map((row) => ({
      id: row.id,
      accountId: row.account_id,
      instrument: row.instrument,
      direction: row.direction,
      setup: row.setup,
      session: row.session,
      timeframe: row.timeframe,
      pnl: row.pnl != null ? Number(row.pnl) : null,
      status: row.status,
      compliant: Boolean(row.compliant),
      date: row.date,
      exitDate: row.exit_date,
      mistakes: row.mistakes,
      explanation: row.explanation,
    }));

    const journal = ((journalResult.data ?? []) as any[]).map((row) => ({
      id: row.id,
      date: row.date,
      title: row.title,
      mistakes: row.mistakes,
      lessons: row.lessons,
      emotion: row.emotion,
      discipline: row.discipline,
    }));

    const recommendations = ((decisionsResult.data ?? []) as any[]).map(
      (row) => ({
        id: row.id,
        title: row.title,
        status:
          row.status === "accepted"
            ? ("accepted" as const)
            : ("rejected" as const),
        outcome: row.outcome ?? null,
        measuredAt: row.measured_at ?? null,
      }),
    );

    const evidence = buildEvidence({
      accounts,
      trades,
      journal,
      recommendations,
      accountId,
      scope,
      market,
    });

    if (!evidence) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }

    const analysis = await analyzeWithFallback(evidence);

    return NextResponse.json(
      { ...analysis, mode: "live" as const },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("AI coach route error", error);
    const message =
      error instanceof Error ? error.message : "Could not run AI analysis.";

    return NextResponse.json(
      { error: message },
      {
        status: message.includes("No AI provider configured") ? 503 : 502,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }
}