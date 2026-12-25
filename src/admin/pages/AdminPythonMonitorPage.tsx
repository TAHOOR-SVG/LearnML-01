import { useCallback, useEffect, useState } from 'react';
import { Code2, RefreshCw, ShieldCheck } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { fetchAdminPythonOverview, type AdminPythonOverview } from '../services/adminApi';
import { StatusBadge } from '../components/AdminActionPrimitives';
import { useLiveRefresh } from '../../services/liveRefresh';

export function AdminPythonMonitorPage() {
  const [data, setData] = useState<AdminPythonOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminPythonOverview('30d');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Python runtime monitoring.');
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
            <Code2 className="w-5 h-5 text-[#6842FA]" />
            Python Runtime Monitor
          </h1>
          <p className="text-xs text-[#5C5A76] mt-0.5">
            Tracks client-side Pyodide reliability. Student coding errors are separated from platform failures.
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
          Loading runtime telemetry…
        </div>
      ) : data ? (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white border border-[#E4E0F0] rounded-2xl p-4">
              <p className="text-[11px] font-semibold uppercase text-[#5C5A76]">Init Success / Fail</p>
              <p className="mt-1.5 text-2xl font-bold text-[#141329] tabular-nums">
                {data.totals.initSuccess} / {data.totals.initFailure}
              </p>
              <p className="mt-1 text-[11px] text-[#5C5A76]">
                Avg init: {data.totals.avgInitMs !== null ? `${data.totals.avgInitMs} ms` : '—'}
              </p>
            </div>
            <div className="bg-white border border-[#E4E0F0] rounded-2xl p-4">
              <p className="text-[11px] font-semibold uppercase text-[#5C5A76]">Executions</p>
              <p className="mt-1.5 text-2xl font-bold text-[#141329] tabular-nums">{data.totals.execAttempts}</p>
              <p className="mt-1 text-[11px] text-[#5C5A76]">{data.totals.execSuccess} succeeded</p>
            </div>
            <div className="bg-white border border-[#E4E0F0] rounded-2xl p-4">
              <p className="text-[11px] font-semibold uppercase text-[#5C5A76]">Student Coding Errors</p>
              <p className="mt-1.5 text-2xl font-bold text-[#141329] tabular-nums">{data.totals.execStudentErrors}</p>
              <p className="mt-1 text-[11px] text-[#5C5A76]">Syntax / Name / Type errors</p>
            </div>
            <div className="bg-white border border-[#E4E0F0] rounded-2xl p-4">
              <p className="text-[11px] font-semibold uppercase text-[#5C5A76]">Platform Issues</p>
              <p className="mt-1.5 text-2xl font-bold text-red-700 tabular-nums">
                {data.totals.execPlatformErrors + data.totals.packageFailures + data.totals.execTimeouts + data.totals.initFailure}
              </p>
              <p className="mt-1 text-[11px] text-[#5C5A76]">{data.totals.packageFailures} package · {data.totals.execTimeouts} timeout</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 bg-white border border-[#E4E0F0] rounded-2xl p-5">
              <h2 className="text-sm font-bold text-[#141329] mb-3">Student Coding Errors vs Platform Issues</h2>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.series}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4E0F0" />
                    <XAxis dataKey="dateIst" tick={{ fontSize: 10, fill: '#5C5A76' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#5C5A76' }} />
                    <Tooltip />
                    <Bar dataKey="studentErrors" name="Student Errors" fill="#6842FA" />
                    <Bar dataKey="platformErrors" name="Platform Issues" fill="#DC2626" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white border border-[#E4E0F0] rounded-2xl p-5 space-y-2">
              <h2 className="text-sm font-bold text-[#141329]">Browser Families</h2>
              {Object.entries(data.totals.byBrowserFamily).length === 0 ? (
                <p className="text-xs text-[#5C5A76]">No runtime events reported yet.</p>
              ) : (
                Object.entries(data.totals.byBrowserFamily).map(([family, count]) => (
                  <div key={family} className="flex justify-between text-xs border-b border-[#E4E0F0] py-1.5">
                    <span className="text-[#363450]">{family}</span>
                    <span className="font-mono font-semibold text-[#141329]">{count}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-white border border-[#E4E0F0] rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#141329]">Recent Safe Diagnostics (No Source Code)</h2>
            {data.recentEvents.length === 0 ? (
              <p className="text-xs text-[#5C5A76]">No recent error events recorded.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E4E0F0] text-[#5C5A76]">
                    <tr>
                      <th className="py-2 pr-3">Time</th>
                      <th className="py-2 pr-3">Classification</th>
                      <th className="py-2 pr-3">Category</th>
                      <th className="py-2 pr-3">Workspace</th>
                      <th className="py-2 pr-3">Browser</th>
                      <th className="py-2">Runtime</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E0F0]">
                    {data.recentEvents.map((ev) => (
                      <tr key={ev.eventId}>
                        <td className="py-2 pr-3 font-mono whitespace-nowrap">{new Date(ev.timestamp).toLocaleString('en-IN')}</td>
                        <td className="py-2 pr-3">
                          <StatusBadge label={ev.classification === 'platform_reliability_issue' ? 'Platform' : 'Student Error'} />
                        </td>
                        <td className="py-2 pr-3 font-mono">{ev.errorCategory || ev.kind}</td>
                        <td className="py-2 pr-3">{ev.workspace}</td>
                        <td className="py-2 pr-3">{ev.browserFamily}</td>
                        <td className="py-2 font-mono">{ev.runtimeVersion}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="bg-[#F5F2FB] border border-[#E4E0F0] rounded-xl px-4 py-3 text-xs text-[#363450] flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-[#6842FA] shrink-0 mt-0.5" />
            <span>{data.privacyNote}</span>
          </div>
        </>
      ) : null}
    </div>
  );
}
