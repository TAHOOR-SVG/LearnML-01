# Assessment, Practice & Mock Interview System

## Practice & Quiz Modes (`/quiz`)
- **Quick Practice & Module Tests**: Curated local question bank with topic filtering, refreshed-safe active quiz state in `localStorage`, instant explanations, and deterministic scoring.
- **AI Custom Practice Generator**: Supports `5`, `10`, or `15` questions across `beginner`, `intermediate`, or `advanced` difficulty and mixed/MCQ/True-False/numerical/scenario/predict-output/identify-mistake types.
- **Validation Pipeline (`src/tutor/validators.ts`)**: Every AI-generated question must pass structural validation, prompt uniqueness, option uniqueness, `correctIndex` bounds, explanation presence, and numeric answer checks before being shown. Validated items display the **AI-generated practice** label.
- **Progressive Hints**: 4-stage ladder (`Concept` → `Next Step` → `Partial Example` → `Guided Solution`) discouraging immediate answer reveals.

## ML Mock Interview Studio (`/practice/interview`)
- Text-based (no microphone required) practice across 6 tracks: Beginner ML, Intermediate ML, Advanced ML, College Viva Preparation, Data Science Internship, and Python & ML Foundations.
- One question at a time (`5` or `10` questions), rubric feedback (`accuracyScore`, `clarityScore`, strengths, missing points, improved sample answer), final summary, and linked LearnML curriculum lessons.
- Explicitly labelled **Educational practice guidance** (never an official hiring or exam score).
- Requires sign-in (`1/day` quota) and saves summaries to Firestore when authenticated.

## Personalised Revision (`src/tutor/revisionEngine.ts`)
- Generates `Recommended for You` cards on `/learn/revision` using deterministic rules: missed quiz scores (high priority), partially completed modules (medium priority), spaced review of completed foundations (low priority), and starter foundations for new learners.
- Includes transparent human-readable reasons plus `Open Lesson`, `Ask Tutor`, and `Later`/restore skipped controls.
