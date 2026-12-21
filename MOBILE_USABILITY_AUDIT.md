# Mobile Usability Audit — Phase 08.5

## Automated Viewport Sweep (Headless Chromium)
Six live public/auth routes were audited across 13 viewports (`320×568`, `360×800`, `375×812`, `390×844`, `393×852`, `412×915`, `430×932`, `768×1024`, `834×1194`, `844×390`, `1366×768`, `1440×900`, `1920×1080`) — **78 checks total**.

| Route | Mobile Overflow (`<768px`) | Mobile Footer (`<768px`) | Desktop Footer (`>=768px`) | Result |
| --- | --- | --- | --- | --- |
| `/` | None (0 px) | Hidden (`none`) | Visible | Pass |
| `/about` | None (0 px) | Hidden (`none`) | Visible | Pass |
| `/login` | None (0 px) | Hidden (`none`) | Visible | Pass |
| `/signup` | None (0 px) | Hidden (`none`) | Visible | Pass |
| `/privacy` | None (0 px) | Hidden (`none`) | Visible | Pass |
| `/terms` | None (0 px) | Hidden (`none`) | Visible | Pass |

## Key Visual Improvements Verified (`390×844` Before → After)
- **Home (`/`)**: Replaced oversized hero + bulky menu + footer with a compact native header, scaled illustration, dominant above-the-fold `Get Started →` CTA, and 3-item preview strip.
- **About (`/about`)**: Replaced large vertical margins and side-by-side cramped buttons with a clean back-arrow app bar, stacked full-width buttons, and constrained workflow diagram.
- **Login & Signup (`/login`, `/signup`)**: Removed mobile website footer, tightened vertical padding, and added crisp brand badge headers inside single-screen cards.
- **Desktop (`1440×900`) & Tablet (`768×1024`)**: Verified full editorial hero, top navigation, stats cards, and illustration sample selector remain intact.

## Bugs Found & Fixed During Audit
1. `HomePage.tsx` imported non-existent `getHistory` from `storage.ts` and referenced `'digits'` instead of `'digit'`. Fixed to use async `readHistoryRecords()` from `historyDb.ts` with proper `ExperimentType` route mapping (`inputSummary` / `prediction`).
2. `ProfilePage.tsx` called non-existent `openDrawer()` on `AskLearnMLContext`. Fixed to call `setIsMinimized(false); setIsOpen(true)`.
3. `mobileRoutes.ts` `normalizePath()` left extra trailing slashes on paths like `/learn///`. Hardened with `replace(/\/+$/, '')`.
4. Initial PNG icons captured before server restart were replaced with crisp exact-dimension brand renders generated from the `LearnMLLogo` vector mark (`192×192`, `512×512`, `512×512` maskable, `180×180` apple-touch-icon).

## Console & Error Hygiene
- Zero console errors across all tested public/auth routes.
- Only standard React DevTools informational message observed in development mode.

## Remaining Verification Notes
- Authenticated routes (`/learn`, `/learn/:moduleId/:lessonId`, `/explore`, `/studio/workspace`, `/build/python`, `/build/notebook`, `/profile`, `/progress`) should be spot-checked on a real signed-in mobile session after deployment.
- Real-device touch gestures, software keyboard avoidance (especially inside `PythonEditor`), and notch/safe-area spacing should be confirmed on physical iOS and Android devices.
