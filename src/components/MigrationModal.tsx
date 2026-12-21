import React from 'react';
import { useAuth } from '../services/AuthContext';
import {
  Cloud,
  ArrowRight,
  CheckCircle2,
  X,
  Bookmark,
  NotebookPen,
  Loader2,
} from 'lucide-react';

export const MigrationModal: React.FC = () => {
  const {
    migrationModalOpen,
    migrationBusy,
    migrationError,
    migrationSnapshot,
    confirmMigration,
    dismissMigration,
    deferMigration,
    hasLocalProgressToMigrate,
  } = useAuth();

  if (!migrationModalOpen || !hasLocalProgressToMigrate) return null;

  const completedLessons =
    migrationSnapshot.completedLegacyLessons.length +
    migrationSnapshot.completedAcademyLessons.length;
  const quizCount = migrationSnapshot.quizAttemptsCount;
  const journeySteps = migrationSnapshot.guidedStepIds.length;
  const notesCount = migrationSnapshot.notesCount;
  const bookmarksCount = migrationSnapshot.bookmarksCount;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="migration-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#14213D]/60 backdrop-blur-xs p-4"
    >
      <div className="bg-white rounded-[24px] border border-[#DCE4DF] max-w-md w-full p-6 sm:p-8 shadow-[0_20px_50px_rgba(20,33,61,0.15)] space-y-6 relative animate-in fade-in zoom-in-95 duration-200">
        <button
          type="button"
          onClick={deferMigration}
          disabled={migrationBusy}
          className="absolute top-5 right-5 p-2 text-[#52615D] hover:text-[#14213D] rounded-full hover:bg-[#F9FAF7] transition-colors disabled:opacity-40"
          aria-label="Decide later"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>

        <div className="w-12 h-12 rounded-[14px] bg-[#E8F6F0] flex items-center justify-center text-[#086B57] shrink-0">
          <Cloud className="w-6 h-6" aria-hidden="true" />
        </div>

        <div className="space-y-1.5">
          <h2 id="migration-modal-title" className="text-xl font-extrabold text-[#14213D] tracking-tight">
            Save Your Existing Progress?
          </h2>
          <p className="text-xs text-[#52615D] leading-relaxed">
            Would you like to save your existing learning progress to your account? We found local learning records stored on this device.
          </p>
        </div>

        <div className="bg-[#F9FAF7] rounded-[16px] border border-[#DCE4DF] p-3.5 space-y-2 text-xs">
          <div className="flex items-center justify-between font-semibold text-[#14213D]">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
              <span>Completed Lessons</span>
            </span>
            <span className="font-mono bg-[#E8F6F0] px-2 py-0.5 rounded text-[#086B57]">
              {completedLessons}
            </span>
          </div>

          <div className="flex items-center justify-between font-semibold text-[#14213D]">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
              <span>Quiz Attempts</span>
            </span>
            <span className="font-mono bg-[#E8F6F0] px-2 py-0.5 rounded text-[#086B57]">
              {quizCount}
            </span>
          </div>

          <div className="flex items-center justify-between font-semibold text-[#14213D]">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
              <span>Guided Milestones</span>
            </span>
            <span className="font-mono bg-[#E8F6F0] px-2 py-0.5 rounded text-[#086B57]">
              {journeySteps}
            </span>
          </div>

          {notesCount > 0 && (
            <div className="flex items-center justify-between font-semibold text-[#14213D]">
              <span className="flex items-center gap-2">
                <NotebookPen className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
                <span>Saved Study Notes</span>
              </span>
              <span className="font-mono bg-[#E8F6F0] px-2 py-0.5 rounded text-[#086B57]">
                {notesCount}
              </span>
            </div>
          )}

          {bookmarksCount > 0 && (
            <div className="flex items-center justify-between font-semibold text-[#14213D]">
              <span className="flex items-center gap-2">
                <Bookmark className="w-4 h-4 text-[#086B57]" aria-hidden="true" />
                <span>Saved Bookmarks</span>
              </span>
              <span className="font-mono bg-[#E8F6F0] px-2 py-0.5 rounded text-[#086B57]">
                {bookmarksCount}
              </span>
            </div>
          )}
        </div>

        {migrationError ? (
          <div
            role="alert"
            className="rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]"
          >
            {migrationError}
          </div>
        ) : null}

        <div className="space-y-2 pt-1">
          <button
            type="button"
            disabled={migrationBusy}
            onClick={() => void confirmMigration()}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-[12px] bg-[#086B57] text-white text-xs font-bold hover:bg-[#065444] transition-colors shadow-sm min-h-[44px] cursor-pointer disabled:opacity-60"
          >
            {migrationBusy ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Syncing progress to your account…</span>
              </>
            ) : (
              <>
                <span>Merge my progress</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </>
            )}
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={migrationBusy}
              onClick={dismissMigration}
              className="px-3 py-2.5 rounded-[12px] border border-[#DCE4DF] bg-white text-xs font-bold text-[#334155] hover:border-[#086B57] transition-colors min-h-[40px] cursor-pointer text-center disabled:opacity-60"
            >
              Keep it on this device
            </button>
            <button
              type="button"
              disabled={migrationBusy}
              onClick={deferMigration}
              className="px-3 py-2.5 rounded-[12px] border border-transparent hover:bg-[#F9FAF7] text-xs font-semibold text-[#52615D] transition-colors min-h-[40px] cursor-pointer text-center disabled:opacity-60"
            >
              Decide later
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
