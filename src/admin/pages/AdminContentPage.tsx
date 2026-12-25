import { useCallback, useEffect, useState } from 'react';
import { BookOpen, History, RefreshCw, RotateCcw, Save, Trash2 } from 'lucide-react';
import { CURRICULUM_MODULES_META } from '../../learning/curriculum';
import {
  deleteAdminContentOverride,
  fetchAdminContentOverrides,
  rollbackAdminContentOverride,
  saveAdminContentOverride,
} from '../services/adminApi';
import { useAdminAuth } from '../context/AdminAuthContext';
import { useLiveRefresh } from '../../services/liveRefresh';
import { StatusBadge } from '../components/AdminActionPrimitives';
import type { LessonContentOverride } from '../../server/admin/adminTypes';

export function AdminContentPage() {
  const { hasPermission } = useAdminAuth();
  const canEdit = hasPermission('content.edit');

  const [overrides, setOverrides] = useState<LessonContentOverride[]>([]);
  const [selectedModuleId, setSelectedModuleId] = useState(CURRICULUM_MODULES_META[0]?.id || '');
  const [selectedLessonId, setSelectedLessonId] = useState(CURRICULUM_MODULES_META[0]?.lessonSummaries[0]?.id || '');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);

  const [form, setForm] = useState({
    titleOverride: '',
    summaryOverride: '',
    additionalNotesOverride: '',
    status: 'draft' as 'draft' | 'published' | 'archived',
    hidden: false,
  });

  const showToast = (kind: 'success' | 'error', message: string) => {
    setToast({ kind, message });
    window.setTimeout(() => setToast(null), 4500);
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminContentOverrides();
      setOverrides(res.overrides || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load content overrides.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useLiveRefresh('platform content', load, 120);

  const activeModule = CURRICULUM_MODULES_META.find((m) => m.id === selectedModuleId) || CURRICULUM_MODULES_META[0];
  const activeLesson = activeModule?.lessonSummaries.find((l) => l.id === selectedLessonId) || activeModule?.lessonSummaries[0];
  const activeOverride = overrides.find((o) => o.lessonId === activeLesson?.id) || null;

  useEffect(() => {
    if (!activeLesson) return;
    if (activeOverride) {
      setForm({
        titleOverride: activeOverride.titleOverride || '',
        summaryOverride: activeOverride.summaryOverride || '',
        additionalNotesOverride: activeOverride.additionalNotesOverride || '',
        status: activeOverride.status || (activeOverride.active ? 'published' : 'draft'),
        hidden: Boolean(activeOverride.hidden),
      });
    } else {
      setForm({
        titleOverride: '',
        summaryOverride: '',
        additionalNotesOverride: '',
        status: 'draft',
        hidden: false,
      });
    }
  }, [activeLesson?.id, activeOverride]);

  const handleSave = async () => {
    if (!activeModule || !activeLesson) return;
    setBusy(true);
    try {
      await saveAdminContentOverride({
        moduleId: activeModule.id,
        lessonId: activeLesson.id,
        titleOverride: form.titleOverride.trim() || undefined,
        summaryOverride: form.summaryOverride.trim() || undefined,
        additionalNotesOverride: form.additionalNotesOverride.trim() || undefined,
        status: form.status,
        hidden: form.hidden,
      });
      showToast('success', `Override saved as ${form.status}.`);
      await load();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to save override.');
    } finally {
      setBusy(false);
    }
  };

  const handleRollback = async (version: number) => {
    if (!activeLesson) return;
    setBusy(true);
    try {
      await rollbackAdminContentOverride(activeLesson.id, version);
      showToast('success', `Restored version v${version}.`);
      await load();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Rollback failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!activeLesson || !activeOverride) return;
    setBusy(true);
    try {
      await deleteAdminContentOverride(activeLesson.id);
      showToast('success', 'Override removed. Bundled curriculum lesson remains untouched.');
      await load();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to remove override.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl border shadow-lg text-xs font-semibold ${
            toast.kind === 'success'
              ? 'bg-[#F3FCDD] text-[#087F5B] border-[#C9E9A8]'
              : 'bg-[#FDECF3] text-[#B91C1C] border-[#F5C6D6]'
          }`}
        >
          {toast.message}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#141329]">Curriculum Content Overrides</h1>
          <p className="text-sm text-[#5C5A76] mt-0.5">
            Safely layer versioned title, summary, or note updates over bundled curriculum lessons without mutating core files.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#F5F2FB] border border-[#E4E0F0] text-xs font-semibold text-[#363450] cursor-pointer self-start"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-[#FDECF3] border border-[#F5C6D6] text-xs text-[#9F1239]">{error}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Curriculum Browser */}
        <div className="lg:col-span-4 bg-white border border-[#E4E0F0] rounded-2xl p-4 space-y-3 self-start">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#363450]">Module</span>
            <select
              value={selectedModuleId}
              onChange={(e) => {
                const mod = CURRICULUM_MODULES_META.find((m) => m.id === e.target.value);
                setSelectedModuleId(e.target.value);
                if (mod?.lessonSummaries[0]) setSelectedLessonId(mod.lessonSummaries[0].id);
              }}
              className="w-full rounded-xl border border-[#CBC4E3] bg-white px-3 py-2 text-xs text-[#141329]"
            >
              {CURRICULUM_MODULES_META.map((m) => (
                <option key={m.id} value={m.id}>M{m.number}: {m.shortTitle}</option>
              ))}
            </select>
          </label>

          <div className="space-y-1 max-h-[460px] overflow-y-auto pr-1">
            {activeModule?.lessonSummaries.map((lesson) => {
              const ov = overrides.find((o) => o.lessonId === lesson.id);
              const selected = lesson.id === activeLesson?.id;
              return (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={() => setSelectedLessonId(lesson.id)}
                  className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#F1EDFF] border-[#CBC4E3] text-[#141329]'
                      : 'bg-[#FCFAF6] border-[#E4E0F0] hover:bg-[#F5F2FB] text-[#363450]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold leading-snug">
                      {lesson.order}. {lesson.title}
                    </span>
                    {ov && <StatusBadge label={ov.status || (ov.active ? 'published' : 'draft')} />}
                  </div>
                  <div className="text-[10px] font-mono text-[#5C5A76] mt-1">{lesson.id}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Override Editor */}
        <div className="lg:col-span-8 bg-white border border-[#E4E0F0] rounded-2xl p-6 space-y-5">
          {loading ? (
            <div className="h-64 rounded-xl bg-[#F5F2FB] animate-pulse" />
          ) : activeLesson ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-2 pb-4 border-b border-[#E4E0F0]">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-mono text-[#522EE0]">
                    <BookOpen className="w-3.5 h-3.5" /> {activeModule.id} / {activeLesson.id}
                  </div>
                  <h2 className="text-lg font-bold text-[#141329] mt-1">{activeLesson.title}</h2>
                </div>
                {activeOverride && (
                  <div className="flex items-center gap-2">
                    <StatusBadge label={`v${activeOverride.version}`} tone="violet" />
                    <StatusBadge label={activeOverride.status || 'published'} />
                  </div>
                )}
              </div>

              <div className="space-y-4">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#363450]">Title Override (optional)</span>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={form.titleOverride}
                    onChange={(e) => setForm((f) => ({ ...f, titleOverride: e.target.value }))}
                    placeholder={activeLesson.title}
                    className="w-full rounded-xl border border-[#CBC4E3] px-3 py-2 text-sm text-[#141329] disabled:bg-[#F5F2FB]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#363450]">Summary / Intro Override (optional)</span>
                  <textarea
                    rows={3}
                    disabled={!canEdit}
                    value={form.summaryOverride}
                    onChange={(e) => setForm((f) => ({ ...f, summaryOverride: e.target.value }))}
                    placeholder="Optional concise summary note shown above the lesson…"
                    className="w-full rounded-xl border border-[#CBC4E3] px-3 py-2 text-sm text-[#141329] disabled:bg-[#F5F2FB]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[#363450]">Additional Instructor Notes</span>
                  <textarea
                    rows={4}
                    disabled={!canEdit}
                    value={form.additionalNotesOverride}
                    onChange={(e) => setForm((f) => ({ ...f, additionalNotesOverride: e.target.value }))}
                    placeholder="Clarifications, errata, or updated examples…"
                    className="w-full rounded-xl border border-[#CBC4E3] px-3 py-2 text-sm text-[#141329] disabled:bg-[#F5F2FB]"
                  />
                </label>

                <div className="flex flex-wrap items-center gap-4">
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[#363450]">Lifecycle Status</span>
                    <select
                      disabled={!canEdit}
                      value={form.status}
                      onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as typeof f.status }))}
                      className="rounded-xl border border-[#CBC4E3] bg-white px-3 py-2 text-xs text-[#141329]"
                    >
                      <option value="draft">Draft</option>
                      <option value="published">Published</option>
                      <option value="archived">Archived</option>
                    </select>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#363450] mt-5 cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={!canEdit}
                      checked={form.hidden}
                      onChange={(e) => setForm((f) => ({ ...f, hidden: e.target.checked }))}
                    />
                    Hide override notice from learners
                  </label>
                </div>

                {canEdit && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E4E0F0]">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSave()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C1FA48] hover:bg-[#B4F236] border border-[#89C217] text-xs font-semibold text-[#141329] cursor-pointer disabled:opacity-50"
                    >
                      <Save className="w-3.5 h-3.5" /> {busy ? 'Saving…' : 'Save Override'}
                    </button>
                    {activeOverride && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleDelete()}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FDECF3] hover:bg-[#FAD6E4] border border-[#F5C6D6] text-xs font-semibold text-[#B91C1C] cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove Override
                      </button>
                    )}
                  </div>
                )}
              </div>

              {activeOverride?.history && activeOverride.history.length > 0 && (
                <div className="pt-4 border-t border-[#E4E0F0] space-y-2.5">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#5C5A76]">
                    <History className="w-3.5 h-3.5" /> Revision History
                  </div>
                  <div className="space-y-2">
                    {[...activeOverride.history].reverse().map((h) => (
                      <div key={h.version} className="p-3 rounded-xl bg-[#FCFAF6] border border-[#E4E0F0] flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div>
                          <span className="font-mono font-bold text-[#141329]">v{h.version}</span>
                          <span className="mx-2 text-[#5C5A76]">·</span>
                          <StatusBadge label={h.status} />
                          <span className="ml-2 font-mono text-[#5C5A76]">
                            {new Date(h.savedAt).toLocaleString('en-IN')}
                          </span>
                        </div>
                        {canEdit && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleRollback(h.version)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-[#F1EDFF] border border-[#CBC4E3] text-[#522EE0] font-semibold cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" /> Rollback
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
