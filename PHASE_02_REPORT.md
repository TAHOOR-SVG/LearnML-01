# LearnML — Phase 02 Report
**Interactive Learning Academy, Personalised Roadmap & Complete 16-Module Curriculum**

- **Live Platform:** `https://ml-learn.netlify.app/`
- **Repository:** `https://github.com/TAHOOR-SVG/LearnML-01`
- **Project:** LearnML — How Machines Learn (Student Internship Project · AI & Machine Learning Internship, InAmigos Foundation · Task 02 · Mulla Tahoor Irfan)

---

## 1. Executive Summary

Phase 02 expands LearnML into a full client-side **Interactive Machine Learning Learning Academy** built inside the exact Phase 01 **Playful Editorial Minimalism** design system (`#F9FAF7` canvas, `#FFFFFF` cards, `#14213D` headings, `#334155` body, `#086B57` editorial green, `#C4EF91` lime CTAs, strict `color-scheme: light`).

All 16 modules, 136 structured lessons, 114 glossary entries, 18 simulation widgets, deterministic onboarding roadmap generator, Hinglish switcher, local bookmarks/notes with Markdown export, and transparent `1/3/7/14/30`-day spaced repetition revision queue run **100% in the browser** with zero backend dependencies, zero external AI API calls, and full preservation of all Phase 01 ML models and Netlify deployment compatibility.

---

## 2. Verified Curriculum & Feature Metrics

| Metric | Verified Count | Scope / Notes |
| :--- | :--- | :--- |
| Curriculum Modules | **16** | `m01-intro-ai` through `m16-responsible`, dynamically code-split (`26K–41K` per JS chunk) |
| Structured Lessons | **136** | ~911 estimated minutes (~15.2 hours) total guided study |
| Knowledge Check Questions | **272** | Embedded per-lesson formative checks (2 per lesson) with instant misconception feedback |
| Module Assessments | **48** | End-of-module checks (3 per module across all 16 modules) |
| Cumulative Mastery Check | **1 (16 Questions)** | Samples 1 question per module (`16` total) with recorded score history |
| Guided Interactive Exercises | **6** | Interactive `predict-output`, `numeric`, `matching`, and `ordering` formats |
| Simulation Embeds | **43 embeds (`18` engines)** | Implemented across `/src/learning/components/CurriculumSimulations.tsx` (`17` distinct simulation keys wired across lessons + `18` total engines defined) |
| Formula Explainers | **25** | Zero `dangerouslySetInnerHTML`, variable breakdowns, worked numeric inputs, Formula Bookmarking |
| Python Code Examples | **23** | Copyable snippets with deterministic simulated output previews and line-by-line notes |
| Lab Deep Links (`?from=`) | **22** | Contextual `"Try this in the lab"` links with `"Return to Lesson"` breadcrumb round-trip |
| Glossary Entries | **114** | 7 categories, zero duplicate IDs, zero broken `relatedIds`, zero broken `lessonLink` targets |
| Hinglish Translations | **27 Chapters** | Warm Roman-script Hinglish with explicit English fallback banner on remaining chapters |

---

## 3. Delivered Architecture & Routes

### Routes Added (inside `MainLayout` + Strict Light Theme)
- `/onboarding` — Optional 6-step setup wizard (familiarity, objective, daily minutes, reading language, learning style, and generated personalised roadmap preview + immediate skip option).
- `/learn` — Interactive Academy Hub with `Journey View` (4 learning phases) and `List View`, Continue Learning card, unified instant search across modules/lessons/glossary/labs, study timer counter, quick access to Glossary/Bookmarks/Notes/Revision, and the 16-Module Mastery Check.
- `/learn/:moduleId` and `/learn/:moduleId/:lessonId` — Responsive 3-zone Lesson Reader (collapsible outline on mobile + desktop left sidebar, editorial reading column with simulations/worked examples/formulas/code/exercises/checks, and right study rail with Quick Notes, Bookmark toggle, and Chapter Vocabulary).
- `/learn/glossary` — Searchable 114-term Machine Learning Glossary with category filters, A–Z jump bar, term bookmarking, and direct jump links to each concept's source lesson.
- `/learn/bookmarks` — Saved lessons, glossary terms, and formulas with quick removal and deep links.
- `/learn/notes` — Personal local study notes notebook with search, create/edit/confirm-delete flows, and `.md` (Markdown) / `.txt` export.
- `/learn/revision` — Concept flashcards (18 core decks) plus `1/3/7/14/30`-day spaced repetition queue that automatically schedules concepts answered incorrectly in lesson checks or assessments.

### Preserved Phase 01 Compatibility & Migration
- **Legacy `?lesson=` Support:** `/learn?lesson=what-is-ml` (and all 5 Phase 01 lesson IDs) redirect cleanly to their corresponding Phase 02 module lesson route.
- **Progress Migration:** Completed Phase 01 lesson IDs inside `learnml_learning_progress` migrate automatically on load into `learnml_academy_progress_v2` (`PHASE1_TO_PHASE2_LESSON_KEY`).
- **Lab Return Breadcrumb:** `/src/components/ExperimentShell.tsx` reads `?from=/learn/...` and displays a `"Return to Lesson"` action alongside `"← Back to Activities"`.
- **Homepage Behaviour:** `/src/pages/HomePage.tsx` keeps the exact Phase 01 5-section editorial layout intact; `Start Learning` navigates first-time learners (`!completed && !skipped && completedCount === 0`) to `/onboarding`, and returning learners directly to `/learn`.

---

## 4. Verification & Audit Results

| Verification Check | Status | Details |
| :--- | :--- | :--- |
| TypeScript (`npm run lint` / `tsc --noEmit`) | **Passed (0 errors)** | Verified across all Phase 01 + Phase 02 modules and UI pages |
| Production Build (`npm run build`) | **Passed** | Clean bundle with per-module dynamic chunks (`m01_intro_ai`–`m16_responsible`) |
| Automated Tests (`npm test`) | **28 / 28 Passed** | 20 Phase 01 ML/canvas/storage tests + 8 Phase 02 curriculum integrity, cycle detection, migration, roadmap, spaced repetition, notes export, search & Hinglish fallback tests (`src/learning/curriculum.test.ts`) |
| Integrity Validator (`validateCurriculumIntegrity`) | **0 Errors** | Verified 16 modules, 136 lessons, 114 glossary terms, zero broken term references, zero prerequisite cycles |
| Headless Chromium Playwright Audit | **Passed (0 errors)** | Verified Homepage -> Onboarding -> Academy Hub -> Lesson Reader -> Confusion Matrix simulation & revision auto-enqueue -> Hinglish & fallback banner -> Quick Notes -> Bookmarks -> Glossary -> Revision flashcards -> Lab `?from=` round-trip -> Legacy `?lesson=` redirect -> All Phase 01 routes |
| Multi-Viewport Overflow Audit | **0 Issues** | `scrollWidth <= clientWidth` across `1920×1080`, `1440×900`, `1366×768`, `1024×768`, `768×1024`, `430×932`, `390×844`, `360×800`, and `320×568` |
| Dark-Mode OS Emulation (`prefers-color-scheme: dark`) | **Passed** | Light background `rgb(249, 250, 247)` (`#F9FAF7`) and `#14213D` typography enforced across all views |
