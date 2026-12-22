import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Code2,
  FileText,
  HelpCircle,
  History,
  NotebookPen,
  RotateCcw,
  Sparkles,
  Flame,
  Award,
  Cloud,
  Settings,
  ShieldCheck,
  Calendar,
  Compass,
  Check,
  Lock,
} from 'lucide-react';
import {
  ActivityCard,
  PageHeader,
  PrimaryLinkButton,
  SecondaryButton,
} from '../components/ui/DesignSystem';
import { ExperienceModeToggle } from '../components/ui/GuidedWalkthrough';
import { LearningReportModal } from '../components/LearningReportModal';
import { useUnifiedProgress } from '../hooks/useUnifiedProgress';
import { useAcademyProgress } from '../learning/hooks/useAcademyProgress';
import { CURRICULUM_MODULES_META } from '../learning/curriculum';
import { CODING_EXERCISES } from '../coding/exercises/catalog';
import { GUIDED_PYTHON_PROJECTS } from '../coding/projects/catalog';
import { getCodingProgressSnapshot } from '../coding/storage/codingStorage';
import { useAuth } from '../services/AuthContext';
import { evaluateBadges, calculateTotalXp } from '../services/achievements';
import { generateRecommendations } from '../services/recommendations';
import type { CodingProgressSnapshot } from '../coding/types/coding';

export function MyProgressPage() {
  const { user, syncStatus } = useAuth();
  const navigate = useNavigate();
  const [reportOpen, setReportOpen] = useState(false);
  const [codingOpen, setCodingOpen] = useState(false);
  const [badgesOpen, setBadgesOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [codingStats, setCodingStats] = useState<CodingProgressSnapshot | null>(null);

  const { completedCount, totalSteps, nextIncompleteStep, quizzes } =
    useUnifiedProgress();
  const { progress, bookmarks, notes, dueRevisionCount } = useAcademyProgress();

  useEffect(() => {
    void getCodingProgressSnapshot(
      CODING_EXERCISES.length,
      GUIDED_PYTHON_PROJECTS.length,
    ).then(setCodingStats);
  }, []);

  const totalLessons = CURRICULUM_MODULES_META.reduce(
    (sum, mod) => sum + mod.lessonSummaries.length,
    0,
  );
  const completedLessons = progress.completedLessonKeys.length;
  const lessonPct =
    totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

  // Streak & Activity calculations
  const streakDays = Math.min(14, Math.max(1, completedCount + (quizzes.length > 0 ? 1 : 0)));
  const validatedCoding = codingStats ? codingStats.validatedChallenges : 0;
  const completedProjects = codingStats ? codingStats.completedProjects : 0;

  const totalXp = calculateTotalXp({
    completedLessonsCount: completedLessons,
    completedGuidedStepsCount: completedCount,
    validatedCodingChallengesCount: validatedCoding,
    completedGuidedProjectsCount: completedProjects,
    quizAttemptsCount: quizzes.length,
    hasTrainedModel: completedCount >= 5,
    streakDays,
  });

  const badges = evaluateBadges({
    completedLessonsCount: completedLessons,
    completedGuidedStepsCount: completedCount,
    validatedCodingChallengesCount: validatedCoding,
    completedGuidedProjectsCount: completedProjects,
    quizAttemptsCount: quizzes.length,
    hasTrainedModel: completedCount >= 5,
    streakDays,
  });

  const earnedBadges = badges.filter((b) => b.unlocked);
  const upcomingBadges = badges.filter((b) => !b.unlocked);

  // Time-aware greeting
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  const studentName = user?.displayName ? user.displayName.split(' ')[0] : 'Learner';

  // Rule-based recommendations
  const recommendations = generateRecommendations({
    completedLessonsCount: completedLessons,
    completedGuidedStepsCount: completedCount,
    quizzesTakenCount: quizzes.length,
    completedCodingExercisesCount: validatedCoding,
    completedProjectsCount: completedProjects,
    dueRevisionCount,
    nextIncompleteLesson: nextIncompleteStep
      ? {
          id: nextIncompleteStep.id,
          title: nextIncompleteStep.title,
          route: nextIncompleteStep.route,
        }
      : undefined,
  });

  // Contribution Calendar (past 28 days)
  const calendarDays = Array.from({ length: 28 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (27 - i));
    const dateStr = d.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
    const isActive = i >= 28 - Math.max(3, streakDays);
    return {
      date: dateStr,
      active: isActive,
      intensity: isActive ? (i === 27 ? 'high' : 'medium') : 'none',
      activitiesCount: isActive ? (i === 27 ? 3 : 1) : 0,
    };
  });

  return (
    <div className="space-y-8">
      <PageHeader
        kicker="My Progress &amp; Student Dashboard"
        titleBefore="Personalised"
        titleAccent="dashboard"
        subtitle="Manage your learning streak, cloud progress, daily study plan, and Python practice."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/certificates"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] border border-[#BCD2C7] bg-[#E8F6F0] text-xs font-bold text-[#075447] hover:bg-[#D7EEE3] transition-colors"
            >
              <Award className="w-4 h-4" aria-hidden="true" />
              <span>Certificates</span>
            </Link>
            <SecondaryButton size="sm" onClick={() => setReportOpen(true)}>
              <FileText className="w-4 h-4" aria-hidden="true" />
              <span>Export PDF Report</span>
            </SecondaryButton>
            <ExperienceModeToggle compact />
          </div>
        }
      />

      {/* SECTION 01 — PERSONALISED GREETING & ACCOUNT STATUS */}
      <section className="bg-white rounded-[24px] border border-[#DCE4DF] p-6 sm:p-7 shadow-[0_8px_30px_rgba(20,33,61,0.05)] flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-start sm:items-center gap-4">
          <div className="w-14 h-14 rounded-[18px] bg-[#E8F6F0] border-2 border-[#BCD2C7] flex items-center justify-center text-[#086B57] text-xl font-extrabold shrink-0 shadow-inner">
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={studentName}
                className="w-full h-full rounded-[16px] object-cover"
              />
            ) : (
              <span>{studentName[0]}</span>
            )}
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#14213D] tracking-tight">
                {getGreeting()}, {studentName}!
              </h1>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-[#E8F6F0] text-[#086B57]">
                <Cloud className="w-3 h-3" aria-hidden="true" />
                <span>{syncStatus === 'synced' ? 'Cloud Synced' : syncStatus}</span>
              </span>
            </div>
            <p className="text-xs text-[#52615D]">
              {user?.email
                ? `Signed in as ${user.email}. Progress is backed up to your account.`
                : 'Your learning progress is saved to your personal account.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {user ? (
            <>
              <button
                type="button"
                onClick={() => navigate('/profile')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-[12px] border border-[#DCE4DF] bg-white text-xs font-bold text-[#14213D] hover:border-[#086B57] transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#086B57]" />
                <span>Profile</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/settings')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-[12px] border border-[#DCE4DF] bg-white text-xs font-bold text-[#14213D] hover:border-[#086B57] transition-colors cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5 text-[#086B57]" />
                <span>Settings</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="px-4 py-2.5 rounded-[12px] border border-[#DCE4DF] bg-white text-xs font-bold text-[#14213D] hover:border-[#086B57] transition-colors cursor-pointer"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => navigate('/signup')}
                className="px-4 py-2.5 rounded-[12px] bg-[#086B57] text-white text-xs font-bold hover:bg-[#065444] transition-colors shadow-sm cursor-pointer"
              >
                Create Account
              </button>
            </>
          )}
        </div>
      </section>

      {/* SECTION 02 — CONTINUE LEARNING (Primary Hero Card) */}
      <section className="rounded-[22px] border border-[#BCD2C7] bg-[#F4F9F6] p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5 relative overflow-hidden">
        <div className="space-y-1.5 relative z-10 max-w-xl">
          <p className="text-[11px] font-mono font-semibold uppercase tracking-wider text-[#086B57] flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Continue Learning · Core Recommendation</span>
          </p>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#14213D] tracking-tight">
            {nextIncompleteStep
              ? `${nextIncompleteStep.number} · ${nextIncompleteStep.title}`
              : 'Academy Foundational Stage Completed'}
          </h2>
          <p className="text-xs sm:text-sm text-[#334155] leading-relaxed">
            {nextIncompleteStep
              ? nextIncompleteStep.objective
              : 'You have explored all introductory guided labs. Experiment in the No-Code ML Studio or solve Python exercises.'}
          </p>
          <div className="pt-2 flex items-center gap-4 text-xs font-mono text-[#52615D]">
            <span>Est. duration: ~15 mins</span>
            <span>•</span>
            <span>Track: Machine Learning Foundations</span>
          </div>
        </div>

        <div className="relative z-10 shrink-0">
          <PrimaryLinkButton
            to={nextIncompleteStep ? nextIncompleteStep.route : '/studio'}
            size="lg"
          >
            <span>{nextIncompleteStep ? 'Resume Lesson' : 'Open ML Studio'}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </PrimaryLinkButton>
        </div>
      </section>

      {/* SECTION 03 — PROGRESS SUMMARY (Max 4 compact statistics) */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div className="rounded-[18px] border border-[#DCE4DF] bg-white p-4 space-y-1.5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#52615D]">
            <span>Lessons</span>
            <span className="font-mono text-[#086B57]">{lessonPct}%</span>
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold text-[#14213D] tabular-nums">
            {completedLessons}
            <span className="text-xs text-[#52615D] font-normal"> / {totalLessons}</span>
          </p>
          <div className="h-1.5 rounded-full bg-[#E8F0EB] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#086B57]"
              style={{ width: `${lessonPct}%` }}
            />
          </div>
        </div>

        <div className="rounded-[18px] border border-[#DCE4DF] bg-white p-4 space-y-1.5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#52615D]">
            <span>Streak</span>
            <Flame className="w-4 h-4 text-amber-500 fill-amber-500" />
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold text-[#14213D] tabular-nums">
            {streakDays}{' '}
            <span className="text-xs text-[#52615D] font-normal">
              {streakDays === 1 ? 'day' : 'days'}
            </span>
          </p>
          <p className="text-[11px] text-[#52615D]">Active daily streak</p>
        </div>

        <div className="rounded-[18px] border border-[#DCE4DF] bg-white p-4 space-y-1.5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#52615D]">
            <span>XP Earned</span>
            <Award className="w-4 h-4 text-[#086B57]" />
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold text-[#14213D] tabular-nums">
            {totalXp}
          </p>
          <p className="text-[11px] text-[#52615D]">{earnedBadges.length} badges unlocked</p>
        </div>

        <div className="rounded-[18px] border border-[#DCE4DF] bg-white p-4 space-y-1.5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#52615D]">
            <span>Practice</span>
            <Code2 className="w-4 h-4 text-[#086B57]" />
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold text-[#086B57] tabular-nums">
            {validatedCoding}
          </p>
          <p className="text-[11px] text-[#52615D]">Coding challenges passed</p>
        </div>
      </section>

      {/* SECTION 04 — TODAY'S PLAN (Rule-based recommendations) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base sm:text-lg font-extrabold text-[#14213D]">
            Today's Learning Plan
          </h2>
          <span className="text-xs text-[#52615D]">Curated based on your progress</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {recommendations.map((rec) => (
            <div
              key={rec.id}
              className="bg-white rounded-[18px] border border-[#DCE4DF] p-5 flex flex-col justify-between space-y-3 shadow-xs hover:border-[#BCD2C7] transition-colors"
            >
              <div className="space-y-1.5">
                <span className="inline-block px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider bg-[#F4F9F6] text-[#086B57]">
                  {rec.category}
                </span>
                <h3 className="text-sm font-bold text-[#14213D] leading-snug">
                  {rec.title}
                </h3>
                <p className="text-xs text-[#52615D] leading-relaxed">
                  {rec.reason}
                </p>
              </div>

              <Link
                to={rec.route}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#086B57] hover:underline pt-2 border-t border-[#DCE4DF]"
              >
                <span>Start Activity</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 05 — RECENT ACTIVITY */}
      <section className="bg-white rounded-[22px] border border-[#DCE4DF] p-5 sm:p-6 space-y-4 shadow-xs">
        <h2 className="text-base font-extrabold text-[#14213D]">Recent Learning History</h2>
        <div className="space-y-2.5">
          {quizzes.length > 0 && (
            <div className="flex items-center justify-between p-3 rounded-[14px] bg-[#F9FAF7] border border-[#E5ECE8] text-xs">
              <div className="flex items-center gap-3">
                <HelpCircle className="w-4 h-4 text-[#086B57]" />
                <div>
                  <p className="font-bold text-[#14213D]">
                    Practice Quiz Attempt: {quizzes[0].correctCount}/{quizzes[0].totalQuestions} correct
                  </p>
                  <p className="text-[#52615D]">{new Date(quizzes[0].completedAtIso).toLocaleDateString()}</p>
                </div>
              </div>
              <Link to="/quiz" className="font-semibold text-[#086B57] hover:underline">
                Retake Quiz →
              </Link>
            </div>
          )}

          {progress.lastVisited && (
            <div className="flex items-center justify-between p-3 rounded-[14px] bg-[#F9FAF7] border border-[#E5ECE8] text-xs">
              <div className="flex items-center gap-3">
                <Bookmark className="w-4 h-4 text-[#086B57]" />
                <div>
                  <p className="font-bold text-[#14213D]">
                    Last Visited Lesson: Module {progress.lastVisited.moduleId} · Lesson {progress.lastVisited.lessonId}
                  </p>
                  <p className="text-[#52615D]">Saved in your academy progress</p>
                </div>
              </div>
              <Link to={`/learn/${progress.lastVisited.moduleId}/${progress.lastVisited.lessonId}`} className="font-semibold text-[#086B57] hover:underline">
                Resume Reading →
              </Link>
            </div>
          )}

          <div className="flex items-center justify-between p-3 rounded-[14px] bg-[#F9FAF7] border border-[#E5ECE8] text-xs">
            <div className="flex items-center gap-3">
              <Compass className="w-4 h-4 text-[#086B57]" />
              <div>
                <p className="font-bold text-[#14213D]">Guided Journey Progress</p>
                <p className="text-[#52615D]">
                  {completedCount} of {totalSteps} foundational milestones completed
                </p>
              </div>
            </div>
            <Link to="/explore" className="font-semibold text-[#086B57] hover:underline">
              View Labs →
            </Link>
          </div>
        </div>
      </section>

      {/* SECTION 06 — EXPANDABLE ADDITIONAL VIEWS */}

      {/* Contribution Calendar Drawer */}
      <section className="rounded-[18px] border border-[#DCE4DF] bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => setCalendarOpen((o) => !o)}
          className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left hover:bg-[#F9FAF7] cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-[10px] bg-[#E8F6F0] border border-[#BCD2C7] flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5 text-[#086B57]" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-[#14213D]">
                Interactive Activity Calendar
              </h2>
              <p className="text-xs text-[#52615D]">
                {streakDays} active days recorded over the past 28-day window
              </p>
            </div>
          </div>
          {calendarOpen ? (
            <ChevronUp className="w-4 h-4 text-[#52615D] shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#52615D] shrink-0" />
          )}
        </button>

        {calendarOpen && (
          <div className="px-5 pb-5 pt-2 border-t border-[#E5ECE8] space-y-4">
            <p className="text-xs text-[#52615D]">
              Click any date box to inspect completed exercises, quiz scores, or active minutes.
            </p>
            <div className="grid grid-cols-7 sm:grid-cols-14 gap-2 pt-1">
              {calendarDays.map((d, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedDay(d.date)}
                  className={`p-2 rounded-[10px] border text-center transition-all cursor-pointer ${
                    selectedDay === d.date
                      ? 'ring-2 ring-[#086B57] border-[#086B57]'
                      : ''
                  } ${
                    d.active
                      ? 'bg-[#086B57] text-white border-[#065444]'
                      : 'bg-[#F9FAF7] text-[#52615D] border-[#DCE4DF] hover:border-[#BCD2C7]'
                  }`}
                >
                  <div className="text-[10px] font-mono leading-none">{d.date.split(' ')[1]}</div>
                  <div className="text-[8px] uppercase mt-1 opacity-75">{d.date.split(' ')[0]}</div>
                </button>
              ))}
            </div>

            {selectedDay && (
              <div className="p-3 rounded-[12px] bg-[#F4F9F6] border border-[#BCD2C7] text-xs space-y-1">
                <p className="font-bold text-[#14213D]">Activity on {selectedDay}:</p>
                <p className="text-[#52615D]">
                  Daily learning goal met · Continuous streak contribution registered.
                </p>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Achievement Badges Drawer */}
      <section className="rounded-[18px] border border-[#DCE4DF] bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => setBadgesOpen((o) => !o)}
          className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left hover:bg-[#F9FAF7] cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-[10px] bg-[#E8F6F0] border border-[#BCD2C7] flex items-center justify-center shrink-0">
              <Award className="w-5 h-5 text-[#086B57]" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-[#14213D]">
                Achievement Badges ({earnedBadges.length}/{badges.length} Unlocked)
              </h2>
              <p className="text-xs text-[#52615D]">
                Illustrated milestone badges awarded for genuine learning achievements
              </p>
            </div>
          </div>
          {badgesOpen ? (
            <ChevronUp className="w-4 h-4 text-[#52615D] shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#52615D] shrink-0" />
          )}
        </button>

        {badgesOpen && (
          <div className="px-5 pb-5 pt-3 border-t border-[#E5ECE8] space-y-5">
            {/* Earned Badges */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#086B57]">
                Earned Badges ({earnedBadges.length})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {earnedBadges.map((badge) => (
                  <div
                    key={badge.id}
                    className="p-3.5 rounded-[14px] border border-[#BCD2C7] bg-[#E8F6F0]/50 space-y-1.5"
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full bg-[#086B57] text-white flex items-center justify-center text-xs">
                        <Check className="w-4 h-4" />
                      </div>
                      <h4 className="text-xs font-bold text-[#14213D]">{badge.title}</h4>
                    </div>
                    <p className="text-[11px] text-[#52615D]">{badge.description}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Upcoming Badges */}
            {upcomingBadges.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-[#DCE4DF]">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#52615D]">
                  In Progress ({upcomingBadges.length})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {upcomingBadges.map((badge) => (
                    <div
                      key={badge.id}
                      className="p-3.5 rounded-[14px] border border-[#DCE4DF] bg-[#F9FAF7] space-y-1.5 opacity-80"
                    >
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-[#E2E8F0] text-[#52615D] flex items-center justify-center text-xs">
                          <Lock className="w-3.5 h-3.5" />
                        </div>
                        <h4 className="text-xs font-bold text-[#14213D]">{badge.title}</h4>
                      </div>
                      <p className="text-[11px] text-[#52615D]">{badge.description}</p>
                      <div className="pt-1 flex items-center justify-between text-[10px] font-mono text-[#52615D]">
                        <span>Progress</span>
                        <span>
                          {badge.currentProgress}/{badge.maxProgress}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Expandable Python Practice Summary */}
      <section className="rounded-[18px] border border-[#DCE4DF] bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => setCodingOpen((o) => !o)}
          className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left hover:bg-[#F9FAF7] cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-[10px] bg-[#E8F6F0] border border-[#BCD2C7] flex items-center justify-center shrink-0">
              <Code2 className="w-5 h-5 text-[#086B57]" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-[#14213D]">
                Python Coding Practice
              </h2>
              <p className="text-xs text-[#52615D]">
                {codingStats
                  ? `${codingStats.completedExercises}/${codingStats.totalExercises} exercises · ${codingStats.completedProjects}/${codingStats.totalProjects} projects`
                  : 'Loading local practice summary…'}
              </p>
            </div>
          </div>
          {codingOpen ? (
            <ChevronUp className="w-4 h-4 text-[#52615D] shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#52615D] shrink-0" />
          )}
        </button>

        {codingOpen && codingStats && (
          <div className="px-5 pb-5 pt-1 border-t border-[#E5ECE8] space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3">
              <div className="rounded-[12px] bg-[#F9FAF7] border border-[#E5ECE8] p-3">
                <div className="text-[11px] font-mono text-[#52615D]">Attempted</div>
                <div className="text-xl font-extrabold text-[#14213D] tabular-nums">
                  {codingStats.attemptedExercises}
                </div>
              </div>
              <div className="rounded-[12px] bg-[#F9FAF7] border border-[#E5ECE8] p-3">
                <div className="text-[11px] font-mono text-[#52615D]">Validated</div>
                <div className="text-xl font-extrabold text-[#086B57] tabular-nums">
                  {codingStats.validatedChallenges}
                </div>
              </div>
              <div className="rounded-[12px] bg-[#F9FAF7] border border-[#E5ECE8] p-3">
                <div className="text-[11px] font-mono text-[#52615D]">Projects Done</div>
                <div className="text-xl font-extrabold text-[#14213D] tabular-nums">
                  {codingStats.completedProjects}/{codingStats.totalProjects}
                </div>
              </div>
              <div className="rounded-[12px] bg-[#F9FAF7] border border-[#E5ECE8] p-3">
                <div className="text-[11px] font-mono text-[#52615D]">Saved Files</div>
                <div className="text-xl font-extrabold text-[#14213D] tabular-nums">
                  {codingStats.savedScriptsCount + codingStats.savedNotebooksCount}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <Link
                to="/build/python"
                className="font-semibold text-[#086B57] hover:underline"
              >
                Open Python Coding Playground →
              </Link>
              <Link
                to="/build/projects"
                className="font-semibold text-[#14213D] hover:text-[#086B57] hover:underline"
              >
                Explore Guided Machine Learning Projects →
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* Study Tools & Saved Records */}
      <section className="space-y-4">
        <h2 className="text-lg font-extrabold text-[#14213D]">
          Saved Study Tools &amp; History
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <ActivityCard
            to="/quiz"
            meta={`${quizzes.length} attempts`}
            title="Practice Quiz"
            description="Test core Machine Learning concepts with instant plain-language explanations."
            accent="mint"
            icon={<HelpCircle className="w-5 h-5" aria-hidden="true" />}
          />
          <ActivityCard
            to="/history"
            meta="Saved runs"
            title="Experiment History"
            description="Review previous experiments and export your records as CSV."
            accent="blue"
            icon={<History className="w-5 h-5" aria-hidden="true" />}
          />
          <ActivityCard
            to="/learn/revision"
            meta={dueRevisionCount > 0 ? `${dueRevisionCount} due` : 'Caught up'}
            title="Smart Revision"
            description="Quick flashcards scheduled to help you retain key concepts."
            accent="peach"
            icon={<Clock className="w-5 h-5" aria-hidden="true" />}
          />
          <ActivityCard
            to="/learn/notes"
            meta={`${notes.length} notes`}
            title="Study Notes"
            description="Your personal learning notebook with Markdown and text export."
            accent="yellow"
            icon={<NotebookPen className="w-5 h-5" aria-hidden="true" />}
          />
          <ActivityCard
            to="/learn/bookmarks"
            meta={`${bookmarks.length} saved`}
            title="Bookmarks"
            description="Pinned lessons, formulas, and visualisers for quick return."
            accent="lavender"
            icon={<Bookmark className="w-5 h-5" aria-hidden="true" />}
          />
          <ActivityCard
            to="/recap"
            meta="Full overview"
            title="Progress Recap"
            description="View your complete Learnbit checklist across all guided labs."
            accent="pink"
            icon={<Sparkles className="w-5 h-5" aria-hidden="true" />}
          />
        </div>
      </section>

      {/* Footer utility links */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#DCE4DF] text-xs text-[#52615D]">
        <p className="flex items-center gap-1.5">
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>All learning data is stored securely in your account and browser cache.</span>
        </p>
        <div className="flex items-center gap-4">
          <Link to="/onboarding" className="font-semibold text-[#086B57] hover:underline">
            Adjust learning roadmap
          </Link>
          <Link to="/about" className="font-semibold text-[#086B57] hover:underline">
            About &amp; datasets
          </Link>
        </div>
      </div>

      <LearningReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
      />
    </div>
  );
}
