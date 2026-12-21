# LearnML — Authentication Access Matrix

| Route / Endpoint | Access Level | Unauthenticated Behavior | Authenticated Behavior |
|---|---|---|---|
| `/` | Public | Visitor landing page with dynamic counts, journey preview, `Start Learning` (`/signup`), `Explore LearnML` (`/about`) | Personalised student dashboard with greeting, continue bar, 3 path cards, quick digit demo |
| `/about` | Public | Full 9-section About LearnML page; stage cards route to `/login` with `state.from` | Full 9-section About LearnML page; stage cards navigate directly |
| `/login` | Public | Email/password & Google sign-in (zero guest login); honors sanitized `state.from` | Redirects to sanitized `state.from` or `/` |
| `/signup` | Public | Registration with password match check, Terms/Privacy consent, Google signup | Redirects to `/onboarding` or sanitized `state.from` |
| `/forgot-password` | Public | Firebase password reset email request form | Accessible |
| `/reset-password` | Public | Validates Firebase `oobCode` and confirms new password | Accessible |
| `/verify-email` | Auth prompt | Redirects to `/login` | Shows real `emailVerified` state, check button, resend button |
| `/privacy` | Public | Draft Privacy Policy page | Accessible |
| `/terms` | Public | Draft Terms & Conditions page | Accessible |
| `/explore`, `/progress`, `/profile`, `/settings`, `/recap`, `/onboarding` | **Protected** | Redirects to `/login` preserving full internal destination | Full student workspace |
| `/learn`, `/learn/*` | **Protected** | Redirects to `/login` preserving full internal destination | Interactive Academy, lessons, glossary, bookmarks, notes, revision |
| `/visualise`, `/visualise/*` | **Protected** | Redirects to `/login` preserving full internal destination | All 15 visualisers & Mathematics Lab |
| `/studio`, `/studio/*` | **Protected** | Redirects to `/login` preserving full internal destination | No-Code ML Studio |
| `/build/python`, `/build/notebook`, `/build/projects`, `/build/projects/:projectId` | **Protected** | Redirects to `/login` preserving full internal destination | Browser Python Playground, Notebook, Guided Projects |
| `/experiments`, `/experiments/*`, `/playground`, `/train`, `/history` | **Protected** | Redirects to `/login` preserving full internal destination | Interactive ML experiments & training tools |
| `/quiz`, `/practice/interview` | **Protected** | Redirects to `/login` preserving full internal destination | Quizzes & Mock Interview Practice |
| `GET /api/tutor/health` | Public | HTTP `200` with non-secret availability status & sanitized model name | HTTP `200` |
| `GET /api/tutor/usage` | **Protected** | HTTP `401` (`auth_required`) | HTTP `200` with authenticated daily quota |
| `POST /api/tutor/chat` | **Protected** | HTTP `401` (`auth_required`) | Rate-limited Gemini tutor response (20/day UTC) |
| `POST /api/tutor/explain` | **Protected** | HTTP `401` (`auth_required`) | Rate-limited concept explanation |
| `POST /api/tutor/hint` | **Protected** | HTTP `401` (`auth_required`) | Progressive hint response (levels 1–4) |
| `POST /api/tutor/code-review` | **Protected** | HTTP `401` (`auth_required`) | Approved code/error/output feedback |
| `POST /api/tutor/generate-practice` | **Protected** | HTTP `401` (`auth_required`) | Structured practice questions (3/day UTC) |
| `POST /api/tutor/interview` | **Protected** | HTTP `401` (`auth_required`) | Mock interview session & feedback (1/day UTC) |
