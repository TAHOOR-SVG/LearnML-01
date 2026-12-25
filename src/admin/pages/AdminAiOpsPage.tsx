import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ShieldAlert, Sparkles } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Link } from 'react-router-dom';
import { fetchAdminAiOps, type AdminAiOpsOverview } from '../services/adminApi';
import { StatusBadge } from '../components/AdminActionPrimitives';
import { useLiveRefresh } from '../../services/liveRefresh';

export function AdminAiOpsPage() {
  const [data, setData] = useState<AdminAiOpsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminAiOps('30d');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load AI operations overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useLiveRefresh('platform system', load, 120);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#141329] flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#6842FA]" />
            Bitty AI Operations
          </h1>
          <p className="text-xs text-[#5C5A76] mt-0.5">
            Configuration readiness, aggregated usage, and feature controls. Zero prompts or API keys exposed.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/admin/platform"
            className="h-9 px-3 rounded-xl border border-[#CBC4E3] bg-white text-xs font-semibold text-[#522EE0] hover:bg-[#F5F2FB] inline-flex items-center"
          >
            Manage Toggles
          </Link>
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

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">{error}</div>
      )}

      {loading && !data ? (
        <div className="bg-white border border-[#E4E0F0] rounded-2xl p-10 text-center text-sm text-[#5C5A76]">
          Loading AI operations…
        </div>
      ) : data ? (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white border border-[#E4E0F0] rounded-2xl p-4">
              <p className="text-[11px] font-semibold uppercase text-[#5C5A76]">Config Readiness</p>
              <div className="mt-2">
                <StatusBadge label={data.configuration.configurationReady ? 'Ready' : 'Not Configured'} />
              </div>
              <p className="mt-1.5 text-[11px] text-[#5C5A76]">Live ping not run on read</p>
            </div>
            <div className="bg-white border border-[#E4E0F0] rounded-2xl p-4">
              <p className="text-[11px] font-semibold uppercase text-[#5C5A76]">Requests Today</p>
              <p className="mt-1.5 text-2xl font-bold text-[#141329] tabular-nums">{data.todayRequests}</p>
              <p className="mt-1 text-[11px] text-[#5C5A76]">{data.totals.totalRequests} in 30d window</p>
            </div>
            <div className="bg-white border border-[#E4E0F0] rounded-2xl p-4">
              <p className="text-[11px] font-semibold uppercase text-[#5C5A76]">Avg Latency</p>
              <p className="mt-1.5 text-2xl font-bold text-[#141329] tabular-nums">
                {data.totals.avgLatencyMs !== null ? `${data.totals.avgLatencyMs} ms` : '—'}
              </p>
              <p className="mt-1 text-[11px] text-[#5C5A76]">{data.totals.rateLimitedCount} rate-limited</p>
            </div>
            <div className="bg-white border border-[#E4E0F0] rounded-2xl p-4">
              <p className="text-[11px] font-semibold uppercase text-[#5C5A76]">Configured Model</p>
              <p className="mt-1.5 text-xs font-mono font-bold text-[#141329] break-all">{data.configuration.model}</p>
              <p className="mt-1 text-[11px] text-[#5C5A76]">Billing: unavailable</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 bg-white border border-[#E4E0F0] rounded-2xl p-5">
              <h2 className="text-sm font-bold text-[#141329] mb-3">30-Day Request Volume</h2>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.series}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4E0F0" />
                    <XAxis dataKey="dateIst" tick={{ fontSize: 10, fill: '#5C5A76' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#5C5A76' }} />
                    <Tooltip />
                    <Bar dataKey="success" name="Success" stackId="a" fill="#6842FA" />
                    <Bar dataKey="failures" name="Failures" stackId="a" fill="#DC2626" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white border border-[#E4E0F0] rounded-2xl p-5 space-y-3">
              <h2 className="text-sm font-bold text-[#141329]">Server Limits & Controls</h2>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between border-b border-[#E4E0F0] pb-1.5">
                  <span className="text-[#5C5A76]">Chat daily limit</span>
                  <span className="font-mono font-semibold text-[#141329]">{data.configuration.dailyLimits.chat}</span>
                </div>
                <div className="flex justify-between border-b border-[#E4E0F0] pb-1.5">
                  <span className="text-[#5C5A76]">Practice daily limit</span>
                  <span className="font-mono font-semibold text-[#141329]">{data.configuration.dailyLimits.practice}</span>
                </div>
                <div className="flex justify-between border-b border-[#E4E0F0] pb-1.5">
                  <span className="text-[#5C5A76]">Interview daily limit</span>
                  <span className="font-mono font-semibold text-[#141329]">{data.configuration.dailyLimits.interview}</span>
                </div>
                <div className="flex justify-between border-b border-[#E4E0F0] pb-1.5">
                  <span className="text-[#5C5A76]">Max input chars</span>
                  <span className="font-mono font-semibold text-[#141329]">{data.configuration.maxInputLength}</span>
                </div>
                <div className="flex justify-between border-b border-[#E4E0F0] pb-1.5">
                  <span className="text-[#5C5A76]">Max output tokens</span>
                  <span className="font-mono font-semibold text-[#141329]">{data.configuration.maxOutputTokens}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5C5A76]">AI Tutor toggle</span>
                  <StatusBadge label={data.controls.allowAiTutor ? 'Enabled' : 'Paused'} />
                </div>
              </div>
            </div>
          </div>

          <div className="bg-[#F5F2FB] border border-[#E4E0F0] rounded-xl px-4 py-3 text-xs text-[#363450] flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 text-[#6842FA] shrink-0 mt-0.5" />
            <span>{data.privacyNote}</span>
          </div>
        </>
      ) : null}
    </div>
  );
}
