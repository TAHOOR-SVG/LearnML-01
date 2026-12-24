import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cpu,
  HelpCircle,
  Lock,
  RefreshCw,
  Server,
  Wrench,
  XCircle,
} from 'lucide-react';
import { AdminApiError, fetchAdminSystemHealth } from '../services/adminApi';
import type {
  AdminSystemHealthResponse,
  SystemServiceStatus,
} from '../../server/admin/adminTypes';

const STATUS_META: Record<
  SystemServiceStatus,
  { label: string; badge: string; icon: React.ComponentType<{ className?: string }> }
> = {
  HEALTHY: {
    label: 'Healthy',
    badge: 'bg-[#F3FCDD] text-[#087F5B] border-[#C9E9A8]',
    icon: CheckCircle2,
  },
  DEGRADED: {
    label: 'Degraded',
    badge: 'bg-[#FFF7DA] text-[#B45309] border-[#F3D999]',
    icon: AlertTriangle,
  },
  UNAVAILABLE: {
    label: 'Unavailable',
    badge: 'bg-[#FDECF3] text-[#B91C1C] border-[#F5C6D6]',
    icon: XCircle,
  },
  CONFIGURATION_REQUIRED: {
    label: 'Configuration Required',
    badge: 'bg-[#FFF1E6] text-[#B45309] border-[#F4CFAF]',
    icon: Wrench,
  },
  PERMISSION_DENIED: {
    label: 'Permission Denied',
    badge: 'bg-[#FDECF3] text-[#9F1239] border-[#F5C6D6]',
    icon: Lock,
  },
  NOT_TESTED: {
    label: 'Not Tested (Idle)',
    badge: 'bg-[#F5F2FB] text-[#522EE0] border-[#CBC4E3]',
    icon: Clock,
  },
  UNKNOWN: {
    label: 'Unknown',
    badge: 'bg-[#F5F2FB] text-[#5C5A76] border-[#E4E0F0]',
    icon: HelpCircle,
  },
};

function formatUptime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export function AdminSystemHealthPage() {
  const [health, setHealth] = useState<AdminSystemHealthResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<{ message: string; code?: string; status?: number } | null>(null);

  const loadHealth = useCallback(async (background = false) => {
    if (background && health) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const res = await fetchAdminSystemHealth();
      setHealth(res);
    } catch (err) {
      if (err instanceof AdminApiError) {
        setError({ message: err.message, code: err.code, status: err.status });
      } else {
        setError({ message: err instanceof Error ? err.message : 'Unable to check system readiness.' });
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [health]);

  useEffect(() => {
    void loadHealth(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const overallMeta = health ? STATUS_META[health.overallStatus] || STATUS_META.UNKNOWN : null;
  const OverallIcon = overallMeta?.icon || Server;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#141329]">
            System Health &amp; Readiness
          </h1>
          <p className="text-sm text-[#5C5A76] mt-1">
            Readiness diagnostics distinguishing configuration, live IAM/database connectivity, and operational verification. Secrets are never exposed.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadHealth(Boolean(health))}
          disabled={loading || refreshing}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-[#F5F2FB] border border-[#E4E0F0] text-xs font-semibold text-[#363450] cursor-pointer disabled:opacity-60 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading || refreshing ? 'animate-spin' : ''}`} />
          {refreshing ? 'Refreshing…' : 'Re-run checks'}
        </button>
      </div>

      {error && (
        <div role="alert" className="p-4 rounded-2xl bg-[#FDECF3] border border-[#F5C6D6] text-sm text-[#9F1239] space-y-1">
          <div className="font-semibold">
            {error.status === 403
              ? 'Permission Denied (403)'
              : error.code === 'storage_unavailable' || error.status === 503
                ? 'Durable Storage Unavailable (503)'
                : 'Health Check Failed'}
          </div>
          <p className="text-xs">{error.message}</p>
        </div>
      )}

      {/* Overall Readiness Banner */}
      {health && overallMeta && (
        <div className="bg-white border border-[#E4E0F0] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${overallMeta.badge}`}>
              <OverallIcon className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-base font-bold text-[#141329]">Overall Status:</span>
                <span className={`text-[11px] font-mono font-semibold uppercase px-2 py-0.5 rounded border ${overallMeta.badge}`}>
                  {overallMeta.label}
                </span>
              </div>
              <p className="text-xs text-[#5C5A76] font-mono mt-1">
                Checked {new Date(health.timestamp).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} ({health.timezone})
              </p>
            </div>
          </div>
          <div className="text-xs font-mono text-[#5C5A76] space-y-0.5 sm:text-right">
            <div>Project: {health.firebaseProjectId || '—'}</div>
            <div>Admin Store: {health.storagePersistenceMode}</div>
            <div>Cert Store: {health.certStoragePersistenceMode}</div>
          </div>
        </div>
      )}

      {/* Service Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {loading && !health
          ? [1, 2, 3, 4].map((i) => (
              <div key={i} className="h-40 rounded-2xl bg-white border border-[#E4E0F0] animate-pulse" />
            ))
          : (health?.services || []).map((svc) => {
              const meta = STATUS_META[svc.status] || STATUS_META.UNKNOWN;
              const Icon = meta.icon;
              const connected = svc.connected ?? svc.connectivityVerified;
              const verifiedOperational = svc.verifiedOperational ?? svc.connectivityVerified;
              return (
                <div key={svc.id} className="bg-white border border-[#E4E0F0] rounded-2xl p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-sm font-bold text-[#141329] leading-snug">{svc.name}</h2>
                    <span className={`inline-flex items-center gap-1 text-[10px] font-mono font-semibold uppercase px-2 py-0.5 rounded border shrink-0 ${meta.badge}`}>
                      <Icon className="w-3 h-3" />
                      {meta.label}
                    </span>
                  </div>
                  <p className="text-xs text-[#363450] leading-relaxed">{svc.summary}</p>
                  <div className="flex flex-wrap gap-1.5 text-[11px] font-mono">
                    <span
                      className={`px-2 py-0.5 rounded border ${
                        svc.configured
                          ? 'bg-[#F3FCDD] text-[#087F5B] border-[#C9E9A8]'
                          : 'bg-[#FFF1E6] text-[#B45309] border-[#F4CFAF]'
                      }`}
                    >
                      Configured: {svc.configured ? 'Yes' : 'No'}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded border ${
                        connected
                          ? 'bg-[#F3FCDD] text-[#087F5B] border-[#C9E9A8]'
                          : 'bg-[#F5F2FB] text-[#5C5A76] border-[#E4E0F0]'
                      }`}
                    >
                      Connected: {connected ? 'Yes' : 'No'}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded border ${
                        verifiedOperational
                          ? 'bg-[#F3FCDD] text-[#087F5B] border-[#C9E9A8]'
                          : 'bg-[#F5F2FB] text-[#5C5A76] border-[#E4E0F0]'
                      }`}
                    >
                      Verified Operational: {verifiedOperational ? 'Yes' : 'No'}
                    </span>
                    {svc.errorCode && (
                      <span className="px-2 py-0.5 rounded border bg-[#FDECF3] text-[#9F1239] border-[#F5C6D6]">
                        Code: {svc.errorCode}
                      </span>
                    )}
                  </div>
                  {svc.details && (
                    <p className="text-[11px] font-mono text-[#5C5A76] break-all">{svc.details}</p>
                  )}
                  {svc.recoveryHint && (
                    <div className="p-2.5 rounded-xl bg-[#FCFAF6] border border-[#E4E0F0] text-[11px] text-[#363450]">
                      <span className="font-semibold text-[#141329]">Recovery Hint: </span>
                      {svc.recoveryHint}
                    </div>
                  )}
                </div>
              );
            })}
      </div>

      {/* Runtime Telemetry */}
      {health && (
        <section className="bg-white border border-[#E4E0F0] rounded-2xl p-5">
          <h2 className="text-sm font-bold text-[#141329] inline-flex items-center gap-2 mb-4">
            <Cpu className="w-4 h-4 text-[#522EE0]" />
            Server Runtime Telemetry
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div className="p-3 rounded-xl bg-[#FCFAF6] border border-[#E4E0F0]">
              <span className="text-[#5C5A76]">Node Version</span>
              <div className="font-mono font-bold text-[#141329] mt-1">{health.runtime.nodeVersion}</div>
            </div>
            <div className="p-3 rounded-xl bg-[#FCFAF6] border border-[#E4E0F0]">
              <span className="text-[#5C5A76]">Uptime</span>
              <div className="font-mono font-bold text-[#141329] mt-1">{formatUptime(health.runtime.uptimeSeconds)}</div>
            </div>
            <div className="p-3 rounded-xl bg-[#FCFAF6] border border-[#E4E0F0]">
              <span className="text-[#5C5A76]">Memory RSS</span>
              <div className="font-mono font-bold text-[#141329] mt-1">{health.runtime.memory.rssMb} MB</div>
            </div>
            <div className="p-3 rounded-xl bg-[#FCFAF6] border border-[#E4E0F0]">
              <span className="text-[#5C5A76]">Heap Used / Total</span>
              <div className="font-mono font-bold text-[#141329] mt-1">
                {health.runtime.memory.heapUsedMb} / {health.runtime.memory.heapTotalMb} MB
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
