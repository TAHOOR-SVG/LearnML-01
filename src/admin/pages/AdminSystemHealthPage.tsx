import { useCallback, useEffect, useState } from 'react';
import { Cpu, Database, RefreshCw } from 'lucide-react';
import { AdminApiError, adminFetch, fetchAdminSystemHealth } from '../services/adminApi';
import { useAdminAuth } from '../context/AdminAuthContext';
import { useLiveRefresh } from '../../services/liveRefresh';
import { StatusBadge } from '../components/AdminActionPrimitives';
import {
  ADMIN_BTN_ACCENT,
  ADMIN_BTN_SECONDARY,
  ADMIN_SURFACE,
  AdminMetricStrip,
  AdminPageHeader,
} from '../components/AdminPageShell';
import type { AdminSystemHealthResponse } from '../../server/admin/adminTypes';

interface StorageStatusResponse {
  adminMode: string;
  adminStoreName: string;
  certMode: string;
  certStoreName: string;
  dualReadBridgeActive: boolean;
  firestoreConfigured: boolean;
  netlifyBlobsConfigured: boolean;
  legacyStoreName: string;
}

interface MigrationReportResponse {
  dryRun: boolean;
  scanned: number;
  migrated: number;
  skippedExisting: number;
  skippedTombstoned: number;
  failed: number;
  errors: string[];
  completedAt: string;
}

function formatUptime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export function AdminSystemHealthPage() {
  const { adminUser } = useAdminAuth();
  const [health, setHealth] = useState<AdminSystemHealthResponse | null>(null);
  const [storageStatus, setStorageStatus] = useState<StorageStatusResponse | null>(null);
  const [migrationReport, setMigrationReport] = useState<MigrationReportResponse | null>(null);
  const [migrating, setMigrating] = useState(false);
  const [migrationError, setMigrationError] = useState('');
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
      const [res, sRes] = await Promise.all([
        fetchAdminSystemHealth(),
        adminFetch<StorageStatusResponse>('/system/storage-status').catch(() => null),
      ]);
      setHealth(res);
      if (sRes) setStorageStatus(sRes);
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

  const runMigration = async (dryRun: boolean) => {
    setMigrating(true);
    setMigrationError('');
    try {
      const report = await adminFetch<MigrationReportResponse>('/system/migrate-storage', {
        method: 'POST',
        body: JSON.stringify({ dryRun, limit: 1000 }),
      });
      setMigrationReport(report);
      if (!dryRun) void loadHealth(true);
    } catch (err) {
      setMigrationError(err instanceof Error ? err.message : 'Migration failed.');
    } finally {
      setMigrating(false);
    }
  };

  useEffect(() => {
    void loadHealth(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useLiveRefresh('system platform billing', () => loadHealth(true), 120);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="System health"
        description="Live readiness diagnostics across Firebase Auth, named Firestore, Razorpay, and legacy storage migration. Secrets are never exposed."
        actions={
          <button
            type="button"
            onClick={() => void loadHealth(Boolean(health))}
            disabled={loading || refreshing}
            className={ADMIN_BTN_SECONDARY}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading || refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Checking…' : 'Re-run checks'}
          </button>
        }
      />

      {error && (
        <div role="alert" className="px-4 py-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[13px] text-[#B91C1C]">
          <div className="font-semibold">
            {error.status === 403
              ? 'Permission denied (403)'
              : error.code === 'storage_unavailable' || error.status === 503
                ? 'Durable storage unavailable (503)'
                : 'Health check failed'}
          </div>
          <p className="text-[12px] mt-0.5">{error.message}</p>
        </div>
      )}

      {/* Overall Summary Strip */}
      {health && (
        <AdminMetricStrip
          items={[
            { label: 'Overall status', value: health.overallStatus.replace(/_/g, ' ').toLowerCase(), hint: health.timezone, tone: health.overallStatus === 'HEALTHY' ? 'success' : 'warning' },
            { label: 'Admin store', value: health.storagePersistenceMode, hint: health.firebaseProjectId || '—' },
            { label: 'Certificate store', value: health.certStoragePersistenceMode },
            {
              label: 'Last checked',
              value: new Date(health.timestamp).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' }),
              hint: 'IST',
            },
          ]}
        />
      )}

      {/* Durable Storage & Legacy Migration */}
      {storageStatus && (
        <section className={`${ADMIN_SURFACE} overflow-hidden`}>
          <div className="px-5 py-4 border-b border-[#EAE8F2] bg-[#FAF9FC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Database className="w-4 h-4 text-[#5B38F5] mt-0.5 shrink-0" />
              <div>
                <h2 className="text-[14px] font-semibold text-[#141329]">Durable storage &amp; legacy migration</h2>
                <p className="text-[12px] text-[#64617A] mt-0.5">
                  Non-destructive migration bridge from legacy Netlify Blobs ({storageStatus.legacyStoreName}) into named Firestore.
                </p>
              </div>
            </div>
            {adminUser?.role === 'SUPER_ADMIN' && storageStatus.firestoreConfigured && storageStatus.netlifyBlobsConfigured && (
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  disabled={migrating}
                  onClick={() => void runMigration(true)}
                  className={ADMIN_BTN_SECONDARY}
                >
                  {migrating ? 'Scanning…' : 'Preview migration'}
                </button>
                <button
                  type="button"
                  disabled={migrating}
                  onClick={() => void runMigration(false)}
                  className={ADMIN_BTN_ACCENT}
                >
                  {migrating ? 'Migrating…' : 'Migrate missing records'}
                </button>
              </div>
            )}
          </div>
          <div className="p-5 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-[13px]">
              <div>
                <span className="text-[12px] text-[#7D7A94]">Admin backend</span>
                <div className="font-semibold text-[#141329] mt-0.5">{storageStatus.adminMode}</div>
              </div>
              <div>
                <span className="text-[12px] text-[#7D7A94]">Certificate backend</span>
                <div className="font-semibold text-[#141329] mt-0.5">{storageStatus.certMode}</div>
              </div>
              <div>
                <span className="text-[12px] text-[#7D7A94]">Dual-read bridge</span>
                <div className="font-semibold text-[#141329] mt-0.5">
                  {storageStatus.dualReadBridgeActive ? 'Active' : 'Off'}
                </div>
              </div>
              <div>
                <span className="text-[12px] text-[#7D7A94]">Connections</span>
                <div className="font-semibold text-[#141329] mt-0.5">
                  Firestore {storageStatus.firestoreConfigured ? 'On' : 'Off'} · Blobs {storageStatus.netlifyBlobsConfigured ? 'On' : 'Off'}
                </div>
              </div>
            </div>

            {adminUser?.role === 'SUPER_ADMIN' && (!storageStatus.firestoreConfigured || !storageStatus.netlifyBlobsConfigured) && (
              <p className="text-[12px] text-[#64617A] bg-[#FAF9FC] border border-[#EAE8F2] rounded-lg px-3.5 py-2.5">
                {!storageStatus.firestoreConfigured && !storageStatus.netlifyBlobsConfigured
                  ? 'Set FIREBASE_SERVICE_ACCOUNT_JSON in Netlify to enable durable Firestore storage. Legacy Netlify Blobs migration controls appear automatically once both Firestore and Netlify Blobs are reachable.'
                  : !storageStatus.firestoreConfigured
                    ? 'Set FIREBASE_SERVICE_ACCOUNT_JSON in Netlify to connect the named Firestore database and unlock migration controls.'
                    : 'Legacy Netlify Blobs are not connected in this runtime; migration runs from Netlify production or via scripts/migrate-blobs-to-firestore.mjs.'}
              </p>
            )}

            {migrationError && (
              <p role="alert" className="text-[12px] text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3.5 py-2.5">
                {migrationError}
              </p>
            )}

            {migrationReport && (
              <div className="text-[12px] rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857] px-3.5 py-2.5 space-y-1">
                <div className="font-medium">
                  {migrationReport.dryRun ? 'Dry-run preview complete' : 'Migration complete'} · Scanned {migrationReport.scanned},{' '}
                  {migrationReport.dryRun ? 'would migrate' : 'migrated'} {migrationReport.migrated}, skipped existing {migrationReport.skippedExisting}, failed {migrationReport.failed}.
                </div>
                {migrationReport.errors.length > 0 && (
                  <div className="font-mono text-[11px] text-[#B91C1C]">
                    {migrationReport.errors.join(' | ')}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Services List */}
      <section className={`${ADMIN_SURFACE} overflow-hidden`}>
        <div className="px-5 py-3.5 border-b border-[#EAE8F2] bg-[#FAF9FC]">
          <h2 className="text-[14px] font-semibold text-[#141329]">Service checks</h2>
        </div>
        {loading && !health ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => <div key={i} className="h-14 rounded-lg bg-[#F5F3FA] animate-pulse" />)}
          </div>
        ) : (
          <div className="divide-y divide-[#EFEDF5]">
            {(health?.services || []).map((svc) => {
              const connected = svc.connected ?? svc.connectivityVerified;
              const verifiedOperational = svc.verifiedOperational ?? svc.connectivityVerified;
              return (
                <div key={svc.id} className="p-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-[14px] font-semibold text-[#141329]">{svc.name}</h3>
                    <StatusBadge label={svc.status} />
                  </div>
                  <p className="text-[13px] text-[#4B4863] leading-relaxed">{svc.summary}</p>
                  <div className="flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-[#64617A]">
                    <span>Configured: <strong className="text-[#141329]">{svc.configured ? 'Yes' : 'No'}</strong></span>
                    <span>Connected: <strong className="text-[#141329]">{connected ? 'Yes' : 'No'}</strong></span>
                    <span>Verified: <strong className="text-[#141329]">{verifiedOperational ? 'Yes' : 'No'}</strong></span>
                    {svc.errorCode && <span className="text-[#B91C1C]">Code: {svc.errorCode}</span>}
                  </div>
                  {svc.details && (
                    <p className="text-[12px] font-mono text-[#7D7A94] break-all">{svc.details}</p>
                  )}
                  {svc.recoveryHint && (
                    <p className="text-[12px] text-[#4B4863] bg-[#FAF9FC] border border-[#EAE8F2] rounded-lg px-3 py-2">
                      <strong className="text-[#141329]">Next step:</strong> {svc.recoveryHint}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Runtime Info */}
      {health && (
        <section className={`${ADMIN_SURFACE} p-5`}>
          <h2 className="text-[14px] font-semibold text-[#141329] inline-flex items-center gap-2 mb-4">
            <Cpu className="w-4 h-4 text-[#5B38F5]" />
            Server runtime
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-[13px] tabular-nums">
            <div>
              <span className="text-[12px] text-[#7D7A94]">Node version</span>
              <div className="font-semibold text-[#141329] mt-0.5">{health.runtime.nodeVersion}</div>
            </div>
            <div>
              <span className="text-[12px] text-[#7D7A94]">Uptime</span>
              <div className="font-semibold text-[#141329] mt-0.5">{formatUptime(health.runtime.uptimeSeconds)}</div>
            </div>
            <div>
              <span className="text-[12px] text-[#7D7A94]">Memory RSS</span>
              <div className="font-semibold text-[#141329] mt-0.5">{health.runtime.memory.rssMb} MB</div>
            </div>
            <div>
              <span className="text-[12px] text-[#7D7A94]">Heap used / total</span>
              <div className="font-semibold text-[#141329] mt-0.5">
                {health.runtime.memory.heapUsedMb} / {health.runtime.memory.heapTotalMb} MB
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
