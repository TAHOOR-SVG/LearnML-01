# LearnML · Interactive Machine Learning Education Platform

**Developed by Mulla Tahoor Irfan**
Third Year – Electronics & Computer Science, Anjuman-I-Islam’s Kalsekar Technical Campus
AI & Machine Learning Internship · InAmigos Foundation · Task 02

- **Live Website:** https://ml-learn.netlify.app/
- **GitHub Repository:** https://github.com/TAHOOR-SVG/LearnML-01

---

## Key Features

- **Beginner-Friendly Guided Journey (6 Steps):** Progress tracks seamlessly across *Understand the Basics*, *Recognise Handwriting*, *Detect Spam*, *Discover Movies*, *Train Your Own Classifier*, and *Test Your Knowledge* via `localStorage` and IndexedDB.
- **Handwritten Digit Recognition (`/experiments/digit-recognition`):** Smooth mouse/touch/stylus drawing canvas with Undo/Redo, 0–9 sample strokes, real intermediate image pipeline previews (Original → Grayscale → Centered → 28×28 Grid → Neural Network activations), top-3/all-10 confidence bars, side-by-side Drawing A vs B comparison, local feedback, and saved history snapshots.
- **SMS Spam Detection (`/experiments/spam-detection`):** 8 realistic message categories, live word-level highlighting (Spam vs Legitimate vs Neutral/Unseen tokens), dual probability scores, side-by-side context comparison, educational disclaimers, and privacy-preserving opt-in history logging.
- **Movie Recommendation System (`/experiments/movie-recommendation`):** Search across 9,708 MovieLens titles with genre chips, release-year filters, custom SVG genre cards, visual taste profile bars, expandable "Why this movie?" breakdowns, and baseline comparison.
- **Interactive KNN Playground (`/playground`):** Drag points or the white test ring directly, add/remove points, explore 5 curated presets (*Well-Separated*, *Overlapping*, *Outliers*, *Imbalanced*, *Circular*), animate the 5 KNN steps with Play/Pause/Next, and solve 4 state-validated challenges.
- **Train Your Own Classifier (`/train`):** Build and edit an Apple vs Orange dataset, train an L2-regularized Logistic Regression model with leakage-free train/test splits, inspect 2D decision boundaries and epoch loss curves, and test the "Simulate Incorrect Labels" experiment.
- **Interactive Lessons (`/learn`) & 27-Question Quiz (`/quiz`):** 12 concise lessons with interactive concept widgets and inline checks, paired with Quick (5) and Full (10) randomized quizzes, misconception feedback, lesson links, and Retry Missed Questions mode.
- **Experiment History (`/history`) & PDF Learning Report:** IndexedDB-backed run history with thumbnails, 2-run side-by-side comparison, CSV export, print view, and multi-page PDF download (`jspdf`), plus scannable QR codes on `/about`.

---

## Local Development

Requires **Node.js 22+** and `npm`:

```bash
npm install
npm run dev      # Starts Vite dev server on http://localhost:3000
npm test         # Runs Node unit tests (src/**/*.test.ts)
npm run lint     # Runs TypeScript check (tsc --noEmit)
npm run build    # Produces production bundle in dist/
```

---

## Models & Dataset Attribution

All inference and training run **100% locally in your browser**—no external AI APIs, user accounts, or environment secrets are required.

1. **MNIST Handwritten Digits** — LeCun, Cortes & Burges. Two-hidden-layer MLP (`784 → 96 → 48 → 10`) trained on 60,000 examples (`97.51%` accuracy on 10,000 test images).
2. **UCI SMS Spam Collection** — Almeida & Hidalgo (`https://doi.org/10.24432/C5CC84`). TF-IDF + Multinomial Naive Bayes over 7,722 tokens (`4,103` train / `1,026` test, `98.34%` test accuracy). Educational demonstration only—not for real security verification.
3. **MovieLens latest-small** — GroupLens, Harper & Konstan 2015 (`https://doi.org/10.1145/2827872`). 9,708 films ranked by content-based genre cosine similarity and rating-count tie-breakers. Dataset terms remain in `public/models/MovieLens.txt`.

---

## Netlify Deployment

Connect the GitHub repository to Netlify (or deploy `dist/` manually):

- **Build command:** `npm run build`
- **Publish directory:** `dist`
- **SPA Routing:** Handled by `public/_redirects` and `netlify.toml`.
