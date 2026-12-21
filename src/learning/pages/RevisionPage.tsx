import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { usePageTitle } from '../../hooks/usePageTitle';
import { GLOSSARY_ENTRIES } from '../glossary/glossaryData';
import { loadCurriculumModule } from '../curriculum';
import { useAcademyProgress } from '../hooks/useAcademyProgress';
import { rateRevisionItem } from '../services/curriculumStorage';
import { KnowledgeCheckQuestion } from '../components/InteractiveExercises';
import type { KnowledgeCheckItem } from '../types/curriculum';
import { buildPersonalisedRevisionPlan } from '../../tutor/revisionEngine';
import { useAskLearnML } from '../../services/AskLearnMLContext';
import { Sparkles } from 'lucide-react';
import {
  EmptyState,
  ExperimentPanel,
  PageHeader,
  PrimaryButton,
  PrimaryLinkButton,
  ResultPanel,
  SecondaryButton,
} from '../../components/ui/DesignSystem';

export const RevisionPage: React.FC = () => {
  usePageTitle(
    'Smart Revision & Flashcards',
    'Deterministic 1, 3, 7, 14, and 30-day spaced repetition flashcards and missed-question practice.',
  );

  const { progress, revisionQueue, recordCheck } = useAcademyProgress();
  const { openWithPrompt } = useAskLearnML();
  const [skippedIds, setSkippedIds] = useState<string[]>([]);

  const personalisedPlan = useMemo(
    () =>
      buildPersonalisedRevisionPlan({
        completedLessonIds: progress.completedLessonKeys,
        weakTopics: revisionQueue.map((r) => r.concept),
        skippedIds,
      }),
    [progress.completedLessonKeys, revisionQueue, skippedIds],
  );

  // Flashcards deck backed by GLOSSARY_ENTRIES (first 18 core foundational concepts)
  const flashcardDeck = useMemo(() => GLOSSARY_ENTRIES.slice(0, 18), []);
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  // Resolve full KnowledgeCheckItems for due missed items
  const dueItems = useMemo(() => {
    const now = Date.now();
    return revisionQueue.filter((r) => new Date(r.nextDueIso).getTime() <= now);
  }, [revisionQueue]);

  const [resolvedChecks, setResolvedChecks] = useState<KnowledgeCheckItem[]>([]);
  const [loadingDue, setLoadingDue] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (dueItems.length === 0) {
      setResolvedChecks([]);
      return;
    }
    setLoadingDue(true);
    const modIds = [...new Set(dueItems.map((d) => d.moduleId))];
    void Promise.all(modIds.map((id) => loadCurriculumModule(id))).then(
      (mods) => {
        if (cancelled) return;
        const qMap = new Map<string, KnowledgeCheckItem>();
        for (const m of mods) {
          if (!m) continue;
          for (const les of m.lessons) {
            for (const q of les.knowledgeChecks) qMap.set(q.id, q);
          }
          for (const mq of m.moduleAssessment) qMap.set(mq.id, mq);
        }
        setResolvedChecks(
          dueItems
            .map((d) => qMap.get(d.questionId))
            .filter((x): x is KnowledgeCheckItem => Boolean(x)),
        );
        setLoadingDue(false);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [dueItems]);

  const currentCard = flashcardDeck[cardIdx % flashcardDeck.length];

  return (
    <div className="space-y-7 anim-fade-lift">
      <div>
        <Link
          to="/learn"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#52615D] hover:text-[#086B57]"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to Learning Academy</span>
        </Link>
      </div>

      <PageHeader
        kicker="Spaced Repetition · Local Queue"
        titleBefore="Smart"
        titleAccent="revision"
        subtitle="Practice core ML concept flashcards and revisit questions you missed across lessons using transparent 1, 3, 7, 14, and 30-day review intervals."
      />

      {/* Transparent Algorithm Explanation */}
      <ResultPanel tone="blue" className="py-4 sm:py-5 space-y-1.5">
        <p className="text-xs font-mono font-bold uppercase tracking-wider text-[#1E3A8A]">
          How Your Revision Schedule Works (100% Transparent)
        </p>
        <p className="text-xs sm:text-sm text-[#14213D]">
          Any Knowledge Check or Assessment question missed is queued immediately for Day-1 review.
          Rating <strong>Hard</strong> resets to 1 day; <strong>Good</strong> steps forward (`1 → 3 → 7 → 14 → 30` days); <strong>Easy</strong> jumps two intervals ahead.
        </p>
      </ResultPanel>

      {/* Personalised Revision Recommendations */}
      {personalisedPlan.length > 0 && (
        <section aria-label="Personalised revision plan" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl font-extrabold text-[#14213D]">
              Recommended for You
            </h2>
            {skippedIds.length > 0 && (
              <button
                type="button"
                onClick={() => setSkippedIds([])}
                className="text-xs font-semibold text-[#086B57] hover:underline"
              >
                Show skipped ({skippedIds.length})
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {personalisedPlan.map((rec) => (
              <div
                key={rec.id}
                className="rounded-[16px] border border-[#DCE4DF] bg-white p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[10.5px] font-mono font-bold uppercase">
                    <span
                      className={
                        rec.priority === 'high'
                          ? 'text-[#9A3412]'
                          : rec.priority === 'medium'
                            ? 'text-[#086B57]'
                            : 'text-[#52615D]'
                      }
                    >
                      {rec.priority} priority · {rec.moduleTitle}
                    </span>
                  </div>
                  <h3 className="text-sm font-extrabold text-[#14213D]">
                    {rec.lessonTitle || rec.moduleTitle}
                  </h3>
                  <p className="text-xs text-[#52615D] leading-relaxed">{rec.reason}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#EDF2EE]">
                  <Link
                    to={rec.route}
                    className="px-3 py-1.5 rounded-lg bg-[#086B57] text-white text-xs font-semibold hover:bg-[#065444]"
                  >
                    Open Lesson
                  </Link>
                  <button
                    type="button"
                    onClick={() =>
                      openWithPrompt(
                        `Help me revise "${rec.lessonTitle || rec.moduleTitle}" in 3 quick bullet points and give me 1 recall question.`,
                        {
                          pageType: 'revision',
                          moduleTitle: rec.moduleTitle,
                          lessonTitle: rec.lessonTitle,
                        },
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#CBE5D8] bg-[#E8F6F0] text-xs font-semibold text-[#086B57]"
                  >
                    <Sparkles className="w-3 h-3" />
                    Ask Tutor
                  </button>
                  <button
                    type="button"
                    onClick={() => setSkippedIds((prev) => [...prev, rec.id])}
                    className="ml-auto text-xs text-[#64736E] hover:text-[#14213D]"
                  >
                    Later
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Interactive Flashcards */}
      <section aria-label="Interactive flashcards" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-extrabold text-[#14213D]">
            Concept Flashcards ({cardIdx + 1}/{flashcardDeck.length})
          </h2>
          <SecondaryButton
            size="sm"
            onClick={() => {
              setFlipped(false);
              setCardIdx((i) => (i + 1) % flashcardDeck.length);
            }}
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Next Card</span>
          </SecondaryButton>
        </div>

        <div className="rounded-[20px] border border-[#BCD2C7] bg-white p-6 sm:p-8 space-y-5 shadow-[0_4px_14px_rgba(20,33,61,0.04)]">
          <div className="flex items-center justify-between text-xs font-mono text-[#086B57]">
            <span>{currentCard.category}</span>
            <span>{flipped ? 'ANSWER SIDE' : 'PROMPT SIDE'}</span>
          </div>

          {!flipped ? (
            <div className="py-6 text-center space-y-2">
              <p className="text-xs text-[#52615D]">Can you explain this concept cleanly before flipping?</p>
              <h3 className="text-2xl sm:text-3xl font-extrabold text-[#14213D]">
                {currentCard.term}
              </h3>
            </div>
          ) : (
            <div className="py-3 space-y-3">
              <h3 className="text-lg font-extrabold text-[#14213D]">
                {currentCard.term}
              </h3>
              <p className="text-sm sm:text-base text-[#334155] leading-relaxed">
                {currentCard.definition}
              </p>
              {currentCard.example ? (
                <p className="text-xs text-[#52615D]">
                  <strong className="text-[#14213D]">Example: </strong>
                  {currentCard.example}
                </p>
              ) : null}
              {currentCard.hinglish ? (
                <p className="rounded-[10px] border border-[#BCD2C7] bg-[#E8F6F0]/60 px-3 py-2 text-xs text-[#143A25]">
                  <strong className="font-mono uppercase mr-1">Hinglish:</strong>
                  {currentCard.hinglish}
                </p>
              ) : null}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#DCE4DF]">
            <PrimaryButton onClick={() => setFlipped((f) => !f)}>
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>{flipped ? 'Show Term Only' : 'Flip to Reveal Meaning'}</span>
            </PrimaryButton>
            <Link
              to={`/learn/${currentCard.lessonLink.moduleId}/${currentCard.lessonLink.lessonId}`}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#086B57] hover:underline"
            >
              <span>Review {currentCard.lessonLink.label}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* Due Missed Questions Queue */}
      <section aria-label="Due revision queue" className="space-y-4">
        <div className="flex items-center gap-2">
          <Clock className="w-5 h-5 text-[#086B57]" aria-hidden="true" />
          <h2 className="text-xl font-extrabold text-[#14213D]">
            Due Concepts to Revisit ({dueItems.length})
          </h2>
        </div>

        {loadingDue ? (
          <ExperimentPanel>
            <p className="text-xs font-mono text-[#52615D]">Loading your missed questions…</p>
          </ExperimentPanel>
        ) : dueItems.length === 0 ? (
          <EmptyState
            title="Zero missed concepts overdue right now"
            description="Whenever you miss a Knowledge Check inside a lesson or Module Quiz, it enters this deterministic revision queue automatically so nothing slips through."
            action={
              <PrimaryLinkButton to="/learn">
                Continue Lessons
              </PrimaryLinkButton>
            }
          />
        ) : (
          <div className="space-y-4">
            {resolvedChecks.map((q) => {
              const sched = dueItems.find((d) => d.questionId === q.id);
              return (
                <div key={q.id} className="space-y-2">
                  <KnowledgeCheckQuestion
                    item={q}
                    onAnswered={(item, ok) =>
                      recordCheck({
                        questionId: item.id,
                        concept: item.concept,
                        moduleId: item.lessonRef.moduleId,
                        lessonId: item.lessonRef.lessonId,
                        correct: ok,
                      })
                    }
                  />
                  {sched ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 px-2 text-xs">
                      <span className="font-mono text-[#52615D]">
                        Current interval: {sched.intervalDays}d · Mistakes: {sched.mistakeCount}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[#52615D]">Schedule next review:</span>
                        {(['hard', 'good', 'easy'] as const).map((rating) => (
                          <button
                            key={rating}
                            type="button"
                            onClick={() => rateRevisionItem(sched.questionId, rating)}
                            className="px-2.5 py-1 rounded-[7px] border border-[#DCE4DF] bg-white hover:border-[#086B57] font-mono text-[11px] font-bold uppercase text-[#14213D] cursor-pointer"
                          >
                            {rating}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
