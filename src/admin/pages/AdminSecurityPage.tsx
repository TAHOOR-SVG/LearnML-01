import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';
import {
  fetchAdminSecurityOverview,
  reviewAdminSecurityAlert,
  type AdminSecurityOverview,
} from '../services/adminApi';
import { StatusBadge } from '../components/AdminActionPrimitives';
import { useAdminAuth } from '../context/AdminAuthContext';
import { useLiveRefresh } from '../../services/liveRefresh';

export function AdminSecurityPage() {
  const { hasPermission } = useAdminAuth();
  const canManageAlerts = hasPermission('system.manage');
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const showToast = useCallback((kind: 'success' | 'error', message: string) => {
    setToast({ kind, message });
    window.setTimeout(() => setToast(null), 4000);
  }, []);
  const [data, setData] = useState<AdminSecurityOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionFilter, setActionFilter] = useState('ALL');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminSecurityOverview();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load security overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useLiveRefresh('account system users billing certificate', load, 90);

  const handleReview = async (alertId: string, status: 'reviewed' | 'resolved') => {
    setBusyId(alertId);
    try {
      await reviewAdminSecurityAlert(alertId, { status, note: `Marked ${status} from Security Centre.` });
      showToast('success', `Alert marked ${status}.`);
      await load();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Failed to update alert.');
    } finally {
      setBusyId(null);
    }
  };

  const filteredEvents = (data?.events || []).filter(
    (ev) => actionFilter === 'ALL' || ev.action === actionFilter,
  );
  const uniqueActions = Array.from(new Set((data?.events || []).map((e) => e.action)));

  return (
    <div className="space-y-5">
      {toast && (
        <div
          role="status"
          className={`fixed bottom-20 lg:bottom-6 right-4 z-50 px-4 py-2.5 rounded-xl border text-xs font-semibold shadow-md ${
            toast.kind === 'success'
              ? 'bg-[#EEFBE5] border-[#B6E096] text-[#1D4E0B]'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {toast.message}
        </div>
      )}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#141329] flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-[#6842FA]" />
            Security Centre
          </h1>
          <p className="text-xs text-[#5C5A76] mt-0.5">
            Actionable defensive alerts and real server-recorded audit history. Manual administrative review only.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="h-9 px-3 rounded-xl border border-[#E4E0F0] bg-white text-xs font-semibold text-[#141329] hover:bg-[#F5F2FB] inline-flex items-center gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">{error}</div>
      )}

      {loading && !data ? (
        <div className="bg-white border border-[#E4E0F0] rounded-2xl p-10 text-center text-sm text-[#5C5A76]">
          Loading security centre…
        </div>
      ) : data ? (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white border border-[#E4E0F0] rounded-2xl p-4">
              <p className="text-[11px] font-semibold uppercase text-[#5C5A76]">Open Alerts</p>
              <p className="mt-1.5 text-2xl font-bold text-[#141329] tabular-nums">{data.summary.openAlerts}</p>
            </div>
            <div className="bg-white border border-[#E4E0F0] rounded-2xl p-4">
              <p className="text-[11px] font-semibold uppercase text-[#5C5A76]">Access Denials</p>
              <p className="mt-1.5 text-2xl font-bold text-[#141329] tabular-nums">{data.summary.accessDenials}</p>
            </div>
            <div className="bg-white border border-[#E4E0F0] rounded-2xl p-4">
              <p className="text-[11px] font-semibold uppercase text-[#5C5A76]">Role Changes</p>
              <p className="mt-1.5 text-2xl font-bold text-[#141329] tabular-nums">{data.summary.roleChanges}</p>
            </div>
            <div className="bg-white border border-[#E4E0F0] rounded-2xl p-4">
              <p className="text-[11px] font-semibold uppercase text-[#5C5A76]">Data Exports</p>
              <p className="mt-1.5 text-2xl font-bold text-[#141329] tabular-nums">{data.summary.dataExports}</p>
            </div>
          </div>

          <div className="bg-white border border-[#E4E0F0] rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#141329]">Actionable Security Alerts</h2>
            {data.alerts.length === 0 ? (
              <p className="text-xs text-[#5C5A76]">No threshold alerts triggered from current audit events.</p>
            ) : (
              <div className="space-y-3">
                {data.alerts.map((alert) => (
                  <div
                    key={alert.alertId}
                    className="border border-[#E4E0F0] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge label={alert.severity} />
                        <StatusBadge label={alert.status} />
                        <span className="text-xs font-bold text-[#141329]">{alert.title}</span>
                      </div>
                      <p className="text-xs text-[#363450]">{alert.description}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {canManageAlerts ? (
                        <>
                          {alert.status !== 'reviewed' && (
                            <button
                              type="button"
                              disabled={busyId === alert.alertId}
                              onClick={() => void handleReview(alert.alertId, 'reviewed')}
                              className="h-8 px-3 rounded-lg border border-[#CBC4E3] bg-white text-xs font-semibold text-[#522EE0] hover:bg-[#F5F2FB]"
                            >
                              Mark Reviewed
                            </button>
                          )}
                          {alert.status !== 'resolved' && (
                            <button
                              type="button"
                              disabled={busyId === alert.alertId}
                              onClick={() => void handleReview(alert.alertId, 'resolved')}
                              className="h-8 px-3 rounded-lg bg-[#6842FA] text-white text-xs font-semibold hover:bg-[#522EE0]"
                            >
                              Resolve
                            </button>
                          )}
                        </>
                      ) : (
                        <span className="px-2.5 py-1 rounded-lg bg-[#F5F2FB] border border-[#E4E0F0] text-[11px] font-medium text-[#5C5A76]">
                          Read-only audit access
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-[#E4E0F0] rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#141329]">Security Audit Stream</h2>
              <select
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value)}
                className="h-8 px-2.5 rounded-lg border border-[#CBC4E3] bg-white text-xs text-[#141329]"
              >
                <option value="ALL">All actions</option>
                {uniqueActions.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E4E0F0] text-[#5C5A76]">
                  <tr>
                    <th className="py-2 pr-3">Time</th>
                    <th className="py-2 pr-3">Action</th>
                    <th className="py-2 pr-3">Actor</th>
                    <th className="py-2 pr-3">Role</th>
                    <th className="py-2">Target</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E0F0]">
                  {filteredEvents.slice(0, 50).map((ev) => (
                    <tr key={ev.logId}>
                      <td className="py-2 pr-3 font-mono whitespace-nowrap">{new Date(ev.timestamp).toLocaleString('en-IN')}</td>
                      <td className="py-2 pr-3 font-mono font-semibold text-[#522EE0]">{ev.action}</td>
                      <td className="py-2 pr-3">{ev.actorEmail || '—'}</td>
                      <td className="py-2 pr-3">{ev.actorRole}</td>
                      <td className="py-2 font-mono">{ev.targetType}:{ev.targetId}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
