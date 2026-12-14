# AI Trading Coach

The AI coach sends the server a compact evidence bundle built from the
selected account (or all accounts), closed trades, journal entries, and recent
decision recommendations. It never asks a model to search the database.

## Providers

- **Gemini** (`GEMINI_API_KEY`) is tried first. Defaults to
  `gemini-3.5-flash-lite`; set `GEMINI_MODEL` to override.
- **Groq** (`GROQ_API_KEY`) is used if Gemini is missing or fails.
- Set `GEMINI_MODEL` and/or `GROQ_MODEL` if you want different model names.
- The response is normalized to `AIAnalysis` and capped at five insights.

Required models return JSON only. Parse errors and provider failures fail over
to the next provider instead of surfacing a half-written answer.

## Development mock

Set `AI_MOCK_MODE=true` for local development without credentials. The route
then returns a deterministic mock analysis. The flag is ignored in production.

```bash
AI_MOCK_MODE=true node node_modules/next/dist/bin/next dev --port 3000
```

## API

`POST /api/ai/coach`

```json
{
  "scope": "account",
  "accountId": "<supabase account id>",
  "market": "Forex"
}
```

- `scope: "all"` with no `accountId` analyzes every account.
- Returns `{ summary, insights, provider, model, mode }`.
- Requires a signed-in user in production and Supabase credentials.

## Environment

Add to `.env.local` (never commit it):

```bash
GEMINI_API_KEY=your_gemini_key
GROQ_API_KEY=your_groq_key
```

If both are missing, the route returns `503` and the client shows the provider
error instead of pretending the analysis succeeded.