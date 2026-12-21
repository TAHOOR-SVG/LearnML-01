# Assessment, Practice, Mock Interview & Final Exam System

## 1. Practice & Quiz Modes (`/quiz`)
- **Quick Practice & Module Tests**: Curated local question bank with topic filtering, refresh-safe active state in `localStorage`, instant explanations, and deterministic scoring.
- **AI Custom Practice Generator**: Supports `5`, `10`, or `15` questions across `beginner`, `intermediate`, or `advanced` difficulty and mixed/MCQ/True-False/numerical/scenario/predict-output/identify-mistake types, validated via `src/tutor/validators.ts`.
- **Progressive Hints**: 4-stage ladder (`Concept` → `Next Step` → `Partial Example` → `Guided Solution`).

## 2. ML Mock Interview Studio (`/practice/interview`)
- Text-based practice across 6 tracks (`Beginner ML`, `Intermediate ML`, `Advanced ML`, `College Viva Preparation`, `Data Science Internship`, `Python & ML Foundations`), labelled **Educational practice guidance**.
- Requires sign-in (`1/day` quota) and stores completed summaries to Firestore.

## 3. Formal Certification Final Examination (`/certificates/final-exam/:courseId`)
- **Access Model**: Open to any signed-in student regardless of lesson/lab completion (`0%–100%`).
- **Format**: `50` server-selected multiple-choice questions (`2` marks each, `100` total marks, `60` minutes, no negative marking).
- **Pass Rule**: Strict integer check `marksEarned * 100 >= totalMarks * 80` (`>= 80%`, i.e., `>= 40/50` correct). Passing never auto-completes skipped lessons.
- **Cooldown & Attempt Limits**: Failed attempts enforce a **30-minute** cooldown and a rolling maximum of **3 attempts per 24 hours**.
- **Assessment Integrity**: Answer keys (`correctOptionIndex`, `explanation`) never leave the server during active attempts, AI tutor endpoints return `403 exam_active`, duplicate submissions are idempotent, and passed candidates confirm their exact certificate display name before issuance.

## 4. Personalised Revision (`/learn/revision`)
- Deterministic rule engine (`src/tutor/revisionEngine.ts`) prioritizing missed quiz topics, in-progress modules, spaced foundation review, and beginner starters.
