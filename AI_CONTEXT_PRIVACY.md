# AI Context Privacy & Safety

## Minimal Data Sharing
Every request to `/api/tutor/*` passes through `buildPrivacySafePayload()` (`src/tutor/contextSanitizer.ts`) and server-side `sanitizeContext()` (`src/server/apiApp.ts`).

### Included Only When Relevant
- Current page type, route, active module/lesson title, and learning objective.
- Active algorithm name and compact scalar visualiser parameters or model metrics (max 14–16 numeric/boolean/short-string keys).
- Short conversation turns (bounded to recent messages).

### Never Sent Automatically
- Raw uploaded CSV/JSON/XLSX dataset rows.
- Private study notes or full student profiles.
- Firebase tokens, cookies, API keys, emails, or phone numbers (scrubbed with `[redacted]`).
- Canvas pixel buffers or uploaded images.
- Python source code — code mentoring actions always open an **explicit preview confirmation card** before sending any excerpt.

## Student Controls
- **Detach Context**: Toggle the context pill inside Ask LearnML at any time to switch to general chat without page metadata.
- **Opt-In Cloud History**: Signed-in students can enable or disable syncing Ask LearnML conversations to Firestore in **Settings → 4B. Ask LearnML AI Privacy**.
- **Clear AI History**: Permanently clears local and cloud conversation history.
- **Safe Code Insertion**: AI-suggested Python snippets never auto-execute and require explicit student confirmation before inserting into the editor.

## Prompt Injection & Output Safety
- Student input and context are wrapped inside `<untrusted_context>` / `<untrusted_student_message>` delimiters.
- `SafeMarkdown.tsx` renders responses purely with React elements (`dangerouslySetInnerHTML` is never used) and restricts links to allowlisted LearnML internal routes via `validateInternalRoute()`.
