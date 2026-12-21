# LearnML — Phase 07 Implementation Report

**Phase:** Phase 07 — Context-Aware AI Tutor, Personalised Learning and Intelligent Assessments (`Ask LearnML`)
**Status:** Implemented and verified locally (live Gemini generation pending server `GEMINI_API_KEY` setup)

## 1. Summary of Changes
- **Server-Side AI Architecture (`server.ts`, `src/server/*`, `netlify/functions/tutor.ts`)**:
  - Unified Express app (`createTutorApp`) mounted in both local Vite dev/production (`server.ts`) and Netlify Functions (`netlify/functions/tutor.ts`).
  - Uses `@google/genai` `ai.interactions.create` with `store: false`, timeout protection (25s), single retry on transient errors, and strict prompt-injection delimiting (`<untrusted_context>`, `<untrusted_student_message>`).
  - Hardened `GEMINI_MODEL` validation so malformed/token-like environment values fall back safely to `gemini-3.5-flash-lite` and are never exposed by `/api/tutor/health` or `/api/tutor/usage`.
  - Fixed the prior dev server boot crash by replacing the broken standalone port-3001 Express entry point with `server.ts` mounting `vite.middlewares` on port `3000`.
- **Ask LearnML UI & App Integrations**:
  - Floating accessible trigger (`Ask` on mobile, `Ask LearnML` on desktop) and responsive drawer/bottom-sheet (`src/components/AskLearnMLDrawer.tsx`) matching LearnML's light editorial design system (`#F9FAF7`, `#14213D`, `#086B57`, `#C4EF91`).
  - Pure React Markdown renderer (`src/components/SafeMarkdown.tsx`) with zero raw HTML injection and strict internal route allowlisting.
  - Multi-conversation history, rename/delete/clear confirmation, Stop/Retry controls, helpful/unhelpful feedback, English & Roman Hinglish support, Beginner/Intermediate/Advanced depth selector, and context detach/re-attach.
  - Contextual triggers integrated into Lesson Reader, Algorithm Visualisers, Python Coding Playground (with mandatory preview-and-confirm code sharing + safe non-executing insert), and No-Code ML Studio (metrics-only prompts).
- **Assessments, Mock Interviews & Smart Revision**:
  - Added `/practice/interview` (`src/pages/MockInterviewPage.tsx`) for text-based ML Mock Viva & Interview practice with 6 tracks, 5/10 questions, structured rubric feedback, and honest unavailable/sign-in states.
  - Upgraded `/quiz` with persisted active quiz state, Module Test selector, validated AI Custom Practice generator, question-level hints, and cloud session saving.
  - Upgraded `/learn/revision` with deterministic `Recommended for You` revision cards (`src/tutor/revisionEngine.ts`) prioritizing weak quiz topics, in-progress lessons, and spaced recall.
- **Security & Firestore Hardening**:
  - Deployed updated `firestore.rules` with schema validation across Phase 07 collections and read-only owner access on `users/{uid}/aiUsage/{dateId}` (`allow list: if false`, `allow write: if false`).
  - Firebase ID token verification via REST `accounts:lookup` in `src/server/authVerify.ts` with zero hardcoded credentials or client-trusted `userId`.

## 2. Verification Results

### Passed (Automated & Real Browser)
- **Unit Tests (`npm test`)**: **100 / 100 passed** (including all 6 new Phase 07 suites covering `contextSanitizer`, `curriculumIndex`, `validators`, `revisionEngine`, `QuotaStore` concurrency/idempotency/rollback, and honest `503` API behavior).
- **TypeScript & Lint (`npm run lint`)**: Passed with 0 errors.
- **Server TypeScript Check**: Passed with 0 errors across `server.ts`, `src/server/*.ts`, and `netlify/functions/tutor.ts`.
- **Production Build (`npm run build`)**: Succeeded cleanly.
- **HTTP Smoke Checks**: Confirmed `/api/tutor/health` returns `status: "unavailable"` with safe sanitized `model: "gemini-3.5-flash-lite"`, `/api/tutor/usage` returns guest daily quotas (`3` chat / `1` practice / `0` interview), empty prompts return `400`, and `/api/tutor/chat` returns `503` (`code: "ai_unavailable"`) without fake AI text.
- **Real Browser Verification (`playwright-cli` / Chromium)**:
  - Desktop `1440×900`: Verified `/`, `/learn/m01-intro-ai/what-is-ai` (drawer contrast, Hinglish switch, wrapped starter chips, honest unavailable resources card), `/visualise/linear-regression`, `/build/python`, `/quiz`, and `/practice/interview`.
  - Mobile `390×844` & `320×568`: Verified zero horizontal overflow (`scrollWidth === clientWidth`), compact `Ask` floating trigger clearing bottom navigation, and `/learn/revision` recommendation cards.
  - Caught and fixed: `GEMINI_MODEL` env sanitization leak, `Ask LearnML` header `<h2>` contrast override, clipped starter chips, `firebaseUser.getIdToken()` auth header wiring, unused imports, `(0/day)` guest interview copy, and redundant browser `503` console noise when `/health` already confirmed AI is unavailable.

### Pending Manual Setup (Not Verified Live)
- **Live Gemini API Responses**: `GEMINI_API_KEY` is currently **unset** in this container environment (and `GEMINI_MODEL` holds a non-model value safely ignored by server validation). End-to-end live Gemini chat, progressive hints, code reviews, generated practice sets, and mock interview evaluation must be smoke-tested after adding a valid server-side `GEMINI_API_KEY` and `GEMINI_MODEL=gemini-3.5-flash-lite`.
