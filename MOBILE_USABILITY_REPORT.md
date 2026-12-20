# LearnML — Mobile Usability Report (Phase 04.5)

Verification performed in headless Chromium (`playwright-cli`) across phone, tablet, laptop, desktop, widescreen, and landscape viewports against the live running dev server (`http://localhost:3000`).

## 1. Viewport Overflow Matrix (`0` overflows across 84 checks)

Viewports tested: `320×568`, `360×800`, `375×812`, `390×844`, `412×915`, `430×932`, `768×1024`, `1024×768`, `1366×768`, `1440×900`, `1920×1080`, and landscape `844×390`.

Routes swept across all 12 viewports:
- `/` (Home)
- `/explore` (Explore Hub)
- `/learn` (Learn Academy)
- `/studio` (ML Studio Hub)
- `/progress` (My Progress)
- `/visualise/linear-regression` (Linear Regression Visualiser)
- `/train` (Train Model)

**Result**: **`0` horizontal overflows** (`document.documentElement.scrollWidth - window.innerWidth <= 1`) on all 84 viewport × route combinations.
Additional targeted mobile check at `360×800` on `/learn/m01-intro-ai`: **`0px` overflow** (`ovLesson: 0`).

## 2. Mobile Navigation & Touch Targets (`390×844`)
- Desktop and mobile now share the exact same **5 destinations**: `Home`, `Learn`, `Explore`, `Build`, `Progress` (`My Progress` on desktop).
- Measured bounding boxes for all 5 `MobileBottomNav` controls:
  - `Home`: **`76 × 48 px`**
  - `Learn`: **`76 × 48 px`**
  - `Explore`: **`76 × 48 px`**
  - `Build`: **`76 × 48 px`**
  - `Progress`: **`76 × 48 px`**
- All 5 exceed the **`44 × 44 px`** minimum touch target recommendation.
- Mobile header hamburger button is **`44 × 44 px`** and opens a clean secondary drawer with the **Experience Mode switcher**, ML Glossary, Train Your First Model, Personalise Roadmap, Learning Report (PDF), and About & Datasets.
- **Footer clearance fix**: Added `pb-20 md:pb-0` to `Footer.tsx` (and tightened mobile `<main>` bottom gap to `pb-8`) so mobile footer links never sit hidden behind the fixed 60 px `MobileBottomNav`.

## 3. Visual Inspection Notes (`after-home-mobile.png`, `after-explore-mobile.png`)
- **Home (`390×844`)**: Headline (`How machines learn`), primary lime CTA (`Start Learning`), secondary action (`Try a Quick Experiment`), and original `HeroStationeryIllustration` all fit clearly above the bottom navigation bar. Below-the-fold `Choose your path` cards and 3-step intro stack cleanly at single-column width with comfortable spacing.
- **Explore (`390×844`)**: Header, `How does this work?`, `Guided | Free Exploration`, and the recommended `Try Digit Lab` card appear cleanly above the fold. Real-Life Experiments, Algorithm Visualisers, and Playgrounds stack cleanly without crowding.
- **Full-page screenshot note**: In Playwright `fullPage: true` captures, `position: fixed; bottom: 0` bars stitch at the initial viewport height (`y = 844 px`). This is normal Chromium stitching behavior and does not reflect runtime scroll occlusion.

## 4. Known Honest Limitations
- Verification was performed in headless Chromium desktop emulation, **not on physical iOS Safari or Android Chrome touch hardware**. Real-device pinch/zoom, virtual keyboard behavior inside text inputs, and notched safe-area insets should be spot-checked manually before public campus rollout.
- Long mathematical tables and 16-column uploaded CSVs use local container horizontal scrolling (`overflow-x-auto`) by design to preserve column legibility on narrow phones.
