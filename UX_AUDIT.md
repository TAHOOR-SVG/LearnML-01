# LearnML — UX Audit (Phase 04.5 Baseline)

This audit captures quantitative DOM density metrics, visual screenshot inspection, and usability findings recorded against the committed **Phase 04 baseline** (`bac339d`) at `1440×900` desktop and `390×844` mobile in a live browser (`playwright-cli`).

## 1. Quantitative Baseline Measurements (`1440×900`, `main` region)

| Route | Screen | Page Height (px) | Buttons | Links | Inputs | Words | Top Nav Links |
|---|---|---:|---:|---:|---:|---:|---:|
| `/` | Home | 3071 | 15 | 16 | 0 | 439 | 8 |
| `/learn` | Learn Academy | 3501 | 20 | 39 | 1 | 807 | 8 |
| `/learn/m01-intro-ai` | Lesson Reader | 4575 | 35 | 13 | 1 | 676 | 8 |
| `/visualise` | Visualiser Hub | 2620 | 33 | 32 | 1 | 494 | 8 |
| `/visualise/linear-regression` | Linear Regression Visualiser | 2155 | 28 | 5 | 5 | 398 | 8 |
| `/visualise/knn` | KNN Visualiser | 2452 | 29 | 5 | 7 | 419 | 8 |
| `/visualise/neural-network` | Neural Network Visualiser | 2113 | 29 | 6 | 3 | 371 | 8 |
| `/experiments` | Experiments Hub | 1361 | 0 | 8 | 0 | 221 | 8 |
| `/experiments/digit-recognition` | Digit Recognition | 2144 | 21 | 2 | 1 | 303 | 8 |
| `/experiments/spam-detection` | Spam Detection | 2500 | 21 | 2 | 3 | 457 | 8 |
| `/experiments/movie-recommendation` | Movie Recommendation | 2483 | 33 | 2 | 1 | 452 | 8 |
| `/playground` | KNN Playground* | 900 | 0 | 0 | 0 | 3 | 8 |
| `/train` | Train Model | 2413 | 47 | 2 | 6 | 425 | 8 |
| `/quiz` | Quiz & Assessment | 1032 | 2 | 0 | 0 | 104 | 8 |
| `/studio` | ML Studio Hub | 2208 | 7 | 14 | 0 | 461 | 8 |
| `/studio/datasets` | Sample Datasets | 2216 | 34 | 1 | 0 | 380 | 8 |
| `/history` | Activity History | 1106 | 8 | 2 | 1 | 85 | 8 |
| `/about` | About & Datasets* | 900 | 0 | 0 | 0 | 0 | 8 |

\* `/playground` and `/about` were still lazy-loading their JS chunks when measured at 250 ms; both must be verified explicitly with `waitForSelector("h1")` in post-fix testing.

## 2. Prioritised Usability Defects

### P0 — Critical Navigation & Entry Friction
1. **Top navigation overload (8 competing links + More)**: Desktop header shows `Home, Learn, Visualise, Studio, Activities, Playground, Train, Practice`. First-time learners cannot distinguish `Activities`, `Playground`, `Visualise`, and `Train`.
2. **Mobile vs desktop destination mismatch**: Mobile bottom bar displays `Home | Learn | Visualise | Labs | More`, hiding `Studio (Build)` and `My Progress` inside `More` and changing labels between viewports.
3. **No global experience mode (`Guided Mode` vs `Free Exploration`)**: Beginners are immediately dropped into full parameter panels and technical metrics across visualisers, `/train`, and `/studio/workspace`.

### P1 — High Cognitive Load & Missing Progressive Disclosure
4. **Homepage overcrowding (`3071px`, 15 buttons, 16 links, 5 competing sections)**: Stacks Hero, 8 Activity cards, 3 Lab cards, an embedded mini KNN SVG playground, and a duplicate bottom CTA banner.
5. **Learn Academy information dump (`3501px`, 39 links, 807 words)**: Simultaneously renders onboarding banner, resume card, stats bar, 4 quick-tool cards, search bar, and all 16 modules.
6. **Algorithm visualisers default to Experiment Mode (`28–29 buttons`, `5–7 inputs`)**: `VisualiserLayout` defaulted to `Mode 02 · Experiment`, exposing sliders, live equation cards, MSE/MAE/R², optimal OLS reference, and full canvas all at once.
7. **Train Model & Experiment button overload**: `/train` exposes **47 buttons**, `/experiments/movie-recommendation` **33 buttons**, and Digit Recognition / Spam Detection **21 buttons** each with minimal `"What happened → Why → Next step"` framing.
8. **ML Studio entry & 7-stage complexity**: `/studio` displays 3 entry cards + 4 guided project cards + 4 tool cards (`14 links`, `461 words`). `/studio/workspace` exposes all 7 pipeline stages and `Guided | Standard | Advanced` upfront.

### P2 — Guidance, Language & Mobile Ergonomics
9. **Missing contextual `"How does this work?"` walkthroughs**: Interactive screens lack a short, dismissible, replayable 3–5 step spotlight/guide.
10. **Mobile visual & scroll weight**: On `390×844` home, the hero illustration is tall enough to push primary path cues below the fold. Lesson reader, visualisers, and studio controls need consistent `≥44×44` px tap targets and bottom-friendly disclosures.
11. **Inconsistent outcome framing**: Experiments show predictions/metrics without a unified plain-language `What happened → Why → Try something different → Next step` wrap-up.

### P3 — Polish & Verification Gaps
12. **Recharts `-1` container dimension warning**: Occasional warning during fast route mount transitions when chart wrappers lack explicit `min-w-0 min-h-[...]`.
13. **Lazy-route loading feedback**: `/playground` and `/about` needed clean verification beyond 250 ms wait to confirm seamless rendering and clear suspense fallbacks.

## 3. Target Architecture for Phase 04.5
- **5-item unified navigation** on BOTH desktop and mobile: `Home`, `Learn`, `Explore`, `Build`, `My Progress` (plus compact `More` menu for secondary pages, mode switcher, and walkthrough help).
- **Persistent Experience Mode**: `Guided Mode` (default) vs `Free Exploration`, switchable anywhere without losing work.
- **3-section Homepage**, **stage-grouped Learn Academy**, **Level 1–3 progressive disclosure in Visualisers**, **5-step guided overlay in ML Studio**, and **OutcomeCard + GuidedWalkthrough** across core experiments.
- **Zero removed functionality**: Every existing route, model, dataset, lesson, Hinglish toggle, note, bookmark, and export stays intact and 1 click away.
