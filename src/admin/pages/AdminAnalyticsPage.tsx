import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Info, RefreshCw } from 'lucide-react';
import {
  fetchAdminAnalytics,
  type AdminAnalyticsPreset,
  type AdminAnalyticsResponse,
} from '../services/adminApi';

type ViewTab =
  | 'overview'
  | 'growth'
  | 'engagement'
  | 'learning'
  | 'examinations'
  | 'certificates'
  | 'support'
  | 'ai'
  | 'reliability';

const TABS: Array<{ id: ViewTab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'growth', label: 'User Growth' },
  { id: 'engagement', label: 'Engagement' },
  { id: 'learning', label: 'Learning' },
  { id: 'examinations', label: 'Examinations' },
  { id: 'certificates', label: 'Certificates' },
  { id: 'support', label: 'Support' },
  { id: 'ai', label: 'AI Usage' },
  { id: 'reliability', label: 'Reliability' },
];

const RANGE_OPTIONS: Array<{ value: AdminAnalyticsPreset; label: string }> = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: 'current_month', label: 'Current month' },
  { value: 'previous_month', label: 'Previous month' },
  { value: 'custom', label: 'Custom range' },
];

function KpiCard({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="bg-white border border-[#E4E0F0] rounded-2xl p-4">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5C5A76]">{label}</p>
      <p className="mt-1.5 text-2xl font-bold text-[#141329] tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-[11px] text-[#5C5A76]">{hint}</p>}
    </div>
  );
}

export function AdminAnalyticsPage() {
  const [range, setRange] = useState<AdminAnalyticsPreset>('30d');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [tab, setTab] = useState<ViewTab>('overview');
  const [data, setData] = useState<AdminAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminAnalytics(range, customStart || undefined, customEnd || undefined);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load analytics.');
    } finally {
      setLoading(false);
    }
  }, [range, customStart, customEnd]);

  useEffect(() => {
    if (range === 'custom' && (!customStart || !customEnd)) return;
    void load();
  }, [load, range, customStart, customEnd]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#141329] flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#6842FA]" />
            Analytics Centre
          </h1>
          <p className="text-xs text-[#5C5A76] mt-0.5">
            Privacy-preserving operational metrics computed on Asia/Kolkata (IST) boundaries.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={range}
            onChange={(e) => setRange(e.target.value as AdminAnalyticsPreset)}
            className="h-9 px-3 rounded-xl border border-[#CBC4E3] bg-white text-xs font-medium text-[#141329]"
          >
            {RANGE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          {range === 'custom' && (
            <>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="h-9 px-2.5 rounded-xl border border-[#CBC4E3] bg-white text-xs text-[#141329]"
              />
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="h-9 px-2.5 rounded-xl border border-[#CBC4E3] bg-white text-xs text-[#141329]"
              />
            </>
          )}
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
      </div>

      {/* View tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border transition-colors ${
              tab === t.id
                ? 'bg-[#6842FA] text-white border-[#6842FA]'
                : 'bg-white text-[#363450] border-[#E4E0F0] hover:bg-[#F5F2FB]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">{error}</div>
      )}

      {loading && !data ? (
        <div className="bg-white border border-[#E4E0F0] rounded-2xl p-10 text-center text-sm text-[#5C5A76]">
          Loading analytics…
        </div>
      ) : data ? (
        <>
          <div className="bg-[#F5F2FB] border border-[#E4E0F0] rounded-xl px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#363450]">
            <span className="inline-flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-[#6842FA]" />
              Window: <strong>{data.range.startDateIst}</strong> to <strong>{data.range.endDateIst}</strong> ({data.range.timezone}) · Source: authoritative server stores
            </span>
            <span className="text-[#5C5A76]">Updated {new Date(data.dataCoverage.generatedAt).toLocaleTimeString('en-IN')}</span>
          </div>

          {tab === 'overview' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <KpiCard label="Registered Accounts" value={data.overview.registeredAccounts} hint={`${data.overview.verifiedPercent ?? 0}% verified`} />
                <KpiCard label="New in Range" value={data.overview.newRegistrationsInRange} hint="IST period" />
                <KpiCard label="Valid Certificates" value={data.overview.certificatesIssuedTotal} hint={`${data.overview.uniqueCertificateHolders} unique holders`} />
                <KpiCard label="Open Support" value={data.overview.openSupportTickets} hint={`${data.overview.pendingCorrections} pending corrections`} />
              </div>
              <div className="bg-white border border-[#E4E0F0] rounded-2xl p-5">
                <h2 className="text-sm font-bold text-[#141329] mb-3">Registrations, Exams & Certificates Trend</h2>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data.growth.series}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E4E0F0" />
                      <XAxis dataKey="dateIst" tick={{ fontSize: 10, fill: '#5C5A76' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#5C5A76' }} />
                      <Tooltip />
                      <Line type="monotone" dataKey="registrations" name="Registrations" stroke="#6842FA" strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="exams" name="Exams" stroke="#141329" strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="certificates" name="Certificates" stroke="#65A30D" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {tab === 'growth' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 bg-white border border-[#E4E0F0] rounded-2xl p-5">
                <h2 className="text-sm font-bold text-[#141329] mb-3">Daily Registration Trend</h2>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.growth.series}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E4E0F0" />
                      <XAxis dataKey="dateIst" tick={{ fontSize: 10, fill: '#5C5A76' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#5C5A76' }} />
                      <Tooltip />
                      <Bar dataKey="registrations" name="New Accounts" fill="#6842FA" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className="bg-white border border-[#E4E0F0] rounded-2xl p-5 space-y-3">
                <h2 className="text-sm font-bold text-[#141329]">Auth Providers</h2>
                {Object.entries(data.growth.providerDistribution).length === 0 ? (
                  <p className="text-xs text-[#5C5A76]">No provider distribution data yet.</p>
                ) : (
                  Object.entries(data.growth.providerDistribution).map(([prov, count]) => (
                    <div key={prov} className="flex items-center justify-between text-xs border-b border-[#E4E0F0] pb-2">
                      <span className="text-[#363450] capitalize">{prov}</span>
                      <span className="font-mono font-semibold text-[#141329]">{count}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {(tab === 'engagement' || tab === 'learning') && (
            <div className="bg-white border border-[#E4E0F0] rounded-2xl p-6 space-y-3">
              <h2 className="text-sm font-bold text-[#141329]">
                {tab === 'engagement' ? 'Retention & Returning Learners' : 'Curriculum & Lesson Engagement'}
              </h2>
              <p className="text-xs text-[#363450] leading-relaxed">{data.dataCoverage.retentionNote}</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
                <KpiCard label="Verified Learners" value={data.overview.verifiedAccounts} />
                <KpiCard label="Exam Candidates" value={data.examinations.uniqueCandidates} />
                <KpiCard label="Certified Learners" value={data.overview.uniqueCertificateHolders} />
              </div>
            </div>
          )}

          {tab === 'examinations' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <KpiCard label="Unique Candidates" value={data.examinations.uniqueCandidates} />
                <KpiCard label="Total Attempts" value={data.examinations.totalAttempts} />
                <KpiCard label="Pass Rate" value={data.examinations.passRatePercent !== null ? `${data.examinations.passRatePercent}%` : '—'} />
                <KpiCard label="Avg Score" value={data.examinations.averageScorePercent !== null ? `${data.examinations.averageScorePercent}%` : '—'} />
              </div>
              <div className="bg-white border border-[#E4E0F0] rounded-2xl p-5">
                <h2 className="text-sm font-bold text-[#141329] mb-3">Score Distribution</h2>
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.examinations.scoreDistribution}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E4E0F0" />
                      <XAxis dataKey="band" tick={{ fontSize: 11, fill: '#5C5A76' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#5C5A76' }} />
                      <Tooltip />
                      <Bar dataKey="count" name="Attempts" fill="#6842FA" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {tab === 'certificates' && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <KpiCard label="Valid Credentials" value={data.certificates.valid} hint="Unique active certs" />
              <KpiCard label="Reissued" value={data.certificates.reissued} hint="Corrections/replacements" />
              <KpiCard label="Superseded" value={data.certificates.superseded} hint="Not counted as extra achievements" />
              <KpiCard label="Revoked" value={data.certificates.revoked} />
              <KpiCard label="Correction Total" value={data.certificates.correctionTotal} />
              <KpiCard label="Approved" value={data.certificates.correctionApproved} />
              <KpiCard label="Rejected" value={data.certificates.correctionRejected} />
              <KpiCard label="Pending Review" value={data.certificates.correctionPending} />
            </div>
          )}

          {tab === 'support' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <KpiCard label="Total Tickets" value={data.support.totalTickets} />
                <KpiCard label="Open / Active" value={data.support.open + data.support.inProgress + data.support.waiting} />
                <KpiCard label="Resolved" value={data.support.resolved} />
                <KpiCard label="Avg Satisfaction" value={data.support.avgSatisfaction !== null ? `${data.support.avgSatisfaction} / 5` : '—'} hint={`${data.support.ratingCount} ratings`} />
              </div>
              <div className="bg-white border border-[#E4E0F0] rounded-2xl p-5 space-y-2">
                <h2 className="text-sm font-bold text-[#141329]">Category Breakdown</h2>
                {Object.entries(data.support.categories).length === 0 ? (
                  <p className="text-xs text-[#5C5A76]">No support tickets recorded yet.</p>
                ) : (
                  Object.entries(data.support.categories).map(([cat, count]) => (
                    <div key={cat} className="flex items-center justify-between text-xs border-b border-[#E4E0F0] py-2">
                      <span className="text-[#363450]">{cat.replace(/_/g, ' ')}</span>
                      <span className="font-mono font-semibold text-[#141329]">{count}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'ai' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <KpiCard label="Requests (Range)" value={data.ai.totals.totalRequests} />
                <KpiCard label="Successful" value={data.ai.totals.successCount} />
                <KpiCard label="Rate Limited" value={data.ai.totals.rateLimitedCount} />
                <KpiCard label="Avg Latency" value={data.ai.totals.avgLatencyMs !== null ? `${data.ai.totals.avgLatencyMs} ms` : '—'} />
              </div>
              <p className="text-xs text-[#5C5A76]">{data.ai.privacyNote}</p>
            </div>
          )}

          {tab === 'reliability' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <KpiCard label="Python Executions" value={data.reliability.totals.execAttempts} />
                <KpiCard label="Student Coding Errors" value={data.reliability.totals.execStudentErrors} hint="Normal learning errors" />
                <KpiCard label="Platform Failures" value={data.reliability.totals.execPlatformErrors + data.reliability.totals.initFailure + data.reliability.totals.packageFailures} hint="Init / CDN / package" />
                <KpiCard label="Timeouts" value={data.reliability.totals.execTimeouts} />
              </div>
              <p className="text-xs text-[#5C5A76]">{data.reliability.privacyNote}</p>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
