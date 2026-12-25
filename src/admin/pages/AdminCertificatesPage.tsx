import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, ExternalLink, Link2, RefreshCw, Search } from 'lucide-react';
import { useLiveRefresh } from '../../services/liveRefresh';
import { useAdminAuth } from '../context/AdminAuthContext';
import { fetchAdminCertificates, reconcileAdminCertificates } from '../services/adminApi';
import { StatusBadge } from '../components/AdminActionPrimitives';
import {
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SECONDARY,
  ADMIN_INPUT,
  ADMIN_SURFACE,
  AdminMetricStrip,
  AdminPageHeader,
  AdminToast,
} from '../components/AdminPageShell';
import type { AdminCertificateListItem } from '../../server/admin/adminTypes';

const STATUS_TABS = [
  { id: 'all', label: 'All' },
  { id: 'valid', label: 'Valid' },
  { id: 'revoked', label: 'Revoked' },
  { id: 'superseded', label: 'Superseded' },
  { id: 'pending_correction', label: 'Pending correction' },
] as const;

function csvCell(val: unknown): string {
  const s = String(val ?? '');
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function AdminCertificatesPage() {
  const { adminUser } = useAdminAuth();
  const isSuperAdmin = adminUser?.role === 'SUPER_ADMIN';

  const [status, setStatus] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<AdminCertificateListItem[]>([]);
  const [summary, setSummary] = useState({ total: 0, valid: 0, revoked: 0, superseded: 0, pendingCorrections: 0 });
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [reconciling, setReconciling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);

  const showToast = (kind: 'success' | 'error', message: string) => {
    setToast({ kind, message });
    window.setTimeout(() => setToast(null), 5000);
  };

  const load = useCallback(async (background = false) => {
    if (!background) setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminCertificates({ page, limit: 25, status, search });
      setRows(res.certificates || []);
      setSummary(res.summary);
      setTotalPages(Math.max(1, res.totalPages || 1));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load certificates.');
    } finally {
      setLoading(false);
    }
  }, [page, status, search]);

  useLiveRefresh('certificate', () => load(true), 60);

  useEffect(() => {
    void load();
  }, [load]);

  const handleReconcile = async () => {
    setReconciling(true);
    try {
      const r = await reconcileAdminCertificates();
      const totalRepaired = r.repairedUserIndexes + r.repairedVerifyLinks + r.repairedOwnerLocks;
      showToast(
        'success',
        totalRepaired > 0
          ? `Re-linked ${totalRepaired} record(s) across ${r.affectedUids.length} learner account(s) (scanned ${r.scannedCerts} certs).`
          : `All ${r.scannedCerts} certificate(s) and ${r.scannedOwnerLocks} owner lock(s) are already linked cleanly.`,
      );
      await load(true);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to re-link certificates.');
    } finally {
      setReconciling(false);
    }
  };

  const exportCsv = () => {
    const headers = ['Certificate ID', 'Verification ID', 'Recipient', 'Email', 'Course', 'Score %', 'Status', 'Issued At'];
    const lines = [headers.map(csvCell).join(',')];
    for (const c of rows) {
      lines.push(
        [c.certificateId, c.verificationId, c.recipientName, c.userEmail || '', c.courseTitle, c.scorePercent, c.status, c.issuedAt]
          .map(csvCell)
          .join(','),
      );
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `learnbit-certificates-page-${page}.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  return (
    <div className="space-y-6">
      <AdminToast toast={toast} />

      <AdminPageHeader
        title="Certificates"
        description="Inspect issued credentials, download official PDFs, manage status, and re-link historical records strictly by learner UID."
        actions={
          <>
            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => void handleReconcile()}
                disabled={reconciling}
                className={ADMIN_BTN_PRIMARY}
              >
                <Link2 className={`w-3.5 h-3.5 ${reconciling ? 'animate-pulse' : ''}`} />
                {reconciling ? 'Re-linking…' : 'Re-link certificates'}
              </button>
            )}
            <button
              type="button"
              onClick={exportCsv}
              disabled={rows.length === 0}
              className={ADMIN_BTN_SECONDARY}
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => void load()}
              className={ADMIN_BTN_SECONDARY}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </>
        }
      />

      <AdminMetricStrip
        loading={loading && rows.length === 0}
        items={[
          { label: 'Total issued', value: summary.total },
          { label: 'Valid', value: summary.valid, tone: 'success' },
          { label: 'Revoked', value: summary.revoked, tone: summary.revoked > 0 ? 'danger' : 'default' },
          { label: 'Superseded', value: summary.superseded, tone: 'accent' },
          { label: 'Pending corrections', value: summary.pendingCorrections, tone: summary.pendingCorrections > 0 ? 'warning' : 'default' },
        ]}
      />

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#E6E4EE] pb-3">
        <div className="flex items-center gap-5 overflow-x-auto no-scrollbar">
          {STATUS_TABS.map((t) => {
            const active = status === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => { setStatus(t.id); setPage(1); }}
                className={`text-[13px] font-medium whitespace-nowrap pb-1 border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-[#5B38F5] text-[#141329]'
                    : 'border-transparent text-[#64617A] hover:text-[#141329]'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#8A87A0] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search ID, name, or email"
            className={`${ADMIN_INPUT} pl-9`}
          />
        </div>
      </div>

      {error && (
        <div role="alert" className="px-4 py-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[13px] text-[#B91C1C]">
          {error}
        </div>
      )}

      <div className={`${ADMIN_SURFACE} overflow-hidden`}>
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 rounded-lg bg-[#F5F3FA] animate-pulse" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="p-12 text-center text-[13px] text-[#7D7A94]">
            No certificates match your current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead>
                <tr className="border-b border-[#EAE8F2] bg-[#FAF9FC] text-left text-[12px] font-medium text-[#64617A]">
                  <th className="px-5 py-3 font-medium">Recipient</th>
                  <th className="px-5 py-3 font-medium">Certificate &amp; verify ID</th>
                  <th className="px-5 py-3 font-medium">Score</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Issued</th>
                  <th className="px-5 py-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEDF5]">
                {rows.map((c) => (
                  <tr key={c.certificateId} className="hover:bg-[#FAF9FC] transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-[#141329]">{c.recipientName}</div>
                      <div className="text-[12px] text-[#7D7A94] truncate max-w-[240px]">{c.userEmail || c.uid}</div>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-[12px] text-[#3B3854]">
                      <div>{c.certificateId}</div>
                      <div className="text-[#8A87A0]">{c.verificationId}</div>
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-[#141329] tabular-nums">{c.scorePercent}%</td>
                    <td className="px-5 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge label={c.status} />
                        {c.correctionRequestPending && <StatusBadge label="correction pending" tone="amber" />}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-[12px] text-[#64617A] tabular-nums whitespace-nowrap">
                      {new Date(c.originalIssuedAt || c.issuedAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-3">
                        <Link
                          to={`/admin/certificates/${encodeURIComponent(c.certificateId)}`}
                          className="text-[13px] font-medium text-[#4C2DD8] hover:text-[#3A1FC0]"
                        >
                          Manage
                        </Link>
                        <Link
                          to={`/verify/${encodeURIComponent(c.verificationId)}`}
                          aria-label="Open public verification page"
                          className="text-[#7D7A94] hover:text-[#141329]"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="px-5 py-3 border-t border-[#EAE8F2] bg-[#FAF9FC] flex items-center justify-between text-[12px] text-[#64617A]">
            <span className="tabular-nums">Page {page} of {totalPages}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className={ADMIN_BTN_SECONDARY}
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className={ADMIN_BTN_SECONDARY}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
