# LearnML — Content Authoring Guide

This guide explains how to safely extend LearnML's curriculum modules, interactive lessons, glossary terms, Hinglish translations, and simulations without breaking strict TypeScript rules, curriculum integrity checks, or dynamic code splitting.

---

## 1. File Layout

- `src/learning/types/curriculum.ts` — Canonical TypeScript interfaces (`CurriculumModule`, `CurriculumLesson`, `GlossaryEntry`, `HinglishLessonTranslation`, `InteractiveSimulationKey`).
- `src/learning/curriculum/helpers.ts` — `buildLesson(...)` helper ensuring every lesson populates required educational sections (`objective`, `openingQuestion`, `explanation`, `analogy`, `howItWorksSteps`, `commonMistake`, `knowledgeChecks`, `keyTakeaway`, `glossaryTerms`, `references`).
- `src/learning/curriculum/modules/m01_intro_ai.ts` … `m16_responsible.ts` — Self-contained module files dynamically imported on demand.
- `src/learning/curriculum/index.ts` — Lightweight `CURRICULUM_MODULES_META` index, `loadCurriculumModule(id)`, legacy `?lesson=` redirect map (`LEGACY_LESSON_REDIRECT`), and `searchAcademyContent(...)`.
- `src/learning/glossary/glossaryData.ts` — Master list of 114+ glossary terms (`GLOSSARY_ENTRIES`).
- `src/learning/translations/hinglish.ts` — Optional Roman-script Hinglish translations keyed by `${moduleId}/${lessonId}`.
- `src/learning/components/CurriculumSimulations.tsx` — Pure client-side interactive simulation widgets keyed by `InteractiveSimulationKey`.
- `src/learning/services/validation.ts` — Integrity validator verifying prerequisites, cycle freedom, lesson uniqueness, metadata alignment, glossary cross-links, and broken lab/term pointers.

---

## 2. Adding or Editing a Lesson

Every lesson is authored using `buildLesson(...)` inside its module file under `src/learning/curriculum/modules/`:

```ts
buildLesson({
  id: 'unique-kebab-id',
  moduleId: 'm08-evaluation',
  order: 3,
  title: 'Confusion Matrix',
  durationMinutes: 8,
  difficulty: 'Intermediate', // 'Beginner' | 'Intermediate' | 'Advanced'
  objective: 'Plain-language single sentence goal.',
  openingQuestion: 'Curiosity hook grounded in everyday reasoning.',
  explanation: [
    'Short, scannable paragraph 1.',
    'Short, scannable paragraph 2.',
  ],
  analogy: {
    title: 'Everyday analogy title',
    scenario: 'Relatable comparison explaining the core intuition.',
  },
  howItWorksSteps: ['Step 1...', 'Step 2...', 'Step 3...'],
  simulationKey: 'confusion-matrix-lab', // Optional InteractiveSimulationKey
  formula: { // Optional structured equation (NO raw HTML / KaTeX strings required)
    title: 'Precision Formula',
    expression: 'Precision = TP / (TP + FP)',
    variables: [{ symbol: 'TP', meaning: 'True Positives' }],
    workedNumericExample: '80 / (80 + 20) = 0.80',
  },
  pythonExample: { // Optional deterministic snippet
    title: 'Inspecting predictions',
    code: '...',
    simulatedOutput: '...',
    lineNotes: ['Line 1 explains ...'],
  },
  commonMistake: {
    title: 'Common trap title',
    mistake: 'What beginners often assume...',
    correction: 'What actually happens and why...',
  },
  knowledgeChecks: [
    {
      id: 'm08-l3-kc1',
      kind: 'conceptual', // 'conceptual' | 'predict-output' | 'identify-mistake' | 'applied'
      concept: 'False Positives vs False Negatives',
      prompt: 'Clear question stem',
      options: [
        { id: 'a', text: 'Option A' },
        { id: 'b', text: 'Option B' },
      ],
      correctOptionId: 'b',
      explanation: 'Why B is correct.',
      misconception: 'Why A confuses learners.',
    },
  ],
  keyTakeaway: 'Single memorable sentence.',
  glossaryTerms: ['confusion-matrix', 'precision'], // Must exist in GLOSSARY_ENTRIES!
  experimentLink: { // Optional deep link into Phase 01 interactive lab
    title: 'Test on real SMS Spam Lab',
    route: '/experiments/spam-detection',
    description: 'Try toggling safe and spam messages live.',
    ctaLabel: 'Try this in the lab',
  },
  references: [
    { title: 'Scikit-learn User Guide', source: 'scikit-learn.org', url: 'https://scikit-learn.org' },
  ],
});
```

### Mandatory Sync Step
Whenever you add, rename, or reorder lessons inside a module file:
1. Update the matching `lessonSummaries` entry inside `CURRICULUM_MODULES_META` in `/src/learning/curriculum/index.ts`.
2. Ensure every ID in `glossaryTerms` exists in `GLOSSARY_ENTRIES` (`/src/learning/glossary/glossaryData.ts`).
3. Ensure `moduleAssessment` has unique question IDs across the curriculum.

---

## 3. Adding Glossary Entries

Add new entries to `GLOSSARY_ENTRIES` in `/src/learning/glossary/glossaryData.ts`:
- `id`: kebab-case identifier (unique across all entries).
- `category`: Must be one of `'Foundations' | 'Data & Math' | 'Algorithms' | 'Evaluation' | 'Deep Learning & NLP' | 'Vision, GenAI & RL' | 'Deployment & Ethics'`.
- `definition`: Concise plain-English definition.
- `example` *(optional)*: Concrete beginner illustration.
- `formula` *(optional)*: Plain Unicode formula expression.
- `hinglish` *(optional)*: Natural Roman-Hindi explanation.
- `relatedIds`: Array of valid `GlossaryEntry.id` strings.
- `lessonLink`: Valid `{ moduleId, lessonId, label }` pointing to an existing lesson.

---

## 4. Adding Hinglish Translations

Translations live in `/src/learning/translations/hinglish.ts` keyed as `'moduleId/lessonId'`:
- Write warm, conversational **Roman-script Hinglish** while preserving standard technical terms in English (e.g., `Loss Function`, `Gradient Descent`, `Tokenisation`).
- Never leave machine-translated placeholders. Untranslated chapters automatically render an explicit English fallback banner in `LessonReaderPage.tsx`.

---

## 5. Adding New Interactive Simulations

1. Add a new key to `InteractiveSimulationKey` in `/src/learning/types/curriculum.ts`.
2. Implement the pure React component inside `/src/learning/components/CurriculumSimulations.tsx` using Phase 01 design tokens (`#FFFFFF`, `#F9FAF7`, `#DCE4DF`, `#14213D`, `#086B57`).
3. Wire the key in the `SimulationEmbed` switch statement inside `CurriculumSimulations.tsx`.
4. Avoid `dangerouslySetInnerHTML`, `window.alert`, or dark background panels inside simulation cards.

---

## 6. Validation Checklist Before Committing

Run all three commands together after any curriculum or glossary change:

```bash
npm run lint   # Runs tsc --noEmit (strict TypeScript validation)
npm test       # Runs 28 unit + curriculum integrity tests (including cycle & broken-link checks)
npm run build  # Verifies production Vite bundle & per-module chunk generation
```
