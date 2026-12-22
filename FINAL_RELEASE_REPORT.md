# Learnbit Final Release Report

## Verdict: **HOLD** (Ready to Deploy for Owner Verification; Hold Public Launch Pending Live Auth & Storage Decisions)

Code-level P0 repairs, sample verification, wording updates, academic checks, SEO landing pages, dev-only owner review downloads, dependency patches, and local unit/build/public-browser checks are **complete and verified**. Public launch remains on **HOLD** until:
1. Authenticated student flows (`/certificates`, Ask Bitty, `/learn` reader `Outline` / `Notes` / `Preferences` drawers) are exercised in a signed-in browser session on the deployed Netlify site (**BLOCKED** in container due to no live test credentials).
2. The owner accepts or resolves the permanent server-side certificate storage blocker on Starter Tier Firebase (documented in `CERTIFICATE_SYSTEM.md`).

---

## Completed Work Summary

### 1. P0 Production Authentication Repairs (`AUTH_SESSION_REPORT.md`)
- Bundled `firebase-applet-config.json` directly into server modules (`src/server/firebaseAdmin.ts`, `netlify.toml` `[functions] included_files`) instead of brittle `process.cwd()` disk reads in Netlify Functions.
- Added structured error classification in `src/server/authVerify.ts` returning HTTP `503` (`server_config_error`, `auth_provider_unreachable`) instead of misleading HTTP `401` sign-in prompts, with Identity Toolkit `accounts:lookup` fallback.
- Created `src/services/authFetch.ts` (`waitForAuthUser`, `fetchWithAuthRetry`) and wired it into `certificationApi.ts` and `AskLearnMLContext.tsx` to await `authStateReady()` and perform a single forced `getIdToken(true)` retry on `401` (excluding `token_revoked`).
- Separated `loading`, `signed-out`, `error`, and `loaded` states in `CertificatesPage.tsx` and `MyCertificatesPage.tsx`.

### 2. P0 Lesson Reader Controls & Polish (`AUTH_SESSION_REPORT.md`)
- Resolved CSS `transform` fixed-positioning trap by switching `.anim-sheet-up` / `.anim-fade-lift` from `both` to `backwards` (`src/index.css`) and portaling `BottomSheet` (`z-[120]`) and `GlossaryTermPopover` (`z-[130]`) to `document.body`.
- Created `src/learning/components/ReaderPanels.tsx` and wired all **16 curriculum modules** into `FullCurriculumOutline`, UID-isolated `ReaderNotesPanel` (debounced autosave + Saved/Saving/Failed badge + `# Learnbit Personal Study Notes` Markdown export), and `ReaderPreferencesControls`.

### 3. Sample Verification & Accurate Wording (`CERTIFICATE_SYSTEM.md`)
- Added dedicated, clearly watermarked **Sample Certificate Preview** state exclusively for `VRF-SAMPLE-PREVIEW-01` (always `verified: false`, never valid).
- Standardized **Certificate of Achievement** and *"Issued by Learnbit to recognise demonstrated proficiency through its final assessment."* across `programs.ts`, `VerifyCertificatePage.tsx`, `CertificatePreviewCard.tsx`, `TermsPage.tsx`, and `MyCertificatesPage.tsx`.
- Corrected MovieLens description in `src/pages/AboutPage.tsx` to **content-based cosine similarity over genre vectors** matching `src/models/live.ts`.

### 4. Academic & Exam Audits (`CURRICULUM_AUDIT.md`, `QUESTION_BANK_AUDIT.md`)
- Verified `16` modules, `136` lessons, `23/23` `pythonExample` syntax checks, `13/13` standard-library runtime `expectedOutput` matches (`10` third-party ML snippets syntax-verified, runtime `BLOCKED` in container).
- Verified `208` formal exam questions (`52/52/52/52` balanced distribution, `0` duplicates, `24/24` analytical/inline math checks, `5/5` stdlib code runs).

### 5. Public SEO & Clean Sitemap (`SEO_AUDIT.md`)
- Added 6 public educational pages (`/machine-learning`, `/machine-learning-syllabus`, `/machine-learning-experiments`, `/machine-learning-certification`, `/python-for-machine-learning`, `/ai-and-machine-learning`) with `SeoHead.tsx` and footer internal links.
- Cleaned `public/sitemap.xml` to list **only** 10 public `200 OK` indexable URLs; preserved `public/google010f1391b082e7a5.html` and `public/robots.txt`.

### 6. Dev-Only Owner Downloads & Security Patches
- Added dev-only `/owner-review` page (`import.meta.env.DEV`) and `/__dev/owner-review/:filename` (`NODE_ENV !== 'production'`) serving `owner-review/*` assets outside `dist/`.
- Upgraded `react-router-dom` to `7.18.8` and `vite` to `7.3.8`; remaining `npm audit --omit=dev` finding is `xlsx` (no upstream npm fix available).
