# Learnbit Release QA Matrix

## Environment Separation

Checks are explicitly separated across **Local Build/Unit Tests**, **Local Unauthenticated Browser (`http://localhost:3000`)**, **Container Constraints**, and **Live Production (`https://learnbitofficial.netlify.app/`)**.

| Area / Check | Environment | Result | Evidence / Notes |
|---|---|---|---|
| TypeScript (`npm run lint` / `tsc --noEmit`) | Local | **PASS** | Ran on final edited revision; `0` errors |
| Production build (`npm run build` / Vite + asset checks) | Local | **PASS** | `dist/` generated cleanly; `dist/owner-review` verified absent |
| Automated unit/integration suite (`npm test`) | Local | **PASS** | All **149 / 149** tests passing across 9 suites (`0` failures) |
| Production npm audit (`npm audit --omit=dev`) | Local | **PASS (with 1 upstream caveat)** | `react-router-dom@7.18.8` & `vite@7.3.8` patched (`0` critical/low/mod); `1` remaining advisory on `xlsx` (`fixAvailable: false`) |
| Python curriculum snippets (`23` examples, Python `3.11.2`) | Local / Container | **PARTIAL (`13/13` stdlib PASS; `10` BLOCKED)** | `23/23` `ast.parse` valid; `13/13` stdlib exact `expectedOutput` match; `10` require uninstalled libs (`numpy`, `pandas`, `matplotlib`, `sklearn`) |
| Exam bank verification (`208` questions) | Local / Container | **PASS (`24/24` math/inline + `5/5` stdlib code PASS; `2` BLOCKED)** | `208` unique IDs, `52/52/52/52` balanced answer distribution; `2` `numpy` execution tests `BLOCKED` by container |
| Public `verify/VRF-SAMPLE-PREVIEW-01` & `/api/verify/VRF-UNKNOWNTEST` | Local Browser (`playwright-cli`) | **PASS** | Renders **Sample Certificate Preview** (`verified: false`, watermarked); unknown ID renders `Certificate not found.` |
| All `10` sitemap URLs (`320px` & `1280px`) + `/robots.txt` + `/google010f1391b082e7a5.html` | Local Browser (`playwright-cli`) + HTTP | **PASS** | All `10` URLs return `200`, `0` console errors, `0` horizontal overflow at `320px` & `1280px` |
| Dev-only `/owner-review` & `/__dev/owner-review/*` | Local Browser (`playwright-cli`) + HTTP | **PASS** | Serves PDF/PNG/ZIP locally in dev; excluded from `dist/` and production routing |
| Authenticated browser QA (Login, `/certificates`, Ask Bitty, `/learn` reader drawers) | Local Browser / Live Netlify | **BLOCKED** (local) / **NOT RUN** (live) | No authenticated student session credentials in container; verified via unit tests and root-cause code fixes |
| Permanent server-side Firestore certificate persistence | Live Netlify | **BLOCKED** | Google-hosted Starter Tier IAM limitation (`ephemeral_tmp` fallback + optional HMAC `?sig=` token) |
| Live production Netlify smoke verification | `https://learnbitofficial.netlify.app/` | **NOT RUN** | Deployment occurs externally via owner's GitHub/Netlify pipeline |
