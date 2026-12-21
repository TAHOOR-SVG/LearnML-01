# AI Usage Limits & Quota Design

## Daily Limits (Reset at 00:00 UTC)

| Feature | Guest | Signed-In Student | Env Var |
|---|---:|---:|---|
| Chat / Explain / Hint / Code Review | 3 / day | 20 / day | `AI_GUEST_DAILY_REQUEST_LIMIT` / `AI_DAILY_REQUEST_LIMIT` |
| AI Practice Question Sets | 1 / day | 3 / day | `AI_GUEST_DAILY_PRACTICE_LIMIT` / `AI_DAILY_PRACTICE_LIMIT` |
| Mock Interview Sessions | 0 (sign-in required) | 1 / day | `AI_DAILY_INTERVIEW_LIMIT` |

## Enforcement Guarantees
- **Server-Authoritative**: Quotas are enforced exclusively in `src/server/quotaStore.ts`. Firestore `users/{uid}/aiUsage/{dateId}` is read-only for clients (`allow write: if false`).
- **Concurrency Safety**: Reservations execute through an atomic promise mutex so simultaneous requests cannot exceed daily limits.
- **Idempotency**: Duplicate `requestId` values within a 30-second window return HTTP `409` instead of double-charging quota.
- **Automatic Rollback**: If the Gemini API fails, times out, or returns invalid schema, the reserved slot is refunded immediately.
- **Persistence**: Local Node development persists daily counters atomically to `.learnml-quota.json` (gitignored). Serverless environments fall back gracefully to per-instance memory.
