import { useCallback, useEffect, useState } from 'react';
import { History, RefreshCw, RotateCcw, Save, ShieldAlert } from 'lucide-react';
import {
  fetchAdminPlatformSettings,
  restoreAdminPlatformSettingsVersion,
  updateAdminPlatformSettings,
} from '../services/adminApi';
import { useAdminAuth } from '../context/AdminAuthContext';
import { ConfirmActionModal, StatusBadge } from '../components/AdminActionPrimitives';
import type { PlatformSettings } from '../../server/admin/adminTypes';

const TOGGLE_DEFS: Array<{ key: keyof PlatformSettings; label: string; description: string }> = [
  { key: 'allowRegistrations', label: 'Student Registrations', description: 'Allow new learners to sign up for accounts.' },
  { key: 'allowExaminations', label: 'Certification Examinations', description: 'Allow learners to start new formal exam attempts.' },
  { key: 'allowCertIssuance', label: 'Certificate Issuance', description: 'Allow newly passed learners to generate certificates.' },
  { key: 'allowCorrections', label: 'Name Correction Requests', description: 'Allow learners to submit certificate name corrections.' },
  { key: 'allowSupportRequests', label: 'Support Ticket Creation', description: 'Allow learners to open new help desk tickets.' },
  { key: 'allowAiTutor', label: 'Ask Bitty AI Tutor', description: 'Enable Ask Bitty conversational tutoring endpoints.' },
  { key: 'allowPracticeGeneration', label: 'Practice Quiz Generation', description: 'Enable AI-assisted practice quiz generation.' },
  { key: 'allowMockInterviews', label: 'Mock Interviews', description: 'Enable interactive mock interview sessions.' },
  { key: 'allowPythonWorkspace', label: 'Python Workspace', description: 'Enable the in-browser Pyodide coding workspace.' },
  { key: 'allowContentOverrides', label: 'Curriculum Content Overrides', description: 'Serve published admin lesson overrides to learners.' },
];

export function AdminPlatformControlsPage() {
  const { hasPermission } = useAdminAuth();
  const canEdit = hasPermission('system.manage');

  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [restoreVersion, setRestoreVersion] = useState<number | null>(null);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);

  const showToast = (kind: 'success' | 'error', message: string) => {
    setToast({ kind, message });
    window.setTimeout(() => setToast(null), 4500);
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAdminPlatformSettings();
      setSettings(res);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to load platform controls.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async () => {
    if (!settings) return;
    setBusy(true);
    try {
      const res = await updateAdminPlatformSettings({
        maintenanceMode: settings.maintenanceMode,
        maintenanceMessage: settings.maintenanceMessage,
        allowRegistrations: settings.allowRegistrations,
        allowExaminations: settings.allowExaminations,
        allowCertIssuance: settings.allowCertIssuance,
        allowCorrections: settings.allowCorrections,
        allowSupportRequests: settings.allowSupportRequests,
        allowAiTutor: settings.allowAiTutor,
        allowPracticeGeneration: settings.allowPracticeGeneration,
        allowMockInterviews: settings.allowMockInterviews,
        allowPythonWorkspace: settings.allowPythonWorkspace,
        allowContentOverrides: settings.allowContentOverrides,
        announcement: settings.announcement,
      });
      setSettings(res.settings);
      showToast('success', `Platform configuration saved (v${res.settings.version ?? 1}).`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setBusy(false);
    }
  };

  const handleRestore = async () => {
    if (restoreVersion === null) return;
    setBusy(true);
    try {
      const res = await restoreAdminPlatformSettingsVersion(restoreVersion);
      setSettings(res.settings);
      setRestoreVersion(null);
      showToast('success', `Restored configuration snapshot v${restoreVersion}.`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Rollback failed.');
    } finally {
      setBusy(false);
    }
  };

  if (loading || !settings) {
    return <div className="h-64 rounded-2xl bg-white border border-[#E4E0F0] animate-pulse" />;
  }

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
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-[#141329]">Platform Controls</h1>
            <StatusBadge label={`v${settings.version ?? 1}`} tone="violet" />
          </div>
          <p className="text-sm text-[#5C5A76] mt-0.5">
            Runtime feature controls and maintenance banner. Public certificate verification and existing PDF downloads stay online even during maintenance.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#F5F2FB] border border-[#E4E0F0] text-xs font-semibold text-[#363450] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
          {canEdit && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C1FA48] hover:bg-[#B4F236] border border-[#89C217] text-xs font-semibold text-[#141329] cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" /> {busy ? 'Saving…' : 'Save Changes'}
            </button>
          )}
        </div>
      </div>

      {/* Maintenance Mode Card */}
      <div className={`rounded-2xl border p-6 space-y-4 ${settings.maintenanceMode ? 'bg-[#FFF7DA] border-[#F3D999]' : 'bg-white border-[#E4E0F0]'}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className={`w-5 h-5 ${settings.maintenanceMode ? 'text-[#7C3A06]' : 'text-[#522EE0]'}`} />
            <div>
              <h2 className="text-sm font-bold text-[#141329]">Maintenance Mode</h2>
              <p className="text-xs text-[#5C5A76]">Blocks new write-heavy operations while preserving verification and admin access.</p>
            </div>
          </div>
          <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold text-[#141329]">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={settings.maintenanceMode}
              onChange={(e) => setSettings((s) => (s ? { ...s, maintenanceMode: e.target.checked } : s))}
              className="w-4 h-4 accent-[#6842FA]"
            />
            {settings.maintenanceMode ? 'Enabled' : 'Disabled'}
          </label>
        </div>
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-[#363450]">Maintenance Banner Message</span>
          <input
            type="text"
            disabled={!canEdit}
            value={settings.maintenanceMessage}
            onChange={(e) => setSettings((s) => (s ? { ...s, maintenanceMessage: e.target.value } : s))}
            className="w-full rounded-xl bg-white border border-[#CBC4E3] px-3 py-2 text-sm text-[#141329]"
          />
        </label>
      </div>

      {/* Feature Toggles Grid */}
      <div className="bg-white border border-[#E4E0F0] rounded-2xl p-6 space-y-4">
        <h2 className="text-sm font-bold text-[#141329]">Feature Availability Controls</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {TOGGLE_DEFS.map((t) => {
            const val = settings[t.key];
            const checked = val === undefined ? true : Boolean(val);
            return (
              <label
                key={t.key}
                className="flex items-start justify-between gap-3 p-4 rounded-xl bg-[#FCFAF6] border border-[#E4E0F0] cursor-pointer"
              >
                <div>
                  <div className="text-sm font-semibold text-[#141329]">{t.label}</div>
                  <div className="text-xs text-[#5C5A76] mt-0.5">{t.description}</div>
                </div>
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={checked}
                  onChange={(e) => setSettings((s) => (s ? { ...s, [t.key]: e.target.checked } : s))}
                  className="mt-1 w-4 h-4 accent-[#6842FA] shrink-0"
                />
              </label>
            );
          })}
        </div>
      </div>

      {/* Quick Global Banner */}
      <div className="bg-white border border-[#E4E0F0] rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#141329]">Platform Status Banner</h2>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#141329] cursor-pointer">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={settings.announcement.active}
              onChange={(e) =>
                setSettings((s) => (s ? { ...s, announcement: { ...s.announcement, active: e.target.checked } } : s))
              }
              className="w-4 h-4 accent-[#6842FA]"
            />
            Active
          </label>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <label className="md:col-span-2 block space-y-1">
            <span className="text-xs font-semibold text-[#363450]">Message</span>
            <input
              type="text"
              disabled={!canEdit}
              value={settings.announcement.message}
              onChange={(e) =>
                setSettings((s) => (s ? { ...s, announcement: { ...s.announcement, message: e.target.value } } : s))
              }
              className="w-full rounded-xl border border-[#CBC4E3] px-3 py-2 text-sm text-[#141329]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[#363450]">Severity</span>
            <select
              disabled={!canEdit}
              value={settings.announcement.level}
              onChange={(e) =>
                setSettings((s) =>
                  s
                    ? { ...s, announcement: { ...s.announcement, level: e.target.value as 'info' | 'warning' | 'alert' } }
                    : s,
                )
              }
              className="w-full rounded-xl border border-[#CBC4E3] bg-white px-3 py-2 text-sm text-[#141329]"
            >
              <option value="info">Info</option>
              <option value="warning">Warning</option>
              <option value="alert">Alert</option>
            </select>
          </label>
        </div>
      </div>

      {/* Version History & Rollback */}
      <div className="bg-white border border-[#E4E0F0] rounded-2xl p-6 space-y-3">
        <div className="inline-flex items-center gap-1.5 text-sm font-bold text-[#141329]">
          <History className="w-4 h-4 text-[#522EE0]" /> Configuration Version History
        </div>
        {!settings.history || settings.history.length === 0 ? (
          <p className="text-xs text-[#5C5A76]">Previous configuration snapshots will appear here after your next update.</p>
        ) : (
          <div className="space-y-2">
            {[...settings.history].reverse().map((h) => (
              <div key={h.version} className="p-3 rounded-xl bg-[#FCFAF6] border border-[#E4E0F0] flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-mono font-bold text-[#141329]">v{h.version}</span>
                  <span className="mx-2 text-[#5C5A76]">·</span>
                  <span className="font-mono text-[#5C5A76]">{new Date(h.updatedAt).toLocaleString('en-IN')}</span>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => setRestoreVersion(h.version)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-[#F1EDFF] border border-[#CBC4E3] text-[#522EE0] font-semibold cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" /> Rollback
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmActionModal
        open={restoreVersion !== null}
        onClose={() => setRestoreVersion(null)}
        title={`Restore Configuration v${restoreVersion}?`}
        description="Creates a new audited version using the selected snapshot's feature toggles and banner settings."
        confirmLabel="Restore Snapshot"
        loading={busy}
        onConfirm={() => void handleRestore()}
      />
    </div>
  );
}
