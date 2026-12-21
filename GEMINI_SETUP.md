# Gemini API Setup Guide

## Security Rules
- Store `GEMINI_API_KEY` **only** in server-side environment variables or hosting secrets.
- **Never** prefix it with `VITE_` or import it in browser code.
- Set `GEMINI_MODEL` to a valid Gemini model identifier (e.g., `gemini-3.5-flash-lite`). The server automatically rejects malformed values and falls back to `gemini-3.5-flash-lite` so misconfigured secrets are never exposed via health endpoints.

## Required Environment Variables
```env
GEMINI_API_KEY=your_server_side_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
AI_ENABLED=true
AI_MAX_INPUT_LENGTH=4000
AI_MAX_OUTPUT_TOKENS=2048
AI_DAILY_REQUEST_LIMIT=20
AI_GUEST_DAILY_REQUEST_LIMIT=3
AI_DAILY_PRACTICE_LIMIT=3
AI_GUEST_DAILY_PRACTICE_LIMIT=1
AI_DAILY_INTERVIEW_LIMIT=1
```

## Verification Steps After Setting Key
1. Restart the dev server (or redeploy on Netlify).
2. Confirm `GET /api/tutor/health` returns `"status": "ready"`, `"hasApiKey": true`, and `"model": "gemini-3.5-flash-lite"`.
3. Open any lesson, launch **Ask LearnML**, and send a short question in English and Hinglish.
4. Test `Generate Custom Practice (AI)` inside `/quiz` and confirm generated items carry the **AI-generated practice** label.
5. Sign in and run a 5-question session on `/practice/interview`.
