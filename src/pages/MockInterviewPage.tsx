import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  MessageSquareText,
  RotateCcw,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { usePageTitle } from '../hooks/usePageTitle';
import { useAuth } from '../services/AuthContext';
import { useAskLearnML } from '../services/AskLearnMLContext';
import { retrieveCurriculumRefs } from '../tutor/curriculumIndex';
import { saveInterviewSessionToCloud } from '../tutor/conversationStore';
import { SafeMarkdown } from '../components/SafeMarkdown';
import {
  ExperimentPanel,
  PageHeader,
  PrimaryButton,
  ResultPanel,
  SecondaryButton,
} from '../components/ui/DesignSystem';
import type { InterviewFeedback, InterviewTrack, InterviewTurn, TutorDepth } from '../tutor/types';

const INTERVIEW_TRACKS: InterviewTrack[] = [
  'Beginner Machine Learning',
  'Intermediate Machine Learning',
  'Advanced Machine Learning',
  'College Viva Preparation',
  'Data Science Internship',
  'Python & ML Foundations',
];

type InterviewStage = 'setup' | 'active' | 'summary';

export const MockInterviewPage: React.FC = () => {
  usePageTitle(
    'ML Mock Interview Practice',
    'Practice Machine Learning interview and college viva questions one turn at a time with structured educational feedback.',
  );

  const { user } = useAuth();
  const { aiAvailable, preferences, getAuthHeaders, refreshStatusAndUsage } = useAskLearnML();

  const [track, setTrack] = useState<InterviewTrack>('Beginner Machine Learning');
  const [difficulty, setDifficulty] = useState<TutorDepth>('beginner');
  const [totalQuestions, setTotalQuestions] = useState<5 | 10>(5);
  const [stage, setStage] = useState<InterviewStage>('setup');

  const [turns, setTurns] = useState<InterviewTurn[]>([]);
  const [currentQuestion, setCurrentQuestion] = useState('');
  const [answerDraft, setAnswerDraft] = useState('');
  const [activeFeedback, setActiveFeedback] = useState<InterviewFeedback | null>(null);
  const [finalSummary, setFinalSummary] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const questionNumber = turns.length + 1;

  const averageAccuracy = useMemo(() => {
    const scored = turns.filter((t) => t.feedback);
    if (!scored.length) return 0;
    const sum = scored.reduce((acc, t) => acc + (t.feedback?.accuracyScore || 0), 0);
    return Math.round((sum / (scored.length * 5)) * 100);
  }, [turns]);

  const recommendedLinks = useMemo(() => {
    const missingText = turns
      .flatMap((t) => t.feedback?.missingPoints || [])
      .join(' ');
    return retrieveCurriculumRefs(`${track} ${missingText}`, 4);
  }, [track, turns]);

  const callInterviewApi = async (body: Record<string, unknown>) => {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/tutor/interview', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        track,
        difficulty,
        language: preferences.language,
        totalQuestions,
        ...body,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        data.error ||
          (res.status === 503
            ? 'Live AI mock interviews are not connected yet because the server API key is not configured.'
            : 'Could not complete this interview step.'),
      );
    }
    return data;
  };

  const handleStart = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const requestId = `iv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const data = await callInterviewApi({
        action: 'next_question',
        questionNumber: 1,
        previousQuestions: [],
        requestId,
      });
      setTurns([]);
      setActiveFeedback(null);
      setAnswerDraft('');
      setFinalSummary('');
      setCurrentQuestion(String(data.question || 'Explain the difference between supervised and unsupervised learning.'));
      setStage('active');
      void refreshStatusAndUsage();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start interview.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!answerDraft.trim() || loading) return;
    setErrorMsg(null);
    setLoading(true);
    try {
      const data = await callInterviewApi({
        action: 'evaluate_answer',
        questionNumber,
        currentQuestion,
        studentAnswer: answerDraft.trim(),
      });
      const fb = data.feedback as InterviewFeedback;
      setActiveFeedback(fb);
      setTurns((prev) => [
        ...prev,
        {
          questionNumber,
          question: currentQuestion,
          answer: answerDraft.trim(),
          feedback: fb,
        },
      ]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not evaluate your answer.');
    } finally {
      setLoading(false);
    }
  };

  const handleNextOrFinish = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      if (turns.length >= totalQuestions) {
        const transcriptSummary = turns.map((t) => ({
          question: t.question,
          accuracyScore: t.feedback?.accuracyScore || 3,
          missingPoints: t.feedback?.missingPoints || [],
        }));
        const data = await callInterviewApi({
          action: 'final_summary',
          questionNumber: totalQuestions,
          transcriptSummary,
        });
        setFinalSummary(String(data.summary || ''));
        setStage('summary');
        if (user?.uid) {
          await saveInterviewSessionToCloud(user.uid, {
            id: `interview_${Date.now()}`,
            track,
            difficulty,
            questionCount: totalQuestions,
            finalScore: averageAccuracy,
          }).catch(() => undefined);
        }
      } else {
        const data = await callInterviewApi({
          action: 'next_question',
          questionNumber: turns.length + 1,
          previousQuestions: turns.map((t) => t.question),
        });
        setCurrentQuestion(String(data.question || ''));
        setAnswerDraft('');
        setActiveFeedback(null);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to advance interview.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 anim-fade-lift">
      <div className="flex items-center justify-between gap-2">
        <Link
          to="/quiz"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#52615D] hover:text-[#086B57]"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to Practice &amp; Quizzes</span>
        </Link>
        <span className="text-[11px] font-mono text-[#086B57] font-semibold">
          Educational practice guidance
        </span>
      </div>

      <PageHeader
        kicker="Practice Studio · Mock Viva & Interviews"
        titleBefore="Practice explaining"
        titleAccent="Machine Learning."
        subtitle="Answer one realistic interview or college viva question at a time in your own words. Receive calm, structured feedback on accuracy, clarity, and missing points."
      />

      {errorMsg && (
        <div className="rounded-xl border border-[#EAC6BF] bg-[#FFF7F5] px-4 py-3 text-xs text-[#8F3A2B] space-y-2">
          <p className="font-semibold">{errorMsg}</p>
          <div className="flex flex-wrap gap-2">
            <Link to="/quiz" className="text-[#086B57] font-semibold underline">
              Try curated quizzes
            </Link>
            <Link to="/learn/revision" className="text-[#086B57] font-semibold underline">
              Open revision flashcards
            </Link>
          </div>
        </div>
      )}

      {stage === 'setup' && (
        <ExperimentPanel className="space-y-5">
          {!user && (
            <ResultPanel tone="blue" className="py-3 px-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#14213D]">
                Sign in with your student account to start daily mock interviews (1/day when signed in) and save summaries.
              </p>
              <Link
                to="/login"
                className="px-3 py-1.5 rounded-lg bg-[#086B57] text-white text-xs font-semibold hover:bg-[#065444]"
              >
                Sign In
              </Link>
            </ResultPanel>
          )}

          {aiAvailable === false && (
            <div className="rounded-xl border border-[#E7D8B1] bg-[#FFFDF6] px-4 py-3 text-xs text-[#6B4E16]">
              Live AI mock interviews require the server Gemini API key to be configured. You can still review core concepts in{' '}
              <Link to="/learn/revision" className="font-semibold text-[#086B57] underline">
                Smart Revision
              </Link>{' '}
              or take a{' '}
              <Link to="/quiz" className="font-semibold text-[#086B57] underline">
                curated practice quiz
              </Link>
              .
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1.5 text-xs">
              <span className="font-bold text-[#14213D] uppercase tracking-wider">Interview Track</span>
              <select
                value={track}
                onChange={(e) => setTrack(e.target.value as InterviewTrack)}
                className="w-full rounded-xl border border-[#DCE4DF] bg-[#F9FAF7] px-3 py-2.5 text-sm text-[#14213D]"
              >
                {INTERVIEW_TRACKS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5 text-xs">
              <span className="font-bold text-[#14213D] uppercase tracking-wider">Difficulty</span>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as TutorDepth)}
                className="w-full rounded-xl border border-[#DCE4DF] bg-[#F9FAF7] px-3 py-2.5 text-sm text-[#14213D]"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </label>
          </div>

          <div className="space-y-1.5 text-xs">
            <span className="font-bold text-[#14213D] uppercase tracking-wider">Session Length</span>
            <div className="flex gap-2.5">
              {([5, 10] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setTotalQuestions(cnt)}
                  className={`px-4 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                    totalQuestions === cnt
                      ? 'bg-[#086B57] text-white border-[#086B57]'
                      : 'bg-[#F9FAF7] text-[#14213D] border-[#DCE4DF]'
                  }`}
                >
                  {cnt} Questions
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-xl bg-[#F2F8F5] border border-[#CBE5D8] p-3 text-xs text-[#30403C]">
            <ShieldCheck className="w-4 h-4 text-[#086B57] shrink-0 mt-0.5" />
            <span>
              Text-only practice (no microphone required). Feedback is educational practice guidance — not an official hiring or exam score.
            </span>
          </div>

          <PrimaryButton
            size="lg"
            onClick={() => void handleStart()}
            disabled={!user || loading || aiAvailable === false}
            className="w-full sm:w-auto"
          >
            <MessageSquareText className="w-4 h-4" />
            <span>{loading ? 'Preparing question…' : 'Start Mock Interview'}</span>
            <ArrowRight className="w-4 h-4" />
          </PrimaryButton>
        </ExperimentPanel>
      )}

      {stage === 'active' && (
        <ExperimentPanel className="space-y-5">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="font-bold text-[#086B57]">{track}</span>
            <span className="text-[#52615D]">
              Question {Math.min(turns.length + (activeFeedback ? 0 : 1), totalQuestions)} of {totalQuestions}
            </span>
          </div>

          <div className="rounded-2xl border border-[#CBE5D8] bg-[#F2F8F5] p-5">
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#086B57] font-semibold mb-1.5">
              Interviewer Question
            </p>
            <p className="text-base sm:text-lg font-bold text-[#14213D] leading-snug">
              {currentQuestion}
            </p>
          </div>

          {!activeFeedback ? (
            <form onSubmit={handleSubmitAnswer} className="space-y-3">
              <textarea
                rows={5}
                value={answerDraft}
                onChange={(e) => setAnswerDraft(e.target.value)}
                maxLength={2000}
                placeholder="Write your answer clearly — mention intuition, an example, and trade-offs if relevant…"
                className="w-full rounded-xl border border-[#DCE4DF] bg-[#F9FAF7] focus:bg-white p-3.5 text-sm text-[#14213D] focus:outline-none focus:border-[#086B57]"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-[#64736E]">
                  {answerDraft.length}/2000 characters
                </span>
                <PrimaryButton type="submit" disabled={!answerDraft.trim() || loading}>
                  <Send className="w-4 h-4" />
                  <span>{loading ? 'Reviewing answer…' : 'Submit Answer'}</span>
                </PrimaryButton>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="rounded-xl border border-[#DCE4DF] bg-white p-3">
                  <p className="text-[11px] text-[#52615D] uppercase font-mono">Technical Accuracy</p>
                  <p className="text-2xl font-extrabold text-[#086B57]">{activeFeedback.accuracyScore}/5</p>
                </div>
                <div className="rounded-xl border border-[#DCE4DF] bg-white p-3">
                  <p className="text-[11px] text-[#52615D] uppercase font-mono">Clarity</p>
                  <p className="text-2xl font-extrabold text-[#14213D]">{activeFeedback.clarityScore}/5</p>
                </div>
              </div>

              {activeFeedback.strengths.length > 0 && (
                <div className="rounded-xl border border-[#CBE5D8] bg-[#E8F6F0]/60 p-3.5 space-y-1">
                  <p className="text-xs font-bold text-[#086B57]">What you explained well</p>
                  <ul className="list-disc pl-4 text-xs text-[#14213D] space-y-0.5">
                    {activeFeedback.strengths.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
              )}

              {activeFeedback.missingPoints.length > 0 && (
                <div className="rounded-xl border border-[#E8C5AB] bg-[#FFF6EE] p-3.5 space-y-1">
                  <p className="text-xs font-bold text-[#9A3412]">Points you can add next time</p>
                  <ul className="list-disc pl-4 text-xs text-[#14213D] space-y-0.5">
                    {activeFeedback.missingPoints.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
              )}

              {activeFeedback.improvedAnswer && (
                <div className="rounded-xl border border-[#DCE4DF] bg-[#F9FAF7] p-3.5 space-y-1">
                  <p className="text-xs font-bold text-[#14213D]">Stronger sample answer</p>
                  <p className="text-xs text-[#30403C] leading-relaxed">{activeFeedback.improvedAnswer}</p>
                </div>
              )}

              <div className="flex justify-end">
                <PrimaryButton onClick={() => void handleNextOrFinish()} disabled={loading}>
                  <span>
                    {loading
                      ? 'Loading…'
                      : turns.length >= totalQuestions
                        ? 'View Final Summary'
                        : 'Next Question'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </PrimaryButton>
              </div>
            </div>
          )}
        </ExperimentPanel>
      )}

      {stage === 'summary' && (
        <ExperimentPanel className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE4DF] pb-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-[#086B57]">
                <Award className="w-4 h-4" />
                <span>Educational practice summary</span>
              </div>
              <h2 className="text-2xl font-extrabold text-[#14213D] mt-1">
                {track} Complete · {averageAccuracy}% Avg Accuracy
              </h2>
            </div>
            <SecondaryButton onClick={() => setStage('setup')}>
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Practice Again</span>
            </SecondaryButton>
          </div>

          {finalSummary && (
            <div className="rounded-2xl border border-[#CBE5D8] bg-[#F2F8F5] p-4">
              <SafeMarkdown content={finalSummary} />
            </div>
          )}

          <div className="space-y-2">
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#086B57]">
              Recommended Lessons to Strengthen
            </h3>
            <div className="flex flex-wrap gap-2">
              {recommendedLinks.map((ref) => (
                <Link
                  key={ref.id}
                  to={ref.route}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DCE4DF] bg-white text-xs font-semibold text-[#14213D] hover:border-[#086B57]"
                >
                  <BookOpen className="w-3.5 h-3.5 text-[#086B57]" />
                  <span>{ref.title}</span>
                </Link>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-[#52615D]">
            <CheckCircle2 className="w-4 h-4 text-[#086B57]" />
            <span>Keep practicing calmly — clear explanations beat memorized jargon.</span>
          </div>
        </ExperimentPanel>
      )}
    </div>
  );
};
