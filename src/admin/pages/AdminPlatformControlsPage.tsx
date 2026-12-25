import { useCallback, useEffect, useState } from 'react';
import { History, RefreshCw, RotateCcw, Save, ShieldAlert } from 'lucide-react';
import {
  fetchAdminPlatformSettings,
  restoreAdminPlatformSettingsVersion,
  updateAdminPlatformSettings,
} from '../services/adminApi';
import { useAdminAuth } from '../context/AdminAuthContext';
import { useLiveRefresh } from '../../services/liveRefresh';
import { ConfirmActionModal } from '../components/AdminActionPrimitives';
import {
  ADMIN_BTN_ACCENT,
  ADMIN_BTN_SECONDARY,
  ADMIN_INPUT,
  ADMIN_SELECT,
  ADMIN_SURFACE,
  AdminPageHeader,
  AdminToast,
} from '../components/AdminPageShell';
import type { PlatformSettings } from '../../server/admin/adminTypes';

const TOGGLE_DEFS: Array<{ key: keyof PlatformSettings; label: string; description: string }> = [
  { key: 'allowRegistrations', label: 'Student registrations', description: 'Allow new learners to sign up for accounts.' },
  { key: 'allowExaminations', label: 'Certification examinations', description: 'Allow learners to start new formal exam attempts.' },
  { key: 'allowCertIssuance', label: 'Certificate issuance', description: 'Allow newly passed learners to generate certificates.' },
  { key: 'allowCorrections', label: 'Name correction requests', description: 'Allow learners to submit certificate name corrections.' },
  { key: 'allowSupportRequests', label: 'Support ticket creation', description: 'Allow learners to open new help desk tickets.' },
  { key: 'allowAiTutor', label: 'Ask Bitty AI tutor', description: 'Enable Ask Bitty conversational tutoring endpoints.' },
  { key: 'allowPracticeGeneration', label: 'Practice quiz generation', description: 'Enable AI-assisted practice quiz generation.' },
  { key: 'allowMockInterviews', label: 'Mock interviews', description: 'Enable interactive mock interview sessions.' },
  { key: 'allowPythonWorkspace', label: 'Python workspace', description: 'Enable the in-browser Pyodide coding workspace.' },
  { key: 'allowContentOverrides', label: 'Curriculum content overrides', description: 'Serve published admin lesson overrides to learners.' },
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

  useLiveRefresh('platform', load, 120);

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
    return <div className={`${ADMIN_SURFACE} h-64 animate-pulse bg-[#FAF9FC]`} />;
  }

  return (
    <div className="space-y-6">
      <AdminToast toast={toast} />

      <AdminPageHeader
        title="Platform controls"
        description={`Runtime feature switches and maintenance banner (v${settings.version ?? 1}). Certificate verification and existing PDF downloads stay online during maintenance.`}
        actions={
          <>
            <button type="button" onClick={() => void load()} className={ADMIN_BTN_SECONDARY}>
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            {canEdit && (
              <button type="button" disabled={busy} onClick={() => void handleSave()} className={ADMIN_BTN_ACCENT}>
                <Save className="w-3.5 h-3.5" /> {busy ? 'Saving…' : 'Save changes'}
              </button>
            )}
          </>
        }
      />

      {/* Maintenance Mode */}
      <section
        className={`rounded-xl border p-5 space-y-4 ${
          settings.maintenanceMode ? 'bg-[#FFFBEB] border-[#FDE68A]' : 'bg-white border-[#E6E4EE]'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className={`w-4 h-4 mt-0.5 ${settings.maintenanceMode ? 'text-[#B45309]' : 'text-[#5B38F5]'}`} />
            <div>
              <h2 className="text-[14px] font-semibold text-[#141329]">Maintenance mode</h2>
              <p className="text-[12px] text-[#64617A] mt-0.5">
                Pauses write-heavy operations while keeping verification and admin access online.
              </p>
            </div>
          </div>
          <label className="inline-flex items-center gap-2 cursor-pointer text-[13px] font-medium text-[#141329]">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={settings.maintenanceMode}
              onChange={(e) => setSettings((s) => (s ? { ...s, maintenanceMode: e.target.checked } : s))}
              className="w-4 h-4 accent-[#5B38F5]"
            />
            {settings.maintenanceMode ? 'Enabled' : 'Disabled'}
          </label>
        </div>
        <label className="block space-y-1">
          <span className="text-[12px] font-medium text-[#64617A]">Banner message</span>
          <input
            type="text"
            disabled={!canEdit}
            value={settings.maintenanceMessage}
            onChange={(e) => setSettings((s) => (s ? { ...s, maintenanceMessage: e.target.value } : s))}
            className={ADMIN_INPUT}
          />
        </label>
      </section>

      {/* Feature Availability */}
      <section className={`${ADMIN_SURFACE} overflow-hidden`}>
        <div className="px-5 py-3.5 border-b border-[#EAE8F2] bg-[#FAF9FC]">
          <h2 className="text-[14px] font-semibold text-[#141329]">Feature availability</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[#EFEDF5]">
          {TOGGLE_DEFS.map((t, idx) => {
            const val = settings[t.key];
            const checked = val === undefined ? true : Boolean(val);
            return (
              <label
                key={t.key}
                className={`flex items-start justify-between gap-4 px-5 py-4 hover:bg-[#FAF9FC] transition-colors cursor-pointer ${
                  idx >= 2 ? 'md:border-t md:border-[#EFEDF5]' : ''
                }`}
              >
                <div>
                  <div className="text-[13px] font-medium text-[#141329]">{t.label}</div>
                  <div className="text-[12px] text-[#7D7A94] mt-0.5">{t.description}</div>
                </div>
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={checked}
                  onChange={(e) => setSettings((s) => (s ? { ...s, [t.key]: e.target.checked } : s))}
                  className="mt-1 w-4 h-4 accent-[#5B38F5] shrink-0"
                />
              </label>
            );
          })}
        </div>
      </section>

      {/* Status Banner */}
      <section className={`${ADMIN_SURFACE} p-5 space-y-4`}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[14px] font-semibold text-[#141329]">Platform status banner</h2>
          <label className="inline-flex items-center gap-2 text-[13px] font-medium text-[#141329] cursor-pointer">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={settings.announcement.active}
              onChange={(e) =>
                setSettings((s) => (s ? { ...s, announcement: { ...s.announcement, active: e.target.checked } } : s))
              }
              className="w-4 h-4 accent-[#5B38F5]"
            />
            Active
          </label>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <label className="md:col-span-2 block space-y-1">
            <span className="text-[12px] font-medium text-[#64617A]">Message</span>
            <input
              type="text"
              disabled={!canEdit}
              value={settings.announcement.message}
              onChange={(e) =>
                setSettings((s) => (s ? { ...s, announcement: { ...s.announcement, message: e.target.value } } : s))
              }
              className={ADMIN_INPUT}
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[12px] font-medium text-[#64617A]">Severity</span>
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
              className={`${ADMIN_SELECT} w-full`}
            >
              <option value="info">Info</option>
              <option value="warning">Warning</option>
              <option value="alert">Alert</option>
            </select>
          </label>
        </div>
      </section>

      {/* Version History */}
      <section className={`${ADMIN_SURFACE} overflow-hidden`}>
        <div className="px-5 py-3.5 border-b border-[#EAE8F2] bg-[#FAF9FC] flex items-center gap-2 text-[14px] font-semibold text-[#141329]">
          <History className="w-4 h-4 text-[#5B38F5]" /> Version history
        </div>
        {!settings.history || settings.history.length === 0 ? (
          <p className="p-5 text-[13px] text-[#7D7A94]">Previous snapshots will appear here after your next save.</p>
        ) : (
          <div className="divide-y divide-[#EFEDF5]">
            {[...settings.history].reverse().map((h) => (
              <div key={h.version} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-[13px]">
                <div className="tabular-nums">
                  <span className="font-semibold text-[#141329]">v{h.version}</span>
                  <span className="mx-2 text-[#A4A1B8]">·</span>
                  <span className="text-[#64617A]">{new Date(h.updatedAt).toLocaleString('en-IN')}</span>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => setRestoreVersion(h.version)}
                    className={ADMIN_BTN_SECONDARY}
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Rollback
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <ConfirmActionModal
        open={restoreVersion !== null}
        onClose={() => setRestoreVersion(null)}
        title={`Restore configuration v${restoreVersion}?`}
        description="Creates a new audited version using the selected snapshot's feature toggles and banner settings."
        confirmLabel="Restore snapshot"
        loading={busy}
        onConfirm={() => void handleRestore()}
      />
    </div>
  );
}
