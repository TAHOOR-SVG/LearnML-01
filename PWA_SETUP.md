# LearnML PWA Setup & Caching Policy

## Overview
LearnML ships as a safe, installable Progressive Web App using `vite-plugin-pwa` in `generateSW` mode with `registerType: 'prompt'`. Development mode keeps the service worker disabled (`devOptions.enabled: false`) to prevent stale caching during local development.

## Manifest Configuration (`dist/manifest.webmanifest`)
- `id`: `/`
- `name` / `short_name`: `LearnML`
- `start_url` / `scope`: `/`
- `display`: `standalone`
- `orientation`: `portrait-primary`
- `theme_color`: `#086B57`
- `background_color`: `#F9FAF7`
- `icons` (separate `any` and `maskable` entries):
  - `/pwa-192x192.png` (`192×192`, `image/png`, `any`)
  - `/pwa-512x512.png` (`512×512`, `image/png`, `any`)
  - `/pwa-maskable-512x512.png` (`512×512`, `image/png`, `maskable`, solid `#086B57` background with safe padding)
- Apple Touch Icon: `/apple-touch-icon.png` (`180×180`, PNG, linked from `index.html`)
- Vector Favicon: `/icon.svg`

## Security & Caching Boundaries
LearnML strictly avoids caching private, authenticated, or live backend traffic:
- **Precached**: Static shell assets (`js`, `css`, `html`, `svg`, `png`, `woff2`), up to `3 MiB` per file.
- **Excluded from Precache**: `**/pyodide/**`, `**/*.wasm`, and `**/models/**`.
- **Navigation Fallback Denylist**: `/api/*`, `/.netlify/*`, and `/__/auth/*`.
- **`NetworkOnly` Runtime Rules** (never cached):
  - `/api/*`
  - `/.netlify/*`
  - `identitytoolkit`, `securetoken`, `firestore.googleapis`, `firebaseio`, and `generativelanguage` hosts.
- **Fonts**: Google Fonts stylesheets use `StaleWhileRevalidate`; font files use `CacheFirst`.
- **Mandatory Authentication Preserved**: Going offline never bypasses Firebase authentication or `ProtectedRoute`.

## Client PWA Components
- `src/hooks/usePWAInstall.ts` — handles `beforeinstallprompt`, `appinstalled`, standalone detection, and iOS Safari detection.
- `src/hooks/useOnlineStatus.ts` — listens to browser `online` / `offline` events.
- `src/components/PWAInstallButton.tsx` — shows an `Install App` row inside the mobile Profile hub when installable (hidden when already installed; displays an iOS Safari "Add to Home Screen" `BottomSheet` guide on iPhone/iPad).
- `src/components/OfflineIndicator.tsx` — displays a discreet banner when offline clarifying that cloud sync and Ask LearnML require a connection.
- `src/components/PWAUpdateToast.tsx` — prompt-mode banner powered by `useRegisterSW` so users choose when to refresh.

## Testing Notes
- Production build (`npm run build`) generates `dist/manifest.webmanifest`, `dist/sw.js`, and Workbox assets.
- Actual home-screen installation, splash screen rendering, and update flow must be validated on HTTPS (e.g., `https://ml-learn.netlify.app/`) on real iOS Safari and Android Chrome devices.
