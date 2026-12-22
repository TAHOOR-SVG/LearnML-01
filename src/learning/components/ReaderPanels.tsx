import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  Pencil,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { CURRICULUM_MODULES_META } from '../curriculum';
import {
  formatNotesAsMarkdown,
  lessonCompositeKey,
  type ReaderPreferences,
} from '../services/curriculumStorage';
import type { StudyNote } from '../types/curriculum';
import { PrimaryButton } from '../../components/ui/DesignSystem';

interface FullCurriculumOutlineProps {
  activeModuleId: string;
  activeLessonId: string;
  completedLessonKeys: string[];
  onNavigate?: () => void;
  compact?: boolean;
}

export const FullCurriculumOutline: React.FC<FullCurriculumOutlineProps> = ({
  activeModuleId,
  activeLessonId,
  completedLessonKeys,
  onNavigate,
  compact = false,
}) => {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>(() => ({
    [activeModuleId]: true,
  }));

  useEffect(() => {
    setExpandedIds((prev) => ({ ...prev, [activeModuleId]: true }));
  }, [activeModuleId]);

  const completedSet = new Set(completedLessonKeys);

  const toggleModule = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-1.5" data-testid="curriculum-outline-accordion">
      {CURRICULUM_MODULES_META.map((modMeta) => {
        const isCurrentMod = modMeta.id === activeModuleId;
        const isExpanded = Boolean(expandedIds[modMeta.id]);
        const doneCount = modMeta.lessonSummaries.filter((ls) =>
          completedSet.has(lessonCompositeKey(modMeta.id, ls.id)),
        ).length;
        const total = modMeta.lessonSummaries.length;
        const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;

        return (
          <div
            key={modMeta.id}
            className={`rounded-[11px] border transition-colors ${
              isCurrentMod
                ? 'border-[#D8CEF8] bg-[#FAF8FF]'
                : 'border-[#E6E3EE] bg-white'
            }`}
          >
            <button
              type="button"
              onClick={() => toggleModule(modMeta.id)}
              aria-expanded={isExpanded}
              className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer"
            >
              <div className="min-w-0 flex-1">
                <p className="text-[10.5px] font-mono font-bold uppercase tracking-[0.1em] text-[#6842FA]">
                  Module {modMeta.number} · {doneCount}/{total} ({pct}%)
                </p>
                <p
                  className={`${
                    compact ? 'text-[12.5px]' : 'text-[13px]'
                  } font-bold text-[#141329] truncate mt-0.5`}
                >
                  {modMeta.shortTitle}
                </p>
              </div>
              {isExpanded ? (
                <ChevronDown className="w-4 h-4 text-[#5B5873] shrink-0" aria-hidden="true" />
              ) : (
                <ChevronRight className="w-4 h-4 text-[#5B5873] shrink-0" aria-hidden="true" />
              )}
            </button>

            {isExpanded ? (
              <ul className="px-2 pb-2 space-y-1 border-t border-[#EFECF6] pt-1.5">
                {modMeta.lessonSummaries.map((ls) => {
                  const active = modMeta.id === activeModuleId && ls.id === activeLessonId;
                  const done = completedSet.has(lessonCompositeKey(modMeta.id, ls.id));
                  return (
                    <li key={ls.id}>
                      <Link
                        to={`/learn/${modMeta.id}/${ls.id}`}
                        onClick={onNavigate}
                        className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-[8px] ${
                          compact ? 'text-[12px]' : 'text-[13px]'
                        } transition-colors ${
                          active
                            ? 'bg-[#F1EDFF] text-[#4E2DD4] font-bold border border-[#CFC2FA]'
                            : 'text-[#3C3A52] hover:bg-[#FCFAF6] border border-transparent'
                        }`}
                      >
                        <span className="truncate">
                          {ls.order}. {ls.title}
                        </span>
                        {done ? (
                          <Check className="w-3.5 h-3.5 text-[#6842FA] shrink-0" aria-hidden="true" />
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>
        );
      })}
    </div>
  );
};

interface ReaderNotesPanelProps {
  moduleId: string;
  moduleTitle: string;
  lessonId: string;
  lessonTitle: string;
  notes: StudyNote[];
  noteDraft: string;
  editingNoteId: string | null;
  saveStatus: 'idle' | 'saving' | 'saved' | 'error';
  saveError: string;
  onDraftChange: (val: string) => void;
  onSave: () => void;
  onEdit: (note: StudyNote) => void;
  onCancelEdit: () => void;
  onDelete: (id: string) => void;
  onCloseSheet?: () => void;
}

export const ReaderNotesPanel: React.FC<ReaderNotesPanelProps> = ({
  moduleId,
  lessonId,
  notes,
  noteDraft,
  editingNoteId,
  saveStatus,
  saveError,
  onDraftChange,
  onSave,
  onEdit,
  onCancelEdit,
  onDelete,
  onCloseSheet,
}) => {
  const [scope, setScope] = useState<'lesson' | 'all'>('lesson');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const visibleNotes =
    scope === 'lesson'
      ? notes.filter((n) => n.moduleId === moduleId && n.lessonId === lessonId)
      : notes;

  const handleExportMarkdown = () => {
    const list = visibleNotes.length > 0 ? visibleNotes : notes;
    if (list.length === 0) return;
    const md = formatNotesAsMarkdown(list);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `learnbit-study-notes-${scope}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2500);
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="reader-quick-note" className="text-xs font-bold text-[#141329]">
            {editingNoteId ? 'Edit study note' : 'Add a study note'}
          </label>
          <span
            aria-live="polite"
            className={`text-[11px] font-mono font-semibold ${
              saveStatus === 'error'
                ? 'text-[#B91C1C]'
                : saveStatus === 'saved'
                  ? 'text-[#087F5B]'
                  : saveStatus === 'saving'
                    ? 'text-[#6842FA]'
                    : 'text-[#666380]'
            }`}
          >
            {saveStatus === 'saving'
              ? 'Saving…'
              : saveStatus === 'saved'
                ? 'Saved locally'
                : saveStatus === 'error'
                  ? 'Save failed'
                  : 'Autosaves on device'}
          </span>
        </div>

        <textarea
          id="reader-quick-note"
          rows={4}
          value={noteDraft}
          onChange={(e) => onDraftChange(e.target.value)}
          placeholder="Write an insight, formula reminder, or doubt…"
          className="w-full rounded-[11px] border border-[#E2DEF0] bg-[#FCFAF6] focus:bg-white p-3 text-sm text-[#141329] focus:outline-none focus:border-[#6842FA]"
        />

        {saveStatus === 'error' && saveError ? (
          <p className="text-xs text-[#B91C1C] font-medium">{saveError}</p>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {editingNoteId ? (
              <button
                type="button"
                onClick={onCancelEdit}
                className="text-xs font-semibold text-[#5B5873] hover:text-[#141329] cursor-pointer"
              >
                Cancel edit
              </button>
            ) : (
              <Link
                to="/learn/notes"
                onClick={onCloseSheet}
                className="text-xs font-bold text-[#6842FA] hover:underline"
              >
                Open Notes Page
              </Link>
            )}
          </div>
          <PrimaryButton type="button" size="sm" onClick={onSave} disabled={!noteDraft.trim()}>
            {editingNoteId ? 'Update Note' : 'Save Note'}
          </PrimaryButton>
        </div>
      </div>

      {/* Saved notes list with filter + export */}
      <div className="space-y-2.5 pt-3 border-t border-[#E6E3EE]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-[8px] border border-[#E2DEF0] bg-[#FCFAF6] p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setScope('lesson')}
              className={`px-2.5 py-1 rounded-[6px] font-bold cursor-pointer ${
                scope === 'lesson' ? 'bg-[#141329] text-white' : 'text-[#5B5873]'
              }`}
            >
              This lesson ({notes.filter((n) => n.moduleId === moduleId && n.lessonId === lessonId).length})
            </button>
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`px-2.5 py-1 rounded-[6px] font-bold cursor-pointer ${
                scope === 'all' ? 'bg-[#141329] text-white' : 'text-[#5B5873]'
              }`}
            >
              All ({notes.length})
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportMarkdown}
            disabled={notes.length === 0}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] border border-[#E2DEF0] bg-white text-[11px] font-bold text-[#141329] hover:border-[#6842FA] disabled:opacity-40 cursor-pointer"
          >
            <Download className="w-3 h-3 text-[#6842FA]" aria-hidden="true" />
            <span>Export .md</span>
          </button>
        </div>

        {visibleNotes.length === 0 ? (
          <p className="text-xs text-[#666380] py-3 text-center">
            No saved notes {scope === 'lesson' ? 'for this lesson yet.' : 'yet.'}
          </p>
        ) : (
          <div className="space-y-2">
            {visibleNotes.map((n) => (
              <div
                key={n.id}
                className="rounded-[10px] border border-[#E2DEF0] bg-[#FCFAF6] p-3 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[11px] font-mono text-[#666380] truncate">
                    {n.lessonTitle || n.moduleTitle}
                  </p>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEdit(n)}
                      aria-label="Edit note"
                      className="p-1.5 rounded-[6px] text-[#5B5873] hover:text-[#6842FA] hover:bg-white cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    {confirmDeleteId === n.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            onDelete(n.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-2 py-0.5 rounded-[5px] bg-[#B91C1C] text-white text-[10.5px] font-bold cursor-pointer"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-1.5 py-0.5 rounded-[5px] border border-[#E2DEF0] bg-white text-[10.5px] font-semibold text-[#5B5873] cursor-pointer"
                        >
                          Keep
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(n.id)}
                        aria-label="Delete note"
                        className="p-1.5 rounded-[6px] text-[#5B5873] hover:text-[#B91C1C] hover:bg-white cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-xs sm:text-sm text-[#2B2940] leading-relaxed whitespace-pre-wrap break-words">
                  {n.content}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

interface ReaderPreferencesControlsProps {
  prefs: ReaderPreferences;
  language: 'en' | 'hinglish';
  onUpdatePrefs: (patch: Partial<ReaderPreferences>) => void;
  onLanguageChange: (lang: 'en' | 'hinglish') => void;
  onReset: () => void;
}

export const ReaderPreferencesControls: React.FC<ReaderPreferencesControlsProps> = ({
  prefs,
  language,
  onUpdatePrefs,
  onLanguageChange,
  onReset,
}) => (
  <div className="space-y-4">
    <div className="flex items-center justify-between gap-2">
      <span className="text-sm font-semibold text-[#141329]">Language</span>
      <div className="inline-flex items-center rounded-[9px] border border-[#E2DEF0] bg-[#FCFAF6] p-0.5 text-xs">
        <button
          type="button"
          onClick={() => onLanguageChange('en')}
          className={`px-3 py-1.5 rounded-[7px] font-bold cursor-pointer ${
            language === 'en' ? 'bg-[#141329] text-white' : 'text-[#5B5873]'
          }`}
        >
          English
        </button>
        <button
          type="button"
          onClick={() => onLanguageChange('hinglish')}
          className={`px-3 py-1.5 rounded-[7px] font-bold cursor-pointer ${
            language === 'hinglish' ? 'bg-[#141329] text-white' : 'text-[#5B5873]'
          }`}
        >
          Hinglish
        </button>
      </div>
    </div>

    <div className="flex items-center justify-between gap-2">
      <span className="text-sm font-semibold text-[#141329]">Text size</span>
      <div className="inline-flex items-center rounded-[9px] border border-[#E2DEF0] bg-[#FCFAF6] p-0.5 text-xs">
        {([
          { id: 'sm', label: 'Small' },
          { id: 'md', label: 'Medium' },
          { id: 'lg', label: 'Large' },
        ] as const).map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onUpdatePrefs({ textSize: opt.id })}
            className={`px-2.5 py-1.5 rounded-[7px] font-bold cursor-pointer ${
              prefs.textSize === opt.id ? 'bg-[#141329] text-white' : 'text-[#5B5873]'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>

    <div className="flex items-center justify-between gap-2">
      <span className="text-sm font-semibold text-[#141329]">Line spacing</span>
      <div className="inline-flex items-center rounded-[9px] border border-[#E2DEF0] bg-[#FCFAF6] p-0.5 text-xs">
        {([
          { id: 'normal', label: 'Compact' },
          { id: 'relaxed', label: 'Comfort' },
          { id: 'loose', label: 'Airy' },
        ] as const).map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onUpdatePrefs({ lineSpacing: opt.id })}
            className={`px-2.5 py-1.5 rounded-[7px] font-bold cursor-pointer ${
              prefs.lineSpacing === opt.id ? 'bg-[#141329] text-white' : 'text-[#5B5873]'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>

    <div className="flex items-center justify-between gap-2">
      <span className="text-sm font-semibold text-[#141329]">Focus mode</span>
      <button
        type="button"
        role="switch"
        aria-checked={prefs.focusMode}
        onClick={() => onUpdatePrefs({ focusMode: !prefs.focusMode })}
        className={`px-3.5 py-1.5 rounded-[9px] border text-xs font-bold cursor-pointer ${
          prefs.focusMode
            ? 'border-[#6842FA] bg-[#F1EDFF] text-[#4E2DD4]'
            : 'border-[#E2DEF0] bg-white text-[#5B5873]'
        }`}
      >
        {prefs.focusMode ? 'On' : 'Off'}
      </button>
    </div>

    <button
      type="button"
      onClick={onReset}
      className="w-full min-h-[40px] rounded-[10px] border border-[#E2DEF0] bg-[#FCFAF6] hover:border-[#6842FA] inline-flex items-center justify-center gap-1.5 text-xs font-bold text-[#5B5873] hover:text-[#141329] cursor-pointer"
    >
      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
      <span>Reset preferences</span>
    </button>
  </div>
);
