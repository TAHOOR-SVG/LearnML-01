# LearnML Design System

**Aesthetic Direction**: Playful Editorial Minimalism with Soft Neobrutalist Accents — strict Light Mode only (`color-scheme: light`).

## 1. Colour System

| Token | Hex | Role |
|---|---|---|
| `--bg-page` | `#F9FAF7` | Warm paper page canvas |
| `--bg-secondary` | `#F3F6F2` | Subtle elevated surface / recommended highlight |
| `--surface` | `#FFFFFF` | Primary cards, interactive panels, inputs |
| `--text-primary` | `#14213D` | Primary navy headings & key figures |
| `--text-secondary` | `#334155` | Readable slate body text |
| `--text-muted` | `#52615D` | Captions, axis labels, metadata |
| `--green-primary` | `#086B57` | Brand emerald, editorial italic accent, active states |
| `--green-interactive` | `#0F766E` | Interactive focus & secondary hover accents |
| `--green-deep` | `#075447` | Deep forest borders & active check strokes |
| `--cta-bg` | `#C4EF91` | Soft lime primary CTA fill |
| `--cta-hover` | `#B5E880` | Primary CTA hover fill (`translateY(-2px)`) |
| `--cta-pressed` | `#A9DB73` | Primary CTA pressed fill |
| `--cta-border` | `#94C66A` | Soft neobrutalist bottom edge & border |
| `--cta-text` | `#143A25` | High-contrast text on lime CTA |
| `--border-default` | `#DCE4DF` | Standard card & control borders |
| `--border-strong` | `#BCD2C7` | Mint-tinted & emphasized card borders |

### Pastel Category Tokens

| Surface | Fill | Border | Used For |
|---|---|---|---|
| Soft Mint | `#E8F6F0` | `#BCD2C7` | Digit Recognition, Safe SMS, Lessons |
| Soft Peach | `#FFF0E3` | `#E8C5AB` | Spam Detection, Everyday Analogies |
| Soft Lavender | `#F0EBFF` | `#CEC2EF` | Movie Recommendation |
| Soft Blue | `#EAF2FF` | `#C5D8F5` | KNN Playground & Live Mini Preview |
| Soft Yellow | `#FFF6D9` | `#E5CF8B` | Train Your Own Model |
| Soft Pink / Rose | `#FCEBF2` | `#EABBC9` | Knowledge Quiz / Destructive Confirmations |

## 2. Typography

- **Primary Sans & Display**: `Manrope Variable` (`@fontsource-variable/manrope`)
- **Editorial Italic Accent**: `Instrument Serif` (`.editorial-accent` — emerald italic accent words in page/section headings)
- **Technical & Numeric**: `IBM Plex Mono` with `tabular-nums` on all scores, coordinates, accuracies, and step numbers
- **Scale**:
  - Hero Display H1: `42px` (mobile) → `72px` (desktop), `font-extrabold`, tracking `-0.03em`
  - Page H1: `30px` (mobile) → `42px` (desktop)
  - Section H2: `26px–32px`, `font-extrabold`
  - Card H3: `16px–18px`, `font-bold`
  - Body: `14px–16px`, `line-height: 1.55`

## 3. Layout & Spacing

- **Container Max Width**: `1200px` (`MainLayout`, `Navbar`, `Footer`)
- **Navbar**: `72px` height desktop bar (`Home`, `Learn`, `Activities`, `Playground`, `Train`, `Practice` + `ProgressIndicator` + `More` dropdown)
- **Mobile Bottom Navigation**: Fixed `5` items (`Home`, `Learn`, `Labs`, `Practice`, `More` drawer for Playground, Train, History, PDF Report, Progress Recap, About)
- **Responsive Grids**: Two-column experiment stage (`Try It` left + `ResultPanel` right) collapsing cleanly to single-column stack below `lg`.

## 4. Reusable Components (`/src/components/ui/DesignSystem.tsx`)

- **Buttons**: `PrimaryButton`, `PrimaryLinkButton` (`.cta-lime`), `SecondaryButton`, `IconButton` (minimum `38px–48px` touch targets)
- **Headers**: `PageHeader` (kicker, split title with `.editorial-accent`, subtitle, optional right action)
- **Surfaces**: `ExperimentPanel`, `ResultPanel` (`mint | peach | lavender | yellow | blue | rose | white`), `ActivityCard` (with `done` & `recommended` `NEXT UP` badge)
- **Controls**: `InputField`, `SelectField`, `Slider`, `Toggle`, `Tabs`, `Accordion`, `Pagination`
- **Feedback & Data**: `ProgressIndicator`, `StatusBadge`, `LoadingState`, `ErrorState`, `EmptyState`, `ConfirmationDialog`, `DataTable`, `Tooltip`, `ToastBanner`

## 5. Custom Editorial Illustrations & Motion

- **Illustrations** (`/src/assets/ExperimentIllustrations.tsx`): `HeroStationeryIllustration` (animated with `framer-motion`: graph paper → drawn digit stroke → curved dashed arrow → 7×7 pixelated grid → lime checkmark + `Replay` button), `DigitExperimentSvg`, `SpamExperimentSvg`, `MovieExperimentSvg`, `KnnExperimentSvg`, `AppleFruitSvg`, `OrangeFruitSvg`, `QuizIntroSvg`, `EmptyHistorySvg`, `NotFoundIllustrationSvg`.
- **Accessibility & Reduced Motion**: Root wrapped in `<MotionConfig reducedMotion="user">` alongside CSS `@media (prefers-reduced-motion: reduce)` guards and `color-scheme: light`.
