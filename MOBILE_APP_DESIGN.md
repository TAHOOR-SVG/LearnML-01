# LearnML Mobile & Tablet Application Design

## Design Identity
LearnML preserves its calm, light editorial identity on every screen size:
- Canvas: `#F9FAF7`
- Primary Ink: `#14213D`
- Primary Accent: `#086B57` (soft mint pill `#E8F6F0`)
- Highlight CTA: `#C4EF91` with `#94C66A` border (`#143A25` ink)
- Typography: `Manrope Variable` (UI & body), `Instrument Serif` (editorial accent), `IBM Plex Mono` (labels & code)
- Icons: `lucide-react` SVG icons only (no emojis)

## Navigation Architecture
1. **Top App Bar (`56px`, `md:hidden`)**
   - Signed-out `/`: `LearnML` brand mark + `Sign In` button.
   - Signed-in `/`: `LearnML` brand mark + compact progress indicator + profile avatar.
   - Internal routes: Back arrow + dynamic screen title + optional contextual action (e.g., `Ask LearnML` sparkles icon).
2. **Bottom Navigation (`md:hidden`)**
   - Exactly 5 destinations: **Home** (`/`), **Learn** (`/learn`), **Explore** (`/explore`), **Build** (`/studio`), **Profile** (`/profile`).
   - Auto-hides on signed-out screens, focused workspaces (`/learn/:moduleId/:lessonId`, `/build/python`, `/build/notebook`, `/build/projects/:projectId`, `/studio/workspace`, `/visualise/:slug`), and fullscreen overlays (including Ask LearnML).
   - Never displays two fixed bottom bars simultaneously.
3. **No Mobile Website Footer**
   - `Footer.tsx` uses `hidden md:block`, keeping mobile screens clean and app-like while preserving the full desktop footer.

## Interaction Patterns
- **Native Slide-Up `BottomSheet`**: Drag handle, backdrop blur, body scroll lock, ESC dismissal, and safe-area padding for options, lesson outlines, and iOS install instructions.
- **Segmented View Switchers**: Used in Explore (`Experiments | Algorithms | Math Lab`), Visualisers (`Visual | Explain | Controls`), and Python Playground (`Code | Output`) to keep one task prominent at a time.
- **Sticky Focused Bottom Bars**: Lesson Reader (`Previous` / `Continue` or `Take Module Quiz`) and Python Playground (`Output/Code` toggle + `Run Python` / `Stop`).
- **Safe-Area Support**: Uses `viewport-fit=cover`, `.safe-top-pad`, `.safe-bottom-nav-pad`, and `env(safe-area-inset-bottom)` with `16px` minimum input font size to prevent iOS auto-zoom.
- **Tablet & Desktop**: Breakpoints cleanly transition to the preserved multi-column editorial navigation and desktop workspace layouts from `768px` / `1024px` upward.
