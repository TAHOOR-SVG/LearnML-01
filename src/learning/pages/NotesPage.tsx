import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Download,
  Edit3,
  FileText,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { usePageTitle } from '../../hooks/usePageTitle';
import { CURRICULUM_MODULES_META } from '../curriculum';
import { useAcademyProgress } from '../hooks/useAcademyProgress';
import {
  deleteStudyNote,
  formatNotesAsMarkdown,
  saveStudyNote,
} from '../services/curriculumStorage';
import type { StudyNote } from '../types/curriculum';
import {
  ConfirmationDialog,
  EmptyState,
  ExperimentPanel,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
} from '../../components/ui/DesignSystem';

function downloadTextFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const NotesPage: React.FC = () => {
  usePageTitle(
    'Personal Study Notes',
    'Create, search, edit, and export your personal Machine Learning study notes locally.',
  );

  const { notes } = useAcademyProgress();
  const [selectedModuleId, setSelectedModuleId] = useState<string>('general');
  const [draftText, setDraftText] = useState('');
  const [editingNote, setEditingNote] = useState<StudyNote | null>(null);
  const [search, setSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<StudyNote | null>(null);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes.filter((n) => {
      if (!q) return true;
      return (
        n.content.toLowerCase().includes(q) ||
        n.moduleTitle.toLowerCase().includes(q) ||
        (n.lessonTitle?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [notes, search]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftText.trim()) return;
    const modMeta = CURRICULUM_MODULES_META.find(
      (m) => m.id === selectedModuleId,
    );
    saveStudyNote({
      id: editingNote?.id,
      moduleId: editingNote ? editingNote.moduleId : selectedModuleId,
      moduleTitle: editingNote
        ? editingNote.moduleTitle
        : modMeta
          ? `${modMeta.number} · ${modMeta.title}`
          : 'General ML Study Notes',
      lessonId: editingNote?.lessonId,
      lessonTitle: editingNote?.lessonTitle,
      content: draftText,
    });
    setDraftText('');
    setEditingNote(null);
  };

  return (
    <div className="space-y-6 anim-fade-lift">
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
        kicker="Stored Locally on Your Device"
        titleBefore="Personal study"
        titleAccent="notes"
        subtitle="Jot down insights, tricky formulas, and interview reminders across modules—then export anytime as Markdown or TXT."
        action={
          notes.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              <SecondaryButton
                size="sm"
                onClick={() =>
                  downloadTextFile(
                    'learnml-study-notes.md',
                    formatNotesAsMarkdown(notes),
                    'text/markdown;charset=utf-8',
                  )
                }
              >
                <Download className="w-3.5 h-3.5 text-[#086B57]" aria-hidden="true" />
                <span>Export .md</span>
              </SecondaryButton>
              <SecondaryButton
                size="sm"
                onClick={() =>
                  downloadTextFile(
                    'learnml-study-notes.txt',
                    formatNotesAsMarkdown(notes).replace(/[#_*]/g, ''),
                    'text/plain;charset=utf-8',
                  )
                }
              >
                <Download className="w-3.5 h-3.5 text-[#086B57]" aria-hidden="true" />
                <span>Export .txt</span>
              </SecondaryButton>
            </div>
          ) : null
        }
      />

      {/* Composer Card */}
      <ExperimentPanel className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-[#14213D]">
            {editingNote ? 'Edit Note' : 'New Study Note'}
          </h2>
          {editingNote ? (
            <button
              type="button"
              onClick={() => {
                setEditingNote(null);
                setDraftText('');
              }}
              className="text-xs font-semibold text-[#52615D] underline cursor-pointer"
            >
              Cancel edit
            </button>
          ) : null}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {!editingNote ? (
            <label className="block space-y-1 text-xs font-semibold text-[#14213D]">
              <span>Tag Module</span>
              <select
                value={selectedModuleId}
                onChange={(e) => setSelectedModuleId(e.target.value)}
                className="w-full sm:w-80 rounded-[10px] border border-[#DCE4DF] bg-[#F9FAF7] px-3 py-2 text-xs sm:text-sm text-[#14213D]"
              >
                <option value="general">General ML Study Notes</option>
                {CURRICULUM_MODULES_META.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.number} · {m.title}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <textarea
            rows={4}
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            placeholder="Write a key formula, takeaway, or mistake to remember…"
            className="w-full rounded-[12px] border border-[#DCE4DF] bg-[#F9FAF7] focus:bg-white p-3.5 text-sm text-[#14213D] focus:outline-none focus:border-[#086B57]"
          />

          <PrimaryButton type="submit" size="md" disabled={!draftText.trim()}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{editingNote ? 'Update Note' : 'Save Note'}</span>
          </PrimaryButton>
        </form>
      </ExperimentPanel>

      {/* Search notes */}
      {notes.length > 0 ? (
        <div className="relative">
          <Search
            className="w-4 h-4 text-[#52615D] absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search saved notes…"
            className="w-full rounded-[12px] border border-[#DCE4DF] bg-white pl-10 pr-4 py-2.5 text-sm text-[#14213D]"
          />
        </div>
      ) : null}

      {filteredNotes.length === 0 ? (
        <EmptyState
          illustration={<FileText className="w-10 h-10 text-[#086B57]" />}
          title={notes.length === 0 ? 'Your local notebook is empty' : 'No notes match your search'}
          description="Notes created above or inside any lesson’s Quick Note panel stay stored privately in your browser."
        />
      ) : (
        <div className="space-y-3">
          {filteredNotes.map((note) => (
            <article
              key={note.id}
              className="rounded-[18px] border border-[#DCE4DF] bg-white p-5 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-mono font-bold text-[#086B57]">
                    {note.moduleTitle}
                  </span>
                  {note.lessonTitle ? (
                    <span className="text-xs text-[#52615D] ml-2">
                      · {note.lessonTitle}
                    </span>
                  ) : null}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingNote(note);
                      setDraftText(note.content);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    aria-label="Edit note"
                    className="p-2 rounded-[8px] border border-[#DCE4DF] text-[#334155] hover:border-[#086B57] cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(note)}
                    aria-label="Delete note"
                    className="p-2 rounded-[8px] border border-[#DCE4DF] text-[#52615D] hover:text-[#B91C1C] hover:border-[#EABBC9] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <p className="text-sm text-[#14213D] whitespace-pre-wrap leading-relaxed">
                {note.content}
              </p>

              <p className="text-[11px] font-mono text-[#52615D]">
                Updated {new Date(note.updatedAtIso).toLocaleString()}
              </p>
            </article>
          ))}
        </div>
      )}

      <ConfirmationDialog
        open={Boolean(deleteTarget)}
        title="Delete Study Note?"
        message="This note will be permanently removed from your browser’s local storage."
        confirmLabel="Delete Note"
        onConfirm={() => {
          if (deleteTarget) deleteStudyNote(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
