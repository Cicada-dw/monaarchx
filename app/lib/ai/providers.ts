import type { AIAnalysis, AIEvidence, AIInsight, AIInsightSeverity } from "./types";

const SYSTEM_PROMPT = `You are Monaarchx's trading coach. Use only the supplied evidence. Do not invent trades, stats, dates, or quotes. Return valid JSON only, matching this shape:
{"summary":"string","insights":[{"title":"string","detail":"string","severity":"good|warning|bad","evidence":["string"],"action":"string"}]}
Give at most 5 insights, ordered by importance. Each insight must reference specific evidence from the payload. If data is thin, say so and recommend what to record next.`;

function buildPrompt(evidence: AIEvidence) {
  return `${SYSTEM_PROMPT}\n\nEVIDENCE\n${JSON.stringify(evidence, null, 2)}`;
}

function parseJson(text: string): unknown {
  const trimmed = text.trim();
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  const candidate = start >= 0 && end > start ? trimmed.slice(start, end + 1) : trimmed;
  return JSON.parse(candidate);
}

function normalizeInsight(value: unknown, index: number): AIInsight | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Record<string, unknown>;
  const title = typeof item.title === "string" ? item.title.trim() : "";
  const detail = typeof item.detail === "string" ? item.detail.trim() : "";
  if (!title || !detail) return null;

  const severity: AIInsightSeverity =
    item.severity === "good" || item.severity === "bad" ? item.severity : "warning";

  const evidence = Array.isArray(item.evidence)
    ? item.evidence.filter((entry): entry is string => typeof entry === "string").slice(0, 6)
    : [];

  return {
    title,
    detail,
    severity,
    evidence,
    action: typeof item.action === "string" && item.action.trim() ? item.action.trim() : undefined,
  };
}

function normalizeAnalysis(value: unknown, provider: string, model: string): AIAnalysis {
  if (!value || typeof value !== "object") throw new Error("AI response was not an object");
  const item = value as Record<string, unknown>;
  const summary = typeof item.summary === "string" ? item.summary.trim() : "";
  const rawInsights = Array.isArray(item.insights) ? item.insights : [];
  const insights = rawInsights
    .map((entry, index) => normalizeInsight(entry, index))
    .filter((entry): entry is AIInsight => entry !== null)
    .slice(0, 5);

  if (!summary && insights.length === 0) {
    throw new Error("AI response did not contain a summary or insights");
  }

  return {
    summary:
      summary ||
      insights.map((insight) => insight.title).join(" "),
    insights,
    provider,
    model,
  };
}

function parseGemini(text: string, provider: string, model: string): AIAnalysis {
  try {
    return normalizeAnalysis(parseJson(text), provider, model);
  } catch (error) {
    throw new Error(
      `Gemini returned invalid JSON: ${error instanceof Error ? error.message : "unknown error"}`,
    );
  }
}

function parseGroq(text: string, provider: string, model: string): AIAnalysis {
  try {
    return normalizeAnalysis(parseJson(text), provider, model);
  } catch (error) {
    throw new Error(
      `Groq returned invalid JSON: ${error instanceof Error ? error.message : "unknown error"}`,
    );
  }
}

export class GeminiProvider {
  name = "Gemini";
  model = process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite";

  async generate(evidence: AIEvidence): Promise<AIAnalysis> {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("Missing GEMINI_API_KEY");

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [{ text: buildPrompt(evidence) }],
            },
          ],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 2500,
          },
        }),
        signal: AbortSignal.timeout(30_000),
      },
    );

    const payload = (await response.json().catch(() => null)) as
      | {
          error?: { message?: string };
          candidates?: { content?: { parts?: { text?: string }[] } }[];
        } | null;

    if (!response.ok) {
      throw new Error(payload?.error?.message ?? `Gemini HTTP ${response.status}`);
    }

    const text =
      payload?.candidates?.[0]?.content?.parts
        ?.map((part) => part.text ?? "")
        .join("") ?? "";

    if (!text.trim()) throw new Error("Gemini returned an empty response");
    return parseGemini(text, this.name, this.model);
  }
}

export class GroqProvider {
  name = "Groq";
  model = process.env.GROQ_MODEL ?? "openai/gpt-oss-120b";

  async generate(evidence: AIEvidence): Promise<AIAnalysis> {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) throw new Error("Missing GROQ_API_KEY");

    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: this.model,
        temperature: 0.2,
        max_tokens: 2000,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: JSON.stringify(evidence, null, 2) },
        ],
      }),
      signal: AbortSignal.timeout(30_000),
    });

    const payload = (await response.json().catch(() => null)) as
      | {
          error?: { message?: string };
          choices?: { message?: { content?: string } }[];
        } | null;

    if (!response.ok) {
      throw new Error(payload?.error?.message ?? `Groq HTTP ${response.status}`);
    }

    const text = payload?.choices?.[0]?.message?.content ?? "";
    if (!text.trim()) throw new Error("Groq returned an empty response");
    return parseGroq(text, this.name, this.model);
  }
}

export function analyzeMock(evidence: AIEvidence): AIAnalysis {
  const closed = evidence.stats.closedTrades;
  const insights: AIInsight[] = [];

  if (closed === 0) {
    insights.push({
      title: "Not enough data yet",
      detail:
        "Closed trades are needed before the coach can identify patterns. Add a few completed trades and journal notes.",
      severity: "warning",
      evidence: ["stats.closedTrades = 0"],
      action: "Record and close your next trade, then run the coach again.",
    });
  } else {
    insights.push({
      title: `${evidence.compliance.rate.toFixed(0)}% model compliance`,
      detail: `${evidence.compliance.compliant} of ${closed} closed trades followed the plan. Non-compliant trades totaled ${evidence.compliance.nonCompliantPnl >= 0 ? "+" : ""}${evidence.compliance.nonCompliantPnl}.`,
      severity: evidence.compliance.rate >= 70 ? "good" : "bad",
      evidence: ["compliance.rate", "compliance.nonCompliantPnl"],
      action:
        evidence.compliance.rate >= 70
          ? "Protect the process and review the last few compliant trades."
          : "Pick one rule to enforce before your next trade.",
    });

    const topSetup = evidence.topSetups[0];
    if (topSetup) {
      insights.push({
        title: `Top setup: ${topSetup.label}`,
        detail: `${topSetup.trades} trades, ${topSetup.winRate.toFixed(0)}% win rate, net ${topSetup.netPnl >= 0 ? "+" : ""}${topSetup.netPnl}.`,
        severity: topSetup.netPnl >= 0 ? "good" : "warning",
        evidence: ["topSetups[0]"],
        action:
          topSetup.netPnl >= 0
            ? "Use this setup as a checklist item and keep sizing consistent."
            : "Review the setup rules before repeating it.",
      });
    }

    if (evidence.behaviour.revengeCount > 0) {
      insights.push({
        title: `${evidence.behaviour.revengeCount} revenge trade${
          evidence.behaviour.revengeCount === 1 ? "" : "s"
        }`,
        detail:
          "A new trade followed a loss on the same day. Consider a mandatory cool-down.",
        severity: "warning",
        evidence: ["behaviour.revengeCount"],
        action: "Add a cool-down rule and a daily trade-loss stop.",
      });
    }
  }

  return {
    summary:
      closed === 0
        ? "Not enough closed trades to analyze yet."
        : `Mock analysis for ${evidence.accountName} (${evidence.market}) across ${closed} closed trades.`,
    insights: insights.slice(0, 5),
    provider: "mock",
    model: "mock",
  };
}

export async function analyzeWithFallback(
  evidence: AIEvidence,
): Promise<AIAnalysis> {
  const errors: string[] = [];

  if (process.env.GEMINI_API_KEY) {
    try {
      return await new GeminiProvider().generate(evidence);
    } catch (error) {
      errors.push(
        `Gemini: ${error instanceof Error ? error.message : "unknown error"}`,
      );
    }
  }

  if (process.env.GROQ_API_KEY) {
    try {
      return await new GroqProvider().generate(evidence);
    } catch (error) {
      errors.push(
        `Groq: ${error instanceof Error ? error.message : "unknown error"}`,
      );
    }
  }

  if (errors.length === 0) {
    throw new Error(
      "No AI provider configured. Add GEMINI_API_KEY or GROQ_API_KEY.",
    );
  }

  throw new Error(`AI providers failed: ${errors.join(" | ")}`);
}