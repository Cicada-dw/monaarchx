import type { AIAnalysis } from "./types";

export const LATEST_AI_ANALYSIS_KEY = "monaarchx_ai_coach_latest_v1";

export type LatestAIAnalysis = {
  analysis: AIAnalysis;
  scope: "account" | "all";
  accountId: string | null;
  market: string | null;
  savedAt: string;
};

export function saveLatestAIAnalysis(value: LatestAIAnalysis) {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(LATEST_AI_ANALYSIS_KEY, JSON.stringify(value));
  } catch {
    // The analysis still works in memory; the dashboard card is best-effort.
  }
}

export function loadLatestAIAnalysis(): LatestAIAnalysis | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(LATEST_AI_ANALYSIS_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as LatestAIAnalysis;
    if (
      !parsed?.analysis?.summary ||
      !Array.isArray(parsed.analysis.insights)
    ) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}