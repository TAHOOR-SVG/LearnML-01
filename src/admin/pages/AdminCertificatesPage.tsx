import { useLiveRefresh } from '../../services/liveRefresh';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, ExternalLink, RefreshCw, Search } from 'lucide-react';
import { fetchAdminCertificates } from '../services/adminApi';
import { StatusBadge } from '../components/AdminActionPrimitives';
import type { AdminCertificateListItem } from '../../server/admin/adminTypes';

const STATUS_TABS = [
  { id: 'all', label: 'All' },
  { id: 'valid', label: 'Valid' },
  { id: 'revoked', label: 'Revoked' },
  { id: 'superseded', label: 'Superseded' },
  { id: 'pending_correction', label: 'Pending Correction' },
] as const;

function csvCell(val: unknown): string {
  const s = String(val ?? '');
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function AdminCertificatesPage() {
  const [status, setStatus] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<AdminCertificateListItem[]>([]);
  const [summary, setSummary] = useState({ total: 0, valid: 0, revoked: 0, superseded: 0, pendingCorrections: 0 });
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (background=false) => {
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
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#141329]">Certificates</h1>
          <p className="text-sm text-[#5C5A76] mt-0.5">
            Inspect issued credentials, verify statuses, download official PDFs, and manage revocations or restorations.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            disabled={rows.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#F5F2FB] border border-[#E4E0F0] text-xs font-semibold text-[#363450] cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#F5F2FB] border border-[#E4E0F0] text-xs font-semibold text-[#363450] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: 'Total', value: summary.total, color: 'text-[#141329]' },
          { label: 'Valid', value: summary.valid, color: 'text-[#087F5B]' },
          { label: 'Revoked', value: summary.revoked, color: 'text-[#B91C1C]' },
          { label: 'Superseded', value: summary.superseded, color: 'text-[#522EE0]' },
          { label: 'Pending Corrections', value: summary.pendingCorrections, color: 'text-[#7C3A06]' },
        ].map((k) => (
          <div key={k.label} className="bg-white border border-[#E4E0F0] rounded-2xl p-4">
            <div className="text-xs text-[#5C5A76]">{k.label}</div>
            <div className={`text-2xl font-bold font-mono mt-1 ${k.color}`}>{k.value}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {STATUS_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => { setStatus(t.id); setPage(1); }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer ${
                status === t.id
                  ? 'bg-[#6842FA] text-white'
                  : 'bg-white text-[#363450] border border-[#E4E0F0] hover:bg-[#F5F2FB]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#5C5A76] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search ID, name, or email…"
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-[#CBC4E3] text-xs text-[#141329]"
          />
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-[#FDECF3] border border-[#F5C6D6] text-xs text-[#9F1239]">{error}</div>
      )}

      <div className="bg-white border border-[#E4E0F0] rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3].map((i) => <div key={i} className="h-14 rounded-xl bg-[#F5F2FB] animate-pulse" />)}
          </div>
        ) : rows.length === 0 ? (
          <div className="p-12 text-center text-sm text-[#5C5A76]">No certificates match your current filters.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#FCFAF6] border-b border-[#E4E0F0] text-left text-[11px] font-mono uppercase text-[#5C5A76]">
                <tr>
                  <th className="px-5 py-3">Recipient</th>
                  <th className="px-5 py-3">Certificate / Verify ID</th>
                  <th className="px-5 py-3">Score</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Issued</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E0F0]">
                {rows.map((c) => (
                  <tr key={c.certificateId} className="hover:bg-[#FCFAF6]">
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-[#141329]">{c.recipientName}</div>
                      <div className="text-xs text-[#5C5A76]">{c.userEmail || c.uid}</div>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-[#363450]">
                      <div>{c.certificateId}</div>
                      <div className="text-[#5C5A76]">{c.verificationId}</div>
                    </td>
                    <td className="px-5 py-3.5 font-mono font-bold text-[#141329]">{c.scorePercent}%</td>
                    <td className="px-5 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        <StatusBadge label={c.status} />
                        {c.correctionRequestPending && <StatusBadge label="correction pending" tone="amber" />}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-[#5C5A76] whitespace-nowrap">
                      {new Date(c.originalIssuedAt || c.issuedAt).toLocaleDateString('en-IN')}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          to={`/admin/certificates/${encodeURIComponent(c.certificateId)}`}
                          className="px-3 py-1.5 rounded-lg bg-[#F1EDFF] hover:bg-[#E7E0FF] text-xs font-semibold text-[#522EE0]"
                        >
                          Manage
                        </Link>
                        <Link
                          to={`/verify/${encodeURIComponent(c.verificationId)}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#5C5A76] hover:text-[#141329]"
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
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-[#5C5A76]">
          <span>Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-3 py-1.5 rounded-lg bg-white border border-[#E4E0F0] font-semibold cursor-pointer disabled:opacity-50"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1.5 rounded-lg bg-white border border-[#E4E0F0] font-semibold cursor-pointer disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
