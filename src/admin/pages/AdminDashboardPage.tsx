import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, ArrowRight, RefreshCw } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useLiveRefresh } from '../../services/liveRefresh';
import { useAdminAuth } from '../context/AdminAuthContext';
import { fetchAdminDashboard } from '../services/adminApi';
import { StatusBadge } from '../components/AdminActionPrimitives';
import {
  ADMIN_BTN_SECONDARY,
  ADMIN_SURFACE,
  AdminMetricStrip,
  AdminPageHeader,
} from '../components/AdminPageShell';
import type {
  AdminDashboardResponse,
  MetricValue,
  MetricsTimeRange,
} from '../../server/admin/adminTypes';

const RANGE_OPTIONS: Array<{ value: MetricsTimeRange; label: string }> = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: '7d', label: '7D' },
  { value: '30d', label: '30D' },
  { value: '90d', label: '90D' },
];

function getGreeting(): string {
  const hour = Number(
    new Intl.DateTimeFormat('en-IN', {
      hour: 'numeric',
      hour12: false,
      timeZone: 'Asia/Kolkata',
    }).format(new Date()),
  );
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function metricValue(metric: MetricValue<number> | undefined, suffix = ''): string | number {
  if (!metric?.available || metric.value === null) return '—';
  return suffix ? `${metric.value}${suffix}` : metric.value;
}

export function AdminDashboardPage() {
  const { adminUser, preferences } = useAdminAuth();
  const initialRange = (
    ['today', 'yesterday', '7d', '30d', '90d'].includes(preferences.defaultDateRange)
      ? preferences.defaultDateRange
      : '7d'
  ) as MetricsTimeRange;

  const [range, setRange] = useState<MetricsTimeRange>(initialRange);
  const [data, setData] = useState<AdminDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async (selectedRange: MetricsTimeRange, background = false) => {
    if (!background) setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminDashboard(selectedRange);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useLiveRefresh(
    'users account certificate support examination billing',
    () => loadDashboard(range, true),
    60,
  );

  useEffect(() => {
    void loadDashboard(range);
  }, [range, loadDashboard]);

  const firstName = (adminUser?.displayName || 'Admin').split(/\s+/)[0];
  const examDist = data?.examDistribution || { passed: 0, failed: 0, expired: 0, inProgress: 0 };
  const totalExamEvents = examDist.passed + examDist.failed + examDist.expired + examDist.inProgress;
  const hasSeriesActivity = Boolean(
    data?.timeSeries.some(
      (pt) => pt.activeUsers > 0 || pt.examsAttempted > 0 || pt.certificatesIssued > 0,
    ),
  );

  const queueItems = [
    {
      label: 'Certificate corrections',
      count: data?.pendingActions.pendingCorrectionRequests ?? 0,
      to: '/admin/corrections',
    },
    {
      label: 'Open support tickets',
      count: data?.pendingActions.openSupportTickets ?? 0,
      to: '/admin/support',
    },
    {
      label: 'Account recovery requests',
      count: data?.pendingActions.pendingRecoveryRequests ?? 0,
      to: '/admin/recovery',
    },
  ];

  const examRows = [
    { label: 'Passed', count: examDist.passed, bar: 'bg-[#059669]' },
    { label: 'Did not pass', count: examDist.failed, bar: 'bg-[#DC2626]' },
    { label: 'Expired / auto-submitted', count: examDist.expired, bar: 'bg-[#D97706]' },
    { label: 'In progress', count: examDist.inProgress, bar: 'bg-[#5B38F5]' },
  ];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={`${getGreeting()}, ${firstName}`}
        description="Live overview of learners, examinations, certificates, and support operations (IST)."
        actions={
          <>
            <div className="inline-flex bg-white border border-[#E6E4EE] rounded-lg p-0.5">
              {RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setRange(opt.value)}
                  className={`px-2.5 py-1.5 rounded-md text-[12px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    range === opt.value
                      ? 'bg-[#141329] text-white'
                      : 'text-[#64617A] hover:text-[#141329]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void loadDashboard(range)}
              disabled={loading}
              className={ADMIN_BTN_SECONDARY}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </>
        }
      />

      {error && (
        <div
          role="alert"
          className="px-4 py-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[13px] text-[#B91C1C] flex items-center justify-between gap-3"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadDashboard(range)}
            className="text-[12px] font-semibold underline cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Primary Metrics Strip */}
      <AdminMetricStrip
        loading={loading}
        items={[
          {
            label: 'Tracked accounts',
            value: metricValue(data?.kpis.totalTrackedUsers),
            hint: data?.kpis.totalTrackedUsers?.unavailableReason || 'Synced directory & holders',
            to: '/admin/users',
          },
          {
            label: 'Active learners',
            value: metricValue(data?.kpis.activeLearnersInWindow),
            hint: data?.kpis.activeLearnersInWindow?.unavailableReason || `Window: ${range.toUpperCase()}`,
          },
          {
            label: 'Certificates issued',
            value: metricValue(data?.kpis.certificatesIssuedInWindow),
            hint: `${metricValue(data?.kpis.totalCertificatesIssued)} all-time total`,
            to: '/admin/certificates',
            tone: 'success',
          },
          {
            label: 'Exams attempted',
            value: metricValue(data?.kpis.examsAttemptedInWindow),
            hint: data?.kpis.examPassRatePercent?.available
              ? `${data.kpis.examPassRatePercent.value}% pass rate`
              : 'No completed attempts yet',
            to: '/admin/examinations',
            tone: 'accent',
          },
        ]}
      />

      {/* Quiet Secondary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-3 px-1 text-[13px]">
        {[
          { label: 'Total certificates', val: metricValue(data?.kpis.totalCertificatesIssued) },
          { label: 'Exam pass rate', val: metricValue(data?.kpis.examPassRatePercent, '%') },
          { label: 'Lessons completed', val: metricValue(data?.kpis.lessonsCompletedInWindow) },
          { label: 'Ask Bitty queries', val: metricValue(data?.kpis.aiQueriesInWindow) },
        ].map((item) => (
          <div key={item.label} className="flex items-center justify-between border-b border-[#E6E4EE] pb-2">
            <span className="text-[#64617A]">{item.label}</span>
            <span className="font-semibold text-[#141329] tabular-nums">
              {loading ? '—' : item.val}
            </span>
          </div>
        ))}
      </div>

      {/* Main Content Split: Chart + Action Queue / System Status */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <section className={`${ADMIN_SURFACE} xl:col-span-2 p-5 sm:p-6`}>
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
            <div>
              <h2 className="text-[15px] font-semibold text-[#141329]">Platform activity</h2>
              <p className="text-[12px] text-[#64617A] mt-0.5">
                Daily active learners, formal exams, and certificates issued · Asia/Kolkata
              </p>
            </div>
            <Link
              to="/admin/analytics"
              className="text-[12px] font-medium text-[#4C2DD8] hover:underline inline-flex items-center gap-1"
            >
              Analytics
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="h-[268px] rounded-lg bg-[#F5F4F8] animate-pulse" />
          ) : !hasSeriesActivity ? (
            <div className="h-[268px] rounded-lg bg-[#FAF9FC] border border-dashed border-[#DCD9E8] flex flex-col items-center justify-center p-6 text-center">
              <Activity className="w-6 h-6 text-[#7D7A94] mb-2" />
              <p className="text-[13px] font-medium text-[#141329]">No recorded activity in this window</p>
              <p className="text-[12px] text-[#64617A] max-w-sm mt-1">
                Verified sign-ins, exam submissions, and issued certificates will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="h-[268px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data?.timeSeries || []}>
                  <defs>
                    <linearGradient id="lbAdminViolet" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#5B38F5" stopOpacity={0.18} />
                      <stop offset="95%" stopColor="#5B38F5" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="lbAdminGreen" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#059669" stopOpacity={0.16} />
                      <stop offset="95%" stopColor="#059669" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ECEAF3" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#64617A', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#64617A', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={32}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E6E4EE',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: '#141329',
                      boxShadow: '0 4px 12px rgba(20,19,41,0.08)',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="activeUsers"
                    name="Active learners"
                    stroke="#5B38F5"
                    strokeWidth={2}
                    fill="url(#lbAdminViolet)"
                  />
                  <Area
                    type="monotone"
                    dataKey="examsAttempted"
                    name="Exams"
                    stroke="#D97706"
                    strokeWidth={1.75}
                    fillOpacity={0}
                  />
                  <Area
                    type="monotone"
                    dataKey="certificatesIssued"
                    name="Certificates"
                    stroke="#059669"
                    strokeWidth={1.75}
                    fill="url(#lbAdminGreen)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <div className="space-y-5">
          {/* Interactive Queue */}
          <section className={`${ADMIN_SURFACE} overflow-hidden`}>
            <div className="px-5 py-3.5 border-b border-[#EAE8F2]">
              <h2 className="text-[14px] font-semibold text-[#141329]">Needs attention</h2>
            </div>
            <div className="divide-y divide-[#EAE8F2]">
              {queueItems.map((q) => (
                <Link
                  key={q.to}
                  to={q.to}
                  className="px-5 py-3 flex items-center justify-between gap-3 text-[13px] hover:bg-[#FAF9FC] transition-colors"
                >
                  <span className="text-[#2B2942]">{q.label}</span>
                  <span className="inline-flex items-center gap-2 shrink-0">
                    <span
                      className={`font-semibold tabular-nums ${
                        q.count > 0 ? 'text-[#4C2DD8]' : 'text-[#7D7A94]'
                      }`}
                    >
                      {q.count}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#8A87A0]" />
                  </span>
                </Link>
              ))}
            </div>
          </section>

          {/* Compact System Readiness */}
          <section className={`${ADMIN_SURFACE} overflow-hidden`}>
            <div className="px-5 py-3.5 border-b border-[#EAE8F2] flex items-center justify-between">
              <h2 className="text-[14px] font-semibold text-[#141329]">System readiness</h2>
              <Link to="/admin/system" className="text-[12px] font-medium text-[#4C2DD8] hover:underline">
                Details
              </Link>
            </div>
            <div className="divide-y divide-[#EAE8F2]">
              {(data?.platformStatus.services || []).map((svc) => (
                <div
                  key={svc.id}
                  className="px-5 py-2.5 flex items-center justify-between gap-2 text-[12px]"
                >
                  <span className="text-[#45425C] truncate">{svc.name}</span>
                  <StatusBadge label={svc.status} />
                </div>
              ))}
              {!loading && (!data || data.platformStatus.services.length === 0) && (
                <p className="px-5 py-4 text-[12px] text-[#7D7A94]">System readiness unavailable.</p>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Bottom Split: Exam Breakdown + Recent Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <section className={`${ADMIN_SURFACE} p-5 sm:p-6`}>
          <h2 className="text-[15px] font-semibold text-[#141329]">Exam outcomes</h2>
          <p className="text-[12px] text-[#64617A] mt-0.5 mb-5">
            Distribution for {range.toUpperCase()} ({totalExamEvents} total)
          </p>
          {totalExamEvents === 0 ? (
            <div className="py-8 text-center rounded-lg bg-[#FAF9FC] border border-dashed border-[#DCD9E8]">
              <p className="text-[12px] text-[#64617A]">No formal exam outcomes recorded yet.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {examRows.map((row) => {
                const pct = totalExamEvents > 0 ? Math.round((row.count / totalExamEvents) * 100) : 0;
                return (
                  <div key={row.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="text-[#45425C] font-medium">{row.label}</span>
                      <span className="tabular-nums text-[#141329] font-semibold">
                        {row.count} <span className="text-[#7D7A94] font-normal">({pct}%)</span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#F1EFF6] overflow-hidden">
                      <div className={`h-full rounded-full ${row.bar}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className={`${ADMIN_SURFACE} xl:col-span-2 overflow-hidden`}>
          <div className="px-5 sm:px-6 py-4 border-b border-[#EAE8F2] flex items-center justify-between">
            <div>
              <h2 className="text-[15px] font-semibold text-[#141329]">Recent activity</h2>
              <p className="text-[12px] text-[#64617A] mt-0.5">Latest server-verified events</p>
            </div>
            <Link to="/admin/activity" className="text-[12px] font-medium text-[#4C2DD8] hover:underline">
              View all
            </Link>
          </div>
          {loading ? (
            <div className="p-5 space-y-2.5">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-11 rounded-lg bg-[#F5F4F8] animate-pulse" />
              ))}
            </div>
          ) : (data?.recentActivity || []).length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-[13px] font-medium text-[#141329]">No platform activity yet</p>
              <p className="text-[12px] text-[#64617A] mt-1">
                Certificates, support tickets, and recovery requests appear here as they happen.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#EAE8F2]">
              {data!.recentActivity.map((ev) => (
                <div
                  key={ev.eventId}
                  className="px-5 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 hover:bg-[#FAF9FC] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium text-[#141329] truncate">{ev.title}</div>
                    <div className="text-[12px] text-[#64617A] truncate mt-0.5">
                      <span className="capitalize">{ev.category}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{ev.description}</span>
                    </div>
                  </div>
                  <span className="text-[11px] text-[#7D7A94] tabular-nums shrink-0">
                    {new Date(ev.timestamp).toLocaleString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {data && (
        <p className="text-[12px] text-[#7D7A94] px-1">
          Directory source: {data.dataSources.userDirectory.source} ({data.dataSources.userDirectory.totalRecords} records)
          {data.dataSources.userDirectory.note ? ` · ${data.dataSources.userDirectory.note}` : ''}
        </p>
      )}
    </div>
  );
}
