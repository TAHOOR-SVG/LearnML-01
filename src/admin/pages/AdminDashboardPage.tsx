import { useLiveRefresh } from '../../services/liveRefresh';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Database,
  RefreshCw,
  Server,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAdminAuth } from '../context/AdminAuthContext';
import { fetchAdminDashboard } from '../services/adminApi';
import type {
  AdminDashboardResponse,
  MetricValue,
  MetricsTimeRange,
  SystemServiceStatus,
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

function StatusPill({ status }: { status: SystemServiceStatus }) {
  const styles: Record<SystemServiceStatus, string> = {
    HEALTHY: 'bg-[#F3FCDD] text-[#087F5B] border-[#C9E9A8]',
    DEGRADED: 'bg-[#FFF7DA] text-[#B45309] border-[#F3D999]',
    UNAVAILABLE: 'bg-[#FDECF3] text-[#B91C1C] border-[#F5C6D6]',
    CONFIGURATION_REQUIRED: 'bg-[#FFF1E6] text-[#B45309] border-[#F4CFAF]',
    PERMISSION_DENIED: 'bg-[#FDECF3] text-[#9F1239] border-[#F5C6D6]',
    NOT_TESTED: 'bg-[#F5F2FB] text-[#522EE0] border-[#CBC4E3]',
    UNKNOWN: 'bg-[#F5F2FB] text-[#5C5A76] border-[#E4E0F0]',
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md border font-mono text-[10px] font-semibold uppercase ${styles[status]}`}>
      {status.replace(/_/g, ' ')}
    </span>
  );
}

function KpiCard({
  label,
  metric,
  suffix = '',
  icon: Icon,
  accentClass,
  loading,
}: {
  label: string;
  metric: MetricValue<number> | undefined;
  suffix?: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
  loading: boolean;
}) {
  const available = Boolean(metric?.available && metric.value !== null);
  return (
    <div className="bg-white border border-[#E4E0F0] rounded-2xl p-5 flex flex-col justify-between gap-3">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-[#5C5A76]">{label}</span>
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${accentClass}`}>
          <Icon className="w-4 h-4" />
        </div>
      </div>
      {loading ? (
        <div className="h-8 w-20 rounded-lg bg-[#F5F2FB] animate-pulse" />
      ) : available ? (
        <div>
          <div className="text-2xl font-bold tracking-tight text-[#141329] tabular-nums">
            {metric!.value}
            {suffix}
          </div>
          {metric?.trackingNote && (
            <p className="text-[11px] text-[#5C5A76] mt-1 leading-snug">{metric.trackingNote}</p>
          )}
        </div>
      ) : (
        <div>
          <div className="text-sm font-mono font-semibold text-[#5C5A76]">Unavailable</div>
          {metric?.unavailableReason && (
            <p className="text-[11px] text-[#5C5A76] mt-1 leading-snug">{metric.unavailableReason}</p>
          )}
        </div>
      )}
    </div>
  );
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

  const loadDashboard = useCallback(async (selectedRange: MetricsTimeRange, background=false) => {
    if (!background) setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminDashboard(selectedRange);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard telemetry.');
    } finally {
      setLoading(false);
    }
  }, []);

  useLiveRefresh('users account certificate support examination', () => loadDashboard(range,true), 0);

  useEffect(() => {
    void loadDashboard(range);
  }, [range, loadDashboard]);

  const firstName = (adminUser?.displayName || 'Admin').split(/\s+/)[0];
  const totalExamEvents = data
    ? data.examDistribution.passed +
      data.examDistribution.failed +
      data.examDistribution.expired +
      data.examDistribution.inProgress
    : 0;
  const hasSeriesActivity = Boolean(
    data?.timeSeries.some(
      (pt) => pt.activeUsers > 0 || pt.examsAttempted > 0 || pt.certificatesIssued > 0,
    ),
  );

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#141329]">
            {getGreeting()}, {firstName}
          </h1>
          <p className="text-sm text-[#5C5A76] mt-1">
            Live Learnbit platform overview in IST (Asia/Kolkata). Metrics reflect verified server records only.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-white border border-[#E4E0F0] rounded-xl p-1">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setRange(opt.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  range === opt.value
                    ? 'bg-[#6842FA] text-white'
                    : 'text-[#5C5A76] hover:text-[#141329] hover:bg-[#F5F2FB]'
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
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#F5F2FB] border border-[#E4E0F0] text-xs font-semibold text-[#363450] transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="p-4 rounded-2xl bg-[#FDECF3] border border-[#F5C6D6] text-sm text-[#9F1239] flex items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadDashboard(range)}
            className="px-3 py-1.5 rounded-lg bg-white border border-[#F5C6D6] text-xs font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Primary KPI Grid */}
      <section aria-label="Key metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Tracked Accounts"
          metric={data?.kpis.totalTrackedUsers}
          icon={Users}
          accentClass="bg-[#F1EDFF] text-[#522EE0]"
          loading={loading}
        />
        <KpiCard
          label="Active Learners (Window)"
          metric={data?.kpis.activeLearnersInWindow}
          icon={Activity}
          accentClass="bg-[#ECF3FF] text-[#1D4ED8]"
          loading={loading}
        />
        <KpiCard
          label="Certificates Issued (Window)"
          metric={data?.kpis.certificatesIssuedInWindow}
          icon={Award}
          accentClass="bg-[#F3FCDD] text-[#087F5B]"
          loading={loading}
        />
        <KpiCard
          label="Exams Attempted (Window)"
          metric={data?.kpis.examsAttemptedInWindow}
          icon={ClipboardCheck}
          accentClass="bg-[#FFF7DA] text-[#B45309]"
          loading={loading}
        />
      </section>

      {/* Secondary KPIs showing honest availability */}
      <section aria-label="Secondary telemetry" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Total Certificates Issued"
          metric={data?.kpis.totalCertificatesIssued}
          icon={CheckCircle2}
          accentClass="bg-[#F3FCDD] text-[#087F5B]"
          loading={loading}
        />
        <KpiCard
          label="Exam Pass Rate"
          metric={data?.kpis.examPassRatePercent}
          suffix="%"
          icon={ClipboardCheck}
          accentClass="bg-[#F1EDFF] text-[#522EE0]"
          loading={loading}
        />
        <KpiCard
          label="Lessons Completed"
          metric={data?.kpis.lessonsCompletedInWindow}
          icon={Database}
          accentClass="bg-[#F5F2FB] text-[#5C5A76]"
          loading={loading}
        />
        <KpiCard
          label="Ask Bitty AI Queries"
          metric={data?.kpis.aiQueriesInWindow}
          icon={Sparkles}
          accentClass="bg-[#FFF1E6] text-[#B45309]"
          loading={loading}
        />
      </section>

      {/* Charts + Right Rail */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Time-series Chart */}
        <section className="xl:col-span-2 bg-white border border-[#E4E0F0] rounded-2xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-bold text-[#141329]">Platform Activity Trend</h2>
              <p className="text-xs text-[#5C5A76] mt-0.5">
                Daily active accounts, exams attempted, and certificates issued
              </p>
            </div>
            <span className="text-[11px] font-mono text-[#5C5A76] bg-[#F5F2FB] border border-[#E4E0F0] px-2.5 py-1 rounded-md">
              IST · {range.toUpperCase()}
            </span>
          </div>

          {loading ? (
            <div className="h-[260px] rounded-xl bg-[#F5F2FB] animate-pulse" />
          ) : !hasSeriesActivity ? (
            <div className="h-[260px] rounded-xl border border-dashed border-[#CBC4E3] bg-[#FCFAF6] flex flex-col items-center justify-center p-6 text-center">
              <Activity className="w-7 h-7 text-[#5C5A76] mb-2" />
              <p className="text-sm font-semibold text-[#141329]">No recorded activity in this window</p>
              <p className="text-xs text-[#5C5A76] max-w-sm mt-1">
                Charts display verified server records only. As learners sign in, complete exams, and earn certificates, activity appears here automatically.
              </p>
            </div>
          ) : (
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data?.timeSeries || []}>
                  <defs>
                    <linearGradient id="lbViolet" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6842FA" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#6842FA" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="lbGreen" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#89C217" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#89C217" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E4E0F0" />
                  <XAxis dataKey="label" tick={{ fill: '#5C5A76', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fill: '#5C5A76', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E4E0F0',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#141329',
                    }}
                  />
                  <Area type="monotone" dataKey="activeUsers" name="Active Users" stroke="#6842FA" strokeWidth={2} fill="url(#lbViolet)" />
                  <Area type="monotone" dataKey="examsAttempted" name="Exams" stroke="#B45309" strokeWidth={2} fillOpacity={0} />
                  <Area type="monotone" dataKey="certificatesIssued" name="Certificates" stroke="#087F5B" strokeWidth={2} fill="url(#lbGreen)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Right Summary Panel: Pending Actions + System Status */}
        <div className="space-y-5">
          {/* Read-only Pending Actions Summary */}
          <section className="bg-white border border-[#E4E0F0] rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-[#141329]">Pending Queue Summary</h2>
              <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-[#F5F2FB] text-[#5C5A76] border border-[#E4E0F0]">
                Read-only
              </span>
            </div>
            <div className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between py-2 border-b border-[#E4E0F0]">
                <span className="text-[#363450]">Certificate corrections</span>
                <span className="font-mono font-semibold text-[#141329] tabular-nums">
                  {data?.pendingActions.pendingCorrectionRequests ?? 0}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-[#E4E0F0]">
                <span className="text-[#363450]">Open support tickets</span>
                <span className="font-mono font-semibold text-[#141329] tabular-nums">
                  {data?.pendingActions.openSupportTickets ?? 0}
                </span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-[#363450]">Account recovery requests</span>
                <span className="font-mono font-semibold text-[#141329] tabular-nums">
                  {data?.pendingActions.pendingRecoveryRequests ?? 0}
                </span>
              </div>
            </div>
          </section>

          {/* Platform Status Summary */}
          <section className="bg-white border border-[#E4E0F0] rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-[#141329] inline-flex items-center gap-2">
                <Server className="w-4 h-4 text-[#522EE0]" />
                System Readiness
              </h2>
              <Link
                to="/admin/system"
                className="text-xs font-semibold text-[#522EE0] hover:underline"
              >
                View details
              </Link>
            </div>
            <div className="space-y-3">
              {(data?.platformStatus.services || []).map((svc) => (
                <div key={svc.id} className="flex items-start justify-between gap-2 text-xs">
                  <span className="text-[#363450] font-medium leading-snug">{svc.name}</span>
                  <StatusPill status={svc.status} />
                </div>
              ))}
              {!loading && (!data || data.platformStatus.services.length === 0) && (
                <p className="text-xs text-[#5C5A76]">System status unavailable.</p>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Bottom Row: Exam Distribution + Recent Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <section className="bg-white border border-[#E4E0F0] rounded-2xl p-5 sm:p-6">
          <h2 className="text-base font-bold text-[#141329] mb-1">Exam Outcome Breakdown</h2>
          <p className="text-xs text-[#5C5A76] mb-5">Selected time window ({range.toUpperCase()})</p>
          {totalExamEvents === 0 ? (
            <div className="py-8 text-center rounded-xl border border-dashed border-[#CBC4E3] bg-[#FCFAF6]">
              <p className="text-xs font-medium text-[#5C5A76]">No formal exam outcomes recorded in this window.</p>
            </div>
          ) : (
            <div className="space-y-3 text-sm">
              <div className="flex justify-between items-center p-3 rounded-xl bg-[#F3FCDD] border border-[#C9E9A8]">
                <span className="font-medium text-[#087F5B]">Passed</span>
                <span className="font-mono font-bold text-[#141329] tabular-nums">{data!.examDistribution.passed}</span>
              </div>
              <div className="flex justify-between items-center p-3 rounded-xl bg-[#FDECF3] border border-[#F5C6D6]">
                <span className="font-medium text-[#B91C1C]">Did not pass</span>
                <span className="font-mono font-bold text-[#141329] tabular-nums">{data!.examDistribution.failed}</span>
              </div>
              <div className="flex justify-between items-center p-3 rounded-xl bg-[#FFF7DA] border border-[#F3D999]">
                <span className="font-medium text-[#B45309]">Expired / auto-submitted</span>
                <span className="font-mono font-bold text-[#141329] tabular-nums">{data!.examDistribution.expired}</span>
              </div>
              <div className="flex justify-between items-center p-3 rounded-xl bg-[#F1EDFF] border border-[#CBC4E3]">
                <span className="font-medium text-[#522EE0]">In progress</span>
                <span className="font-mono font-bold text-[#141329] tabular-nums">{data!.examDistribution.inProgress}</span>
              </div>
            </div>
          )}
        </section>

        <section className="xl:col-span-2 bg-white border border-[#E4E0F0] rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-[#141329]">Recent Platform Activity</h2>
              <p className="text-xs text-[#5C5A76] mt-0.5">Verifiable server-side platform events</p>
            </div>
            <Link to="/admin/activity" className="text-xs font-semibold text-[#522EE0] hover:underline">
              View all
            </Link>
          </div>
          {loading ? (
            <div className="space-y-2.5">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 rounded-xl bg-[#F5F2FB] animate-pulse" />
              ))}
            </div>
          ) : (data?.recentActivity || []).length === 0 ? (
            <div className="py-10 text-center rounded-xl border border-dashed border-[#CBC4E3] bg-[#FCFAF6]">
              <p className="text-sm font-semibold text-[#141329]">No platform activity recorded yet</p>
              <p className="text-xs text-[#5C5A76] mt-1">
                Certificates, support tickets, and recovery requests will appear here as they occur.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#E4E0F0]">
              {data!.recentActivity.map((ev) => (
                <div key={ev.eventId} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#F5F2FB] text-[#522EE0] border border-[#E4E0F0]">
                        {ev.category}
                      </span>
                      <span className="text-sm font-semibold text-[#141329] truncate">{ev.title}</span>
                    </div>
                    <p className="text-xs text-[#5C5A76] mt-0.5 truncate">{ev.description}</p>
                  </div>
                  <span className="text-[11px] font-mono text-[#5C5A76] shrink-0">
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

      {/* Data Source Honesty Notice */}
      {data && (
        <div className="p-4 rounded-2xl bg-[#F5F2FB] border border-[#E4E0F0] flex items-start gap-3 text-xs text-[#363450]">
          <ShieldAlert className="w-4 h-4 text-[#522EE0] shrink-0 mt-0.5" />
          <div className="space-y-1 leading-relaxed">
            <p className="font-semibold text-[#141329]">Data transparency note</p>
            <p>
              User directory source: <code className="font-mono">{data.dataSources.userDirectory.source}</code> ({data.dataSources.userDirectory.totalRecords} records).
              {data.dataSources.userDirectory.note}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
