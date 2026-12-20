# LearnML — Visualisation Studio Architecture

## 1. Directory Structure

```text
src/visualisation/
├── algorithms/               # 15 pure, deterministic TypeScript engines (unit-tested via node:test)
│   ├── linearRegression.ts
│   ├── logisticRegression.ts
│   ├── knnVisualiser.ts
│   ├── decisionTree.ts
│   ├── randomForest.ts
│   ├── kMeans.ts
│   ├── svmVisualiser.ts
│   ├── naiveBayesText.ts
│   ├── gradientDescent.ts
│   ├── neuralNetwork.ts
│   ├── convolution.ts
│   ├── pca.ts
│   ├── reinforcementLearning.ts
│   ├── transformerAttention.ts
│   └── mathematicsLab.ts
├── components/
│   ├── AnimationControls.tsx       # Play/Pause/Step/Replay/Reset/Speed (0.25x–4x)/Timeline seek
│   ├── GradientSurface3D.tsx       # Three.js WebGL 3D surface with software-GL fast path & 2D fallback
│   ├── MiniVisualiserPreview.tsx   # Lightweight SVG card thumbnails for /visualise hub
│   └── VisualiserLayout.tsx        # Shared 3-mode frame, Hinglish switcher, snapshots, fullscreen, challenges
├── hooks/
│   └── useSimulationEngine.ts      # Universal step playback state machine with reduced-motion & cleanup
├── pages/                          # VisualiseHubPage + 15 lazy-loaded visualiser pages
├── registry/
│   └── catalog.ts                  # Single source of truth for metadata, categories & Phase 02 links
├── services/
│   └── visualiserStorage.ts        # Isolated localStorage adapter (`learnml_visualise_v1`)
├── types/
│   └── visualiser.ts               # Shared interfaces (`SimulationStep`, `VisualiserMeta`, etc.)
└── visualisation.test.ts           # 15 comprehensive Phase 03 numerical validation tests
```

---

## 2. Universal Simulation Engine (`useSimulationEngine.ts`)

- Accepts a precomputed or deterministic array of `SimulationStep<TState>` frames so stepping backward, forward, seeking, and replaying are exact and side-effect free.
- Playback speeds: `0.25x`, `0.5x`, `1x`, `1.5x`, `2x`, `4x`.
- Respects `prefers-reduced-motion` (disables autoplay and speeds up frame transitions automatically).
- Supports optional `startAtEnd?: boolean` (used by `DecisionTreeVisualiserPage` so learners see the full trained tree immediately while keeping full step-by-step Replay animation).
- Safely clears pending `setTimeout` timers on unmount and clamps `currentIndex` whenever parameter updates shorten the step sequence.

---

## 3. Shared Studio Frame (`VisualiserLayout.tsx`)

Every visualiser page renders inside `VisualiserLayout`, providing:
1. **Three Learning Modes**:
   - **Understand**: Plain-language intuition, analogies, and guided steps.
   - **Experiment**: Interactive parameters, live calculation panel, validated Challenges, predict-first What-If scenarios, and Snapshot saving/comparison.
   - **Deep Dive**: Equations, pseudocode, and reference Python snippets.
2. **Bilingual Copy**: Integrates with Phase 02's `useAcademyProgress().progress.language` (`en` / `hinglish`).
3. **Fullscreen Workspace**: Expands the interactive stage cleanly and listens for `Escape` to exit.
4. **Curriculum Return Link**: Reads `?from=/learn/...` query parameters safely and renders a contextual back-to-lesson link.

---

## 4. Storage Isolation (`learnml_visualise_v1`)

Visualiser preferences and progress are isolated from Phase 01 and Phase 02 storage keys:
- `bookmarkedSlugs`: starred algorithm studios
- `recentlyExploredSlugs`: ordered history of visited studios
- `completedChallengeIds`: validated interactive challenge completions
- `snapshots`: saved parameter/metric snapshots for side-by-side comparison

All reads and writes guard against corrupted JSON or unavailable storage gracefully.

---

## 5. Three.js 3D & 2D Fallback Strategy (`GradientSurface3D.tsx`)

- **Lazy Loading**: `GradientDescentVisualiserPage` imports `GradientSurface3D` via `React.lazy` + `Suspense` so Three.js is not bundled into initial routes.
- **Software WebGL Detection**: Probes `WEBGL_debug_renderer_info` for software renderers (SwiftShader, llvmpipe, softpipe, Basic Render). On hardware GPUs, `PMREMGenerator` + `RoomEnvironment` provides studio reflections; on software GL, lightweight ambient/directional/hemisphere lights replace PMREM for fast initial framing and brightness.
- **Cleanup & Fallback**: Disposes `controls`, `envRenderTarget`, geometries, materials, and `WebGLRenderer` on unmount. If WebGL is unsupported, gracefully invokes `onFallbackTo2D()` to present the accessible **2D Contour View** SVG.

---

## 6. Bidirectional Curriculum Integration

- `src/visualisation/registry/catalog.ts` maps each visualiser to Phase 02 `moduleId` and `lessonId` references (verified by unit tests).
- `getVisualisersForLesson(moduleId, lessonId)` prioritises exact lesson matches ahead of module-level matches.
- `LessonReaderPage.tsx` renders up to 2 bridge cards passing `?from=${encodeURIComponent('/learn/' + moduleId + '/' + lessonId)}`.
