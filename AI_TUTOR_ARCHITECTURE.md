# Ask LearnML — AI Tutor Architecture

## Overview
Ask LearnML uses a **client-context + server-side Gemini proxy** architecture so API keys never leave the server, daily quotas cannot be bypassed from browser storage, and all student-facing routes remain strictly validated.

## Key Modules
- **Shared Pure Logic (`src/tutor/`)**:
  - `types.ts` — Shared TypeScript interfaces for tutor context, conversations, hints, practice generation, interviews, and revision insights.
  - `contextSanitizer.ts` — Strict allowlist sanitizer stripping emails, API keys, Bearer tokens, phone numbers, raw dataset rows, and unapproved source code.
  - `curriculumIndex.ts` — Retrieval index over LearnML modules, lessons, glossary entries, visualisers, and labs, plus `validateInternalRoute()` allowlist enforcement.
  - `validators.ts` — Practice question schema validation, duplicate/bounds checking, deterministic scoring, progressive hint state machine (Levels 1–4), and safe Markdown URL checks.
  - `revisionEngine.ts` — Deterministic recommendation planner combining quiz scores, lesson completion, and skipped topics.
  - `conversationStore.ts` — Bounded `localStorage` persistence with opt-in Firestore synchronization for signed-in students.
- **Server Runtime (`src/server/`, `server.ts`, `netlify/functions/tutor.ts`)**:
  - `authVerify.ts` — Verifies Firebase ID tokens via Firebase Auth REST `accounts:lookup` and computes privacy-safe SHA-256 guest identifiers.
  - `quotaStore.ts` — Mutex-serialized quota manager supporting `chat`, `practice`, and `interview` daily UTC buckets, 30-second `requestId` idempotency, automatic rollback on upstream failure, and atomic file persistence with serverless memory fallback.
  - `geminiTutor.ts` — Uses `@google/genai` `ai.interactions.create` (`store: false`), strict model name validation, 25s timeout, 1 transient retry, and untrusted input delimiters.
  - `apiApp.ts` — Shared Express router mounted under `/api/tutor`, `/.netlify/functions/tutor/tutor`, `/.netlify/functions/tutor`, and `/tutor`.
- **UI Layer**:
  - `src/services/AskLearnMLContext.tsx` — Centralized tutor state, abort/retry control, Bearer token headers, explicit code-share confirmation gate, and safe non-executing code inserter.
  - `src/components/AskLearnMLDrawer.tsx` — Responsive floating trigger and drawer/bottom-sheet.
  - `src/components/SafeMarkdown.tsx` — Pure React Markdown renderer with zero `dangerouslySetInnerHTML`.
