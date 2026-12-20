# LearnML — UX Improvements (Phase 04.5)

This document records the exact structural, interaction, and progressive-disclosure improvements implemented on top of the committed **Phase 04 baseline** (`bac339d`) with zero new ML algorithms, zero new modules, and zero removed functionality.

## 1. Global Information Architecture & Experience Mode
- **Unified 5-destination navigation** (`Navbar.tsx`, `MobileBottomNav.tsx`, `Footer.tsx`):
  - `Home` (`/`)
  - `Learn` (`/learn`)
  - `Explore` (`/explore` — new hub uniting Real-Life Experiments, 15 Algorithm Visualisers, Math Lab, KNN Playground, and Train Your First Model)
  - `Build` (`/studio`)
  - `My Progress` (`/progress` — new hub uniting Guided Path, Academy Lessons, Quiz Scores, Smart Revision, Study Notes, Bookmarks, Experiment History, and PDF Learning Report)
- **Compact `More` menu & mobile drawer**: Holds global Experience Mode toggle, Train Your First Model, ML Glossary, Personalise Roadmap, Learning Report (PDF), and About & Datasets.
- **Persistent Experience Mode** (`src/hooks/useExperienceMode.ts`):
  - Defaults to **`Guided Mode`** (`learnml_experience_mode_v1`).
  - Switches instantaneously to **`Free Exploration`** across components without reloading or losing state.
- **Shared Guidance Primitives** (`src/components/ui/GuidedWalkthrough.tsx`):
  - `GuidedWalkthrough` (`"How does this work?"` modal: keyboard ESC/Arrow support, progress dots, Skip/Previous/Next/Replay, completion saved locally).
  - `ExperienceModeToggle` (`Guided | Free Exploration`).
  - `OutcomeCard` (`What just happened → Why → Try next`).

## 2. Screen-by-Screen Simplifications
- **Homepage (`/`)**: Condensed from 5 competing sections (`3071px`) to 3 focused sections (`1342px`): preserved Hero (`HeroStationeryIllustration`, Replay, MNIST samples, `Start Learning`, `Try a Quick Experiment`), `Choose your path` (3 equal cards), and `Continue your journey` (or 3-step onboarding strip).
- **Learn Academy (`/learn`)**: Grouped into `Stage 01 Foundations`, `Stage 02 Data & ML`, `Stage 03 Advanced Concepts`, and `Stage 04 Modern AI`. Full 16-module curriculum and cumulative mastery challenge stay collapsed in Guided Mode (`"Browse all 16 modules"` toggle) and remain immediately accessible in Free Exploration.
- **Lesson Reader (`/learn/:moduleId/:lessonId`)**: Optional math formulas and Python code blocks are wrapped in clean `<details>` disclosures in Guided Mode (`"Show optional math formula"` / `"Show optional Python example"`), expanded automatically in Free Exploration.
- **Algorithm Visualisers (`VisualiserLayout.tsx`, `visualiserStorage.ts`)**: Changed default mode from `'experiment'` to `'understand'` (`Guided Mode`). Added `"How does this work?"` walkthrough + `ExperienceModeToggle`. In Guided Mode, Level 2/3 controls, challenges, comparisons, and math/code stay tucked behind 4 clear action buttons (`Adjust settings`, `Try challenge`, `View math & code`, `Full exploration`).
- **ML Studio Hub (`/studio`) & Workspace (`/studio/workspace`)**:
  - Top entry reduced to 2 clear actions (`Start with an Example`, `Upload Your Own Data`, plus contextual `Continue previous project` when one exists).
  - Displays 3 beginner examples first (`Predict examination marks`, `Identify flowers`, `Group customers`) with `"View All 10 Datasets"`.
  - Workspace displays a **5-step Guided progress bar** (`01 Choose Data → 02 Understand → 03 Prepare → 04 Train → 05 Test`) mapped onto the full 7-stage engine (full 7-stage bar + `Guided | Standard | Advanced` tabs shown in Free Exploration).
- **Experiments & Train Model**:
  - `ExperimentShell.tsx`: Updated back link to `Explore` and added compact `ExperienceModeToggle`.
  - `DigitRecognitionPage.tsx` & `SpamDetectionPage.tsx`: Added plain-language `OutcomeCard` below live predictions.
  - `TrainModelPage.tsx`: Wrapped split/seed, Add Fruit Example form, and 18-row dataset table inside a single `<details open={!isGuided}>` block — reducing visible buttons from **47 to 13** in Guided Mode with zero lost editing capability.

## 3. Measured BEFORE vs AFTER Density (`1440×900`, visible `main` region)

| Route | Height (px) | Visible Buttons | Visible Links | Visible Inputs | Words | Nav Links |
|---|---:|---:|---:|---:|---:|---:|
| `/` (Home) | 3071 → **1342** (-56%) | 15 → **7** (-53%) | 16 → **5** (-69%) | 0 → **0** | 439 → **124** (-72%) | 8 → **5** |
| `/learn` (Academy) | 3501 → **1224** (-65%) | 20 → **8** (-60%) | 39 → **5** (-87%) | 1 → **1** | 807 → **171** (-79%) | 8 → **5** |
| `/visualise/linear-regression` | 2155 → **1386** (-36%) | 28 → **12** (-57%) | 5 → **5** | 5 → **0** (-100%) | 398 → **171** (-57%) | 8 → **5** |
| `/visualise/knn` | 2452 → **1611** (-34%) | 29 → **21** (-28%) | 5 → **5** | 7 → **2** (-71%) | 419 → **209** (-50%) | 8 → **5** |
| `/visualise/neural-network` | 2113 → **1447** (-32%) | 29 → **15** (-48%) | 6 → **6** | 3 → **0** (-100%) | 371 → **208** (-44%) | 8 → **5** |
| `/train` (Train Model) | 2413 → **2341** (-3%) | 47 → **13** (-72%) | 2 → **2** | 6 → **2** (-67%) | 425 → **332** (-22%) | 8 → **5** |
| `/studio` (ML Studio Hub) | 2208 → **1316** (-40%) | 7 → **8** | 14 → **3** (-79%) | 0 → **0** | 461 → **194** (-58%) | 8 → **5** |
| `/explore` (New Hub) | **1475** | **3** | **10** | **0** | **249** | **5** |
| `/progress` (New Hub) | **1225** | **3** | **9** | **0** | **176** | **5** |
| `/playground` (Verified) | **2699** | **41** | **2** | **0** | **519** | **5** |
| `/about` (Verified) | **1396** | **0** | **8** | **0** | **278** | **5** |

## 4. Preserved Functionality Guarantee
- All existing direct URLs remain mounted and functional (`/experiments/*`, `/visualise/*`, `/learn/*`, `/playground`, `/train`, `/quiz`, `/history`, `/about`, `/recap`, `/onboarding`, `/studio/*`).
- All 59 existing automated unit tests pass (`npm test` → `59/59 passed`).
- All Phase 01 visual design tokens, editorial typography, original `HeroStationeryIllustration`, and strict Light Theme are preserved.
