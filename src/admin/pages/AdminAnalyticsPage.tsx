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
import { RefreshCw } from 'lucide-react';
import {
  fetchAdminAnalytics,
  type AdminAnalyticsPreset,
  type AdminAnalyticsResponse,
} from '../services/adminApi';
import {
  ADMIN_BTN_SECONDARY,
  ADMIN_INPUT,
  ADMIN_SELECT,
  ADMIN_SURFACE,
  AdminMetricStrip,
  AdminPageHeader,
} from '../components/AdminPageShell';
import { useLiveRefresh } from '../../services/liveRefresh';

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
  { id: 'growth', label: 'Growth' },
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

const TOOLTIP_STYLE = {
  backgroundColor: '#FFFFFF',
  border: '1px solid #E6E4EE',
  borderRadius: '10px',
  boxShadow: '0 4px 12px rgba(20, 19, 41, 0.06)',
  fontSize: '12px',
  color: '#141329',
};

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

  useLiveRefresh(
    'users account certificate support examination billing',
    () => {
      if (range === 'custom' && (!customStart || !customEnd)) return;
      void load();
    },
    120,
  );

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Analytics"
        description="Operational metrics computed on Asia/Kolkata (IST) boundaries from authoritative server records."
        actions={
          <>
            <select
              value={range}
              onChange={(e) => setRange(e.target.value as AdminAnalyticsPreset)}
              className={ADMIN_SELECT}
              aria-label="Date range"
            >
              {RANGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {range === 'custom' && (
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className={`${ADMIN_INPUT} w-auto`}
                  aria-label="Start date"
                />
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className={`${ADMIN_INPUT} w-auto`}
                  aria-label="End date"
                />
              </div>
            )}
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className={ADMIN_BTN_SECONDARY}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </>
        }
      />

      {/* Underline Tab Bar */}
      <div className="border-b border-[#E6E4EE] overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-5 min-w-max">
          {TABS.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`pb-2.5 text-[13px] font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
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
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-[13px] text-[#B91C1C]">
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="space-y-4">
          <AdminMetricStrip
            loading
            items={[
              { label: 'Registered accounts', value: '—' },
              { label: 'New in range', value: '—' },
              { label: 'Valid certificates', value: '—' },
              { label: 'Open support', value: '—' },
            ]}
          />
          <div className={`${ADMIN_SURFACE} h-72 animate-pulse bg-[#FAF9FC]`} />
        </div>
      ) : data ? (
        <>
          {tab === 'overview' && (
            <div className="space-y-5">
              <AdminMetricStrip
                items={[
                  {
                    label: 'Registered accounts',
                    value: data.overview.registeredAccounts,
                    hint: `${data.overview.verifiedPercent ?? 0}% verified`,
                  },
                  {
                    label: 'New in range',
                    value: data.overview.newRegistrationsInRange,
                    hint: `${data.range.startDateIst} to ${data.range.endDateIst}`,
                  },
                  {
                    label: 'Valid certificates',
                    value: data.overview.certificatesIssuedTotal,
                    hint: `${data.overview.uniqueCertificateHolders} unique holders`,
                    tone: 'accent',
                  },
                  {
                    label: 'Open support',
                    value: data.overview.openSupportTickets,
                    hint: `${data.overview.pendingCorrections} pending corrections`,
                    tone: data.overview.openSupportTickets > 0 ? 'warning' : 'default',
                  },
                ]}
              />

              <section className={`${ADMIN_SURFACE} p-5`}>
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div>
                    <h2 className="text-[14px] font-semibold text-[#141329]">Registrations, exams &amp; certificates</h2>
                    <p className="text-[12px] text-[#7D7A94] mt-0.5">Daily activity across the selected IST window</p>
                  </div>
                  <div className="flex items-center gap-4 text-[12px] text-[#64617A]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-0.5 rounded bg-[#5B38F5]" /> Registrations
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-0.5 rounded bg-[#141329]" /> Exams
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-0.5 rounded bg-[#059669]" /> Certificates
                    </span>
                  </div>
                </div>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data.growth.series} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#EFEDF5" vertical={false} />
                      <XAxis dataKey="dateIst" tick={{ fontSize: 11, fill: '#7D7A94' }} tickLine={false} axisLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#7D7A94' }} tickLine={false} axisLine={false} />
                      <Tooltip contentStyle={TOOLTIP_STYLE} />
                      <Line type="monotone" dataKey="registrations" name="Registrations" stroke="#5B38F5" strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="exams" name="Exams" stroke="#141329" strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="certificates" name="Certificates" stroke="#059669" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </section>
            </div>
          )}

          {tab === 'growth' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <section className={`lg:col-span-2 ${ADMIN_SURFACE} p-5`}>
                <h2 className="text-[14px] font-semibold text-[#141329] mb-4">Daily new accounts</h2>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.growth.series} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#EFEDF5" vertical={false} />
                      <XAxis dataKey="dateIst" tick={{ fontSize: 11, fill: '#7D7A94' }} tickLine={false} axisLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#7D7A94' }} tickLine={false} axisLine={false} />
                      <Tooltip contentStyle={TOOLTIP_STYLE} />
                      <Bar dataKey="registrations" name="New accounts" fill="#5B38F5" radius={[5, 5, 0, 0]} maxBarSize={32} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>
              <section className={`${ADMIN_SURFACE} p-5`}>
                <h2 className="text-[14px] font-semibold text-[#141329] mb-3">Sign-in providers</h2>
                {Object.entries(data.growth.providerDistribution).length === 0 ? (
                  <p className="text-[13px] text-[#7D7A94]">No provider distribution recorded yet.</p>
                ) : (
                  <div className="divide-y divide-[#EFEDF5]">
                    {Object.entries(data.growth.providerDistribution).map(([prov, count]) => (
                      <div key={prov} className="flex items-center justify-between py-2.5 text-[13px]">
                        <span className="text-[#4B4863] capitalize">{prov}</span>
                        <span className="font-semibold text-[#141329] tabular-nums">{count}</span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {(tab === 'engagement' || tab === 'learning') && (
            <div className="space-y-5">
              <AdminMetricStrip
                items={[
                  { label: 'Verified learners', value: data.overview.verifiedAccounts },
                  { label: 'Exam candidates', value: data.examinations.uniqueCandidates },
                  { label: 'Certified learners', value: data.overview.uniqueCertificateHolders, tone: 'success' },
                ]}
              />
              <section className={`${ADMIN_SURFACE} p-5`}>
                <h2 className="text-[14px] font-semibold text-[#141329]">
                  {tab === 'engagement' ? 'Retention & returning learners' : 'Curriculum & lesson engagement'}
                </h2>
                <p className="text-[13px] text-[#64617A] mt-1.5 leading-relaxed max-w-3xl">
                  {data.dataCoverage.retentionNote}
                </p>
              </section>
            </div>
          )}

          {tab === 'examinations' && (
            <div className="space-y-5">
              <AdminMetricStrip
                items={[
                  { label: 'Unique candidates', value: data.examinations.uniqueCandidates },
                  { label: 'Total attempts', value: data.examinations.totalAttempts },
                  {
                    label: 'Pass rate',
                    value: data.examinations.passRatePercent !== null ? `${data.examinations.passRatePercent}%` : '—',
                    tone: 'success',
                  },
                  {
                    label: 'Average score',
                    value: data.examinations.averageScorePercent !== null ? `${data.examinations.averageScorePercent}%` : '—',
                  },
                ]}
              />
              <section className={`${ADMIN_SURFACE} p-5`}>
                <h2 className="text-[14px] font-semibold text-[#141329] mb-4">Score distribution</h2>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.examinations.scoreDistribution} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#EFEDF5" vertical={false} />
                      <XAxis dataKey="band" tick={{ fontSize: 11, fill: '#7D7A94' }} tickLine={false} axisLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#7D7A94' }} tickLine={false} axisLine={false} />
                      <Tooltip contentStyle={TOOLTIP_STYLE} />
                      <Bar dataKey="count" name="Attempts" fill="#5B38F5" radius={[5, 5, 0, 0]} maxBarSize={42} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>
            </div>
          )}

          {tab === 'certificates' && (
            <div className="space-y-5">
              <AdminMetricStrip
                items={[
                  { label: 'Valid credentials', value: data.certificates.valid, hint: 'Unique active certs', tone: 'success' },
                  { label: 'Reissued', value: data.certificates.reissued, hint: 'Corrections & replacements' },
                  { label: 'Superseded', value: data.certificates.superseded, hint: 'Not double-counted' },
                  { label: 'Revoked', value: data.certificates.revoked, tone: data.certificates.revoked > 0 ? 'danger' : 'default' },
                ]}
              />
              <AdminMetricStrip
                items={[
                  { label: 'Correction requests', value: data.certificates.correctionTotal },
                  { label: 'Approved', value: data.certificates.correctionApproved, tone: 'success' },
                  { label: 'Rejected', value: data.certificates.correctionRejected },
                  { label: 'Pending review', value: data.certificates.correctionPending, tone: data.certificates.correctionPending > 0 ? 'warning' : 'default' },
                ]}
              />
            </div>
          )}

          {tab === 'support' && (
            <div className="space-y-5">
              <AdminMetricStrip
                items={[
                  { label: 'Total tickets', value: data.support.totalTickets },
                  { label: 'Open / active', value: data.support.open + data.support.inProgress + data.support.waiting, tone: 'warning' },
                  { label: 'Resolved', value: data.support.resolved, tone: 'success' },
                  {
                    label: 'Avg satisfaction',
                    value: data.support.avgSatisfaction !== null ? `${data.support.avgSatisfaction} / 5` : '—',
                    hint: `${data.support.ratingCount} ratings`,
                  },
                ]}
              />
              <section className={`${ADMIN_SURFACE} p-5`}>
                <h2 className="text-[14px] font-semibold text-[#141329] mb-3">Tickets by category</h2>
                {Object.entries(data.support.categories).length === 0 ? (
                  <p className="text-[13px] text-[#7D7A94]">No support tickets recorded yet.</p>
                ) : (
                  <div className="divide-y divide-[#EFEDF5]">
                    {Object.entries(data.support.categories).map(([cat, count]) => (
                      <div key={cat} className="flex items-center justify-between py-2.5 text-[13px]">
                        <span className="text-[#4B4863] capitalize">{cat.replace(/_/g, ' ').toLowerCase()}</span>
                        <span className="font-semibold text-[#141329] tabular-nums">{count}</span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {tab === 'ai' && (
            <div className="space-y-4">
              <AdminMetricStrip
                items={[
                  { label: 'Requests in range', value: data.ai.totals.totalRequests },
                  { label: 'Successful', value: data.ai.totals.successCount, tone: 'success' },
                  { label: 'Rate limited', value: data.ai.totals.rateLimitedCount, tone: data.ai.totals.rateLimitedCount > 0 ? 'warning' : 'default' },
                  { label: 'Avg latency', value: data.ai.totals.avgLatencyMs !== null ? `${data.ai.totals.avgLatencyMs} ms` : '—' },
                ]}
              />
              <p className="text-[12px] text-[#7D7A94]">{data.ai.privacyNote}</p>
            </div>
          )}

          {tab === 'reliability' && (
            <div className="space-y-4">
              <AdminMetricStrip
                items={[
                  { label: 'Python executions', value: data.reliability.totals.execAttempts },
                  { label: 'Student code errors', value: data.reliability.totals.execStudentErrors, hint: 'Expected learning errors' },
                  {
                    label: 'Platform failures',
                    value: data.reliability.totals.execPlatformErrors + data.reliability.totals.initFailure + data.reliability.totals.packageFailures,
                    hint: 'Init, CDN, or package',
                    tone: 'warning',
                  },
                  { label: 'Timeouts', value: data.reliability.totals.execTimeouts },
                ]}
              />
              <p className="text-[12px] text-[#7D7A94]">{data.reliability.privacyNote}</p>
            </div>
          )}

          <p className="text-[12px] text-[#8A87A0]">
            Window {data.range.startDateIst} to {data.range.endDateIst} ({data.range.timezone}) · Updated{' '}
            {new Date(data.dataCoverage.generatedAt).toLocaleTimeString('en-IN')}
          </p>
        </>
      ) : null}
    </div>
  );
}
