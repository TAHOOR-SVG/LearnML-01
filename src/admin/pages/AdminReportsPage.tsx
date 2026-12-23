import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import { useAdminAuth } from '../context/AdminAuthContext';
import {
  downloadAdminReportCsv,
  fetchAdminReportPreview,
  type AdminAnalyticsPreset,
  type AdminReportPreview,
} from '../services/adminApi';

const REPORTS: Array<{
  id: string;
  label: string;
  readPermission: string;
  extraExportPermission?: string;
}> = [
  { id: 'registered_users', label: 'Registered Users', readPermission: 'users.read', extraExportPermission: 'users.export' },
  { id: 'account_verification', label: 'Account Verification Summary', readPermission: 'users.read', extraExportPermission: 'users.export' },
  { id: 'learning_progress', label: 'Learning Progress Summary', readPermission: 'content.read' },
  { id: 'examination_performance', label: 'Examination Performance', readPermission: 'examinations.read' },
  { id: 'certificate_issuance', label: 'Certificate Issuance', readPermission: 'certificates.read' },
  { id: 'certificate_corrections', label: 'Certificate Corrections', readPermission: 'certificates.read' },
  { id: 'certificate_revocations', label: 'Certificate Revocations', readPermission: 'certificates.read' },
  { id: 'support_tickets', label: 'Support Ticket Summary', readPermission: 'support.read' },
  { id: 'support_response', label: 'Support Response Performance', readPermission: 'support.read' },
  { id: 'platform_usage', label: 'Platform Usage', readPermission: 'system.read' },
  { id: 'ai_usage', label: 'Bitty AI Usage', readPermission: 'system.read' },
  { id: 'python_reliability', label: 'Python Runtime Reliability', readPermission: 'system.read' },
  { id: 'admin_audit', label: 'Administrative Audit Summary', readPermission: 'audit.read', extraExportPermission: 'audit.export' },
];

export function AdminReportsPage() {
  const { hasPermission } = useAdminAuth();
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const showToast = useCallback((kind: 'success' | 'error', message: string) => {
    setToast({ kind, message });
    window.setTimeout(() => setToast(null), 4000);
  }, []);

  const permittedReports = useMemo(
    () =>
      hasPermission('analytics.read')
        ? REPORTS.filter((r) => hasPermission(r.readPermission))
        : [],
    [hasPermission],
  );

  const [reportType, setReportType] = useState<string>(() => permittedReports[0]?.id || 'registered_users');
  const [range, setRange] = useState<AdminAnalyticsPreset>('30d');
  const [preview, setPreview] = useState<AdminReportPreview | null>(null);
  const [selectedCols, setSelectedCols] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (permittedReports.length > 0 && !permittedReports.some((r) => r.id === reportType)) {
      setReportType(permittedReports[0].id);
    }
  }, [permittedReports, reportType]);

  const activeReportMeta = useMemo(
    () => permittedReports.find((r) => r.id === reportType) || null,
    [permittedReports, reportType],
  );

  const canExportSelected = Boolean(
    activeReportMeta &&
      hasPermission('analytics.export') &&
      hasPermission(activeReportMeta.readPermission) &&
      (!activeReportMeta.extraExportPermission || hasPermission(activeReportMeta.extraExportPermission)),
  );

  const load = useCallback(async () => {
    if (!activeReportMeta) {
      setPreview(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetchAdminReportPreview(activeReportMeta.id, range);
      setPreview(res);
      setSelectedCols(res.columns.map((c) => c.key));
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to generate report preview.');
    } finally {
      setLoading(false);
    }
  }, [activeReportMeta, range, showToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleCol = (key: string) => {
    setSelectedCols((prev) =>
      prev.includes(key) ? (prev.length > 1 ? prev.filter((k) => k !== key) : prev) : [...prev, key],
    );
  };

  const handleExportCsv = async () => {
    if (!canExportSelected || !activeReportMeta) return;
    setExporting(true);
    try {
      await downloadAdminReportCsv(activeReportMeta.id, { range, columns: selectedCols });
      showToast('success', 'CSV report downloaded and export event audited.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'CSV export failed.');
    } finally {
      setExporting(false);
    }
  };

  const visibleColumns = preview ? preview.columns.filter((c) => selectedCols.includes(c.key)) : [];

  return (
    <div className="space-y-5">
      {toast && (
        <div
          role="status"
          className={`fixed bottom-20 lg:bottom-6 right-4 z-50 px-4 py-2.5 rounded-xl border text-xs font-semibold shadow-md print:hidden ${
            toast.kind === 'success'
              ? 'bg-[#EEFBE5] border-[#B6E096] text-[#1D4E0B]'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {toast.message}
        </div>
      )}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-xl font-bold text-[#141329] flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-[#6842FA]" />
            Reports & Exports
          </h1>
          <p className="text-xs text-[#5C5A76] mt-0.5">
            Bounded, audited exports with CSV formula-injection neutralization and print-ready summaries.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            disabled={!preview}
            className="h-9 px-3 rounded-xl border border-[#CBC4E3] bg-white text-xs font-semibold text-[#141329] hover:bg-[#F5F2FB] disabled:opacity-60 inline-flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / PDF
          </button>
          <button
            type="button"
            onClick={() => void handleExportCsv()}
            disabled={exporting || !preview || !canExportSelected}
            title={
              canExportSelected
                ? 'Download CSV report'
                : 'CSV export requires explicit export permissions (analytics.export and resource export permissions).'
            }
            className="h-9 px-3.5 rounded-xl bg-[#6842FA] text-white text-xs font-semibold hover:bg-[#522EE0] disabled:opacity-50 inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            {exporting ? 'Exporting…' : canExportSelected ? 'Export CSV' : 'CSV Export Restricted'}
          </button>
        </div>
      </div>

      <div className="bg-white border border-[#E4E0F0] rounded-2xl p-4 flex flex-wrap items-center gap-3 print:hidden">
        <select
          value={activeReportMeta?.id || ''}
          onChange={(e) => setReportType(e.target.value)}
          disabled={permittedReports.length === 0}
          className="h-9 px-3 rounded-xl border border-[#CBC4E3] bg-white text-xs font-medium text-[#141329]"
        >
          {permittedReports.length === 0 ? (
            <option value="">No permitted reports for this role</option>
          ) : (
            permittedReports.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))
          )}
        </select>
        <select
          value={range}
          onChange={(e) => setRange(e.target.value as AdminAnalyticsPreset)}
          className="h-9 px-3 rounded-xl border border-[#CBC4E3] bg-white text-xs font-medium text-[#141329]"
        >
          <option value="today">Today</option>
          <option value="7d">Last 7 days</option>
          <option value="30d">Last 30 days</option>
          <option value="90d">Last 90 days</option>
          <option value="current_month">Current month</option>
          <option value="previous_month">Previous month</option>
        </select>
      </div>

      {!loading && !preview && (
        <div className="bg-white border border-[#E4E0F0] rounded-2xl p-8 text-center text-xs text-[#5C5A76]">
          No operational reports are available for your administrator role&apos;s resource permissions.
        </div>
      )}

      {preview && (
        <div className="bg-white border border-[#E4E0F0] rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E4E0F0] pb-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#6842FA]">
                Learnbit Confidential Admin Report
              </p>
              <h2 className="text-base font-bold text-[#141329]">{preview.title}</h2>
              <p className="text-[11px] text-[#5C5A76]">
                {preview.range.startDateIst} to {preview.range.endDateIst} (IST) · {preview.rows.length} row(s)
                {preview.truncated ? ' (bounded preview capped at 250)' : ''}
              </p>
            </div>
            <p className="text-[11px] text-[#5C5A76]">Generated {new Date().toLocaleString('en-IN')}</p>
          </div>

          <div className="flex flex-wrap gap-1.5 print:hidden">
            {preview.columns.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => toggleCol(c.key)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border ${
                  selectedCols.includes(c.key)
                    ? 'bg-[#F5F2FB] border-[#6842FA] text-[#522EE0]'
                    : 'bg-white border-[#E4E0F0] text-[#5C5A76]'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          {loading ? (
            <p className="text-xs text-[#5C5A76] py-6 text-center">Loading report preview…</p>
          ) : preview.rows.length === 0 ? (
            <p className="text-xs text-[#5C5A76] py-6 text-center">No records matched this report window.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E4E0F0] text-[#5C5A76]">
                  <tr>
                    {visibleColumns.map((c) => (
                      <th key={c.key} className="py-2 pr-3 whitespace-nowrap">
                        {c.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E0F0]">
                  {preview.rows.slice(0, 100).map((row, i) => (
                    <tr key={i}>
                      {visibleColumns.map((c) => (
                        <td key={c.key} className="py-2 pr-3 whitespace-nowrap text-[#363450]">
                          {String(row[c.key] ?? '')}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
