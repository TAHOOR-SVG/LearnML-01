# LearnML — Phase 08 Report

**Phase:** Mandatory Authentication, Premium About Page & Independent Student Experience  
**Direction:** Individual, self-paced Machine Learning learning platform (institution/organization/mentor/batch management cancelled per product direction)

## Summary of Implemented Changes

### 1. Server-Side Environment & Mandatory API Auth
- Migrated all server-side Gemini credential resolution to the exact environment variable **`GEMINI_API_KEYS`** via `resolveGeminiApiKey()` in `src/server/geminiTutor.ts` (supports a single key or comma-separated list, selecting the first valid non-placeholder trimmed key).
- Preserved strict `GEMINI_MODEL` regex validation (`/^gemini-[a-z0-9.-]{2,48}$/i`) so malformed values are never returned by `/api/tutor/health`.
- Removed all guest AI access and guest quota buckets from `src/server/authVerify.ts`, `src/server/quotaStore.ts`, `src/server/apiApp.ts`, and `src/tutor/types.ts`.
- Enforced `requireAuth` returning HTTP `401` (`{ error: 'Please sign in to use Ask LearnML.', code: 'auth_required', requiresAuth: true }`) before input processing on `/usage`, `/chat`, `/explain`, `/hint`, `/code-review`, `/generate-practice`, and `/interview`. Kept `GET /api/tutor/health` public with no secrets.
- Updated `.env.example` to `GEMINI_API_KEYS=` and removed `AI_GUEST_DAILY_REQUEST_LIMIT`.

### 2. Mandatory Client Authentication & Protected Routes
- Refactored `src/services/AuthContext.tsx` to derive sessions strictly from real Firebase Authentication, removing guest mock logins, `isGuest`, and demo `alert(...)` password reset fallbacks.
- Added `emailVerified`, `resendVerificationEmail()`, and `updateDisplayName()` (persisted to Firebase Auth `updateProfile` and Firestore user profile).
- Email signup triggers `sendEmailVerification` non-blockingly. Legacy local progress migration remains available after real sign-in.
- Created `src/components/ProtectedRoute.tsx` and `src/utils/authRedirect.ts` (`sanitizeInternalRedirect`, `isPublicRoute`) blocking external URLs, protocol-relative URLs, backslashes, control characters, JS/data schemes, and auth-page redirect loops.
- Updated `src/App.tsx` so only public routes (`/`, `/about`, `/login`, `/signup`, `/forgot-password`, `/verify-email`, `/reset-password`, `/privacy`, `/terms`) are accessible without signing in. Every learning, visualiser, experiment, studio, Python, quiz, interview, progress, profile, and settings route requires authentication.
- Mounted `<AskLearnMLDrawer />` strictly when authenticated and gated `/api/tutor/usage` fetches inside `src/services/AskLearnMLContext.tsx`.

### 3. Visitor vs Authenticated Experience, Navigation & Footer
- Split `src/components/Navbar.tsx`: visitors see `LearnML` | `Home`, `About` | `Sign In`, `Get Started`; signed-in learners see the 5 primary destinations, progress indicator, and More menu with `Sign Out`.
- Hidden `src/components/MobileBottomNav.tsx` for signed-out visitors.
- Redesigned `src/components/Footer.tsx` as a clean 3-column light editorial footer (`Quick Links`, `Information` including `About`, `Privacy Policy`, `Terms and Conditions`, `GitHub`), omitted inside focused workspaces, with subtle creator copyright line only.
- Split `src/pages/HomePage.tsx` into a public visitor landing experience (hero, live dynamic registry stats from `getPlatformStats()`, 5-stage learning journey preview, sign-up callout) and the personalised authenticated student dashboard (`Welcome back, {firstName}`, continue learning bar, 3 path cards, live Digit Canvas demo).

### 4. Redesigned Auth, Legal & Premium About Pages
- Added custom SVG illustrations: `src/assets/AuthNotebookIllustration.tsx` and `src/assets/AboutEcosystemIllustration.tsx` (with replayable `Data → Pattern → Model → Prediction` animation respecting `prefers-reduced-motion`).
- Redesigned `LoginPage`, `SignupPage`, and `ForgotPasswordPage` with zero guest buttons and full redirect preservation.
- Added `VerifyEmailPage` (`/verify-email`), `ResetPasswordPage` (`/reset-password` supporting Firebase `oobCode`), `PrivacyPolicyPage` (`/privacy`), and `TermsPage` (`/terms`).
- Completely redesigned `src/pages/AboutPage.tsx` with all 9 storytelling sections, `TM` monogram developer profile (**Mulla Tahoor Irfan** / **Tahoor Mulla**), verified GitHub & repo links, expandable verified QR codes, respectful subtle InAmigos Foundation origin note, expandable verified tech stack, and dataset attributions/limitations.
- Refined `ProfilePage`, `SettingsPage`, and `MyProgressPage` to remove obsolete guest labels and surface real `emailVerified` status and resend verification actions.

## Verification Status
- `npm run lint` (client TypeScript): **Passed**
- Server TypeScript (`src/server/*.ts`, `server.ts`, `netlify/functions/tutor.ts`): **Passed**
- `npm test`: **105/105 passing** (including `src/services/phase08.test.ts` and updated `src/services/phase07.test.ts`)
- Live server checks: `GET /api/tutor/health` -> **HTTP 200** (`hasApiKey: true`, `model: gemini-3.5-flash-lite`); `GET /api/tutor/usage` & `POST /api/tutor/chat` unauthenticated -> **HTTP 401 `auth_required`**
- Chromium verification (`playwright-cli`): Public pages rendered with zero console errors and zero horizontal overflow (`1440×900`, `390×844`, `320×568`). All 9 tested protected routes redirected cleanly to `/login` preserving destination.
- Note: Interactive live Firebase sign-in/email verification and live authenticated Gemini replies require a real user session in the deployed environment and were not mocked.
