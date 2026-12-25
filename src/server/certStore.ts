import {Billing} from './billing';
import crypto from 'node:crypto';
import path from 'node:path';
import type {
  CertificateStatus,
  CorrectionRequestStatus,
  CorrectionTimelineEntry,
  EligibilityCheckResponse,
  EligibilityReasonCode,
  ExamHistoryEntry,
  PublicVerificationResponse,
  StudentCertificateRecord,
  StudentCorrectionRequestRecord,
} from '../shared/certificationTypes';
import type { CertificationReconciliationReport } from './admin/adminTypes';
import {
  ATTEMPT_WINDOW_24H_MS,
  CERT_DISCLAIMER,
  CERT_ISSUER_NAME,
  CERT_ISSUER_SIGNATORY,
  CERT_ISSUER_TITLE,
  CERTIFICATE_TEMPLATE_VERSION,
  MAX_ATTEMPTS_PER_24H,
  ML_FOUNDATIONS_COURSE_ID,
  UNPROCTORED_EXAM_NOTICE,
  buildVerificationUrl,
  canonicalizeCourseId,
  getProgramById,
  getPublicProgramSummary,
  normalizeLessonKey,
} from './exam/programs';
import {
  buildExamAssignments,
  generateAttemptId,
  generateCertificateId,
  generateVerificationId,
  gradeAttempt,
  isAttemptExpired,
  validateCertificateDisplayName,
  type StoredExamAttempt,
} from './exam/examEngine';
import {
  FileBlobBackend,
  MemoryBlobBackend,
  StorageUnavailableError,
  hasExplicitNetlifyBlobsEnv,
  isProductionDurableRequired,
  resolveBlobStoreName,
  type BlobBackend,
  type LegacyPersistedShapeV1,
  type StoragePersistenceMode,
} from './blobAdapter';
import { createProductionDurableBackend } from './firestoreBlobBackend';

export interface StoredCertificate {
  certificateId: string;
  verificationId: string;
  uid: string;
  attemptId: string;
  courseId: string;
  courseTitle: string;
  recipientName: string;
  issuerName: string;
  issuerSignatory: string;
  issuerTitle: string;
  scorePercent: number;
  marksEarned: number;
  totalMarks: number;
  passingScorePercent: number;
  issuedAt: string;
  originalIssuedAt?: string;
  reissuedAt?: string | null;
  status: CertificateStatus;
  showScorePublicly: boolean;
  templateVersion: string;
  examConfigVersion: string;
  disclaimer: string;
  unproctoredNotice: string;
  integritySeal: string;
  reissuedFromCertificateId: string | null;
  supersededByCertificateId: string | null;
  supersededByVerificationId: string | null;
  revocationReason: string | null;
  revokedAt: string | null;
  correctionRequestPending?: boolean;
  isSample?: boolean;
}

export interface StoredCorrectionRequest {
  requestId: string;
  certificateId: string;
  uid: string;
  currentName: string;
  requestedName: string;
  reason: string;
  status: CorrectionRequestStatus;
  createdAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  assignedTo?: string | null;
  rejectionReason?: string;
  infoRequestMessage?: string;
  studentReply?: string;
  studentRepliedAt?: string;
  newCertificateId?: string;
  newVerificationId?: string;
  internalNote?: string;
  operationId?: string;
  timeline?: CorrectionTimelineEntry[];
}

export interface CertificateAuditEvent {
  eventId: string;
  timestamp: string;
  action:
    | 'lesson_completed'
    | 'activity_completed'
    | 'legacy_checkpoint_synced'
    | 'name_confirmed'
    | 'exam_started'
    | 'exam_submitted'
    | 'exam_expired_submitted'
    | 'certificate_issued'
    | 'score_visibility_updated'
    | 'correction_requested'
    | 'certificate_revoked'
    | 'certificate_reissued'
    | 'certificate_restored'
    | 'exam_cooldown_reset'
    | 'legacy_snapshot_migrated';
  uid: string | null;
  entityId: string;
  details: Record<string, string | number | boolean | null>;
}

export interface UserCourseProgress {
  completedLessonKeys: string[];
  completedActivityIds: string[];
  legacyCheckpointSyncedAt: string | null;
  confirmedCertificateName: string | null;
  nameUpdatedAt: string | null;
}

export interface ExamAnswerUpdate {
  questionId: string;
  selectedIndex: number | null;
  flagged?: boolean;
}

interface UserExamsBucket {
  version: 1;
  attempts: StoredExamAttempt[];
}

interface AttemptRefRecord {
  uid: string;
  courseId: string;
}

interface VerifyIndexRecord {
  certificateId: string;
  verificationId: string;
}

interface UserCertsIndex {
  certificateIds: string[];
}

interface CertOwnerLockRecord {
  version: 1;
  uid: string;
  courseId: string;
  attemptId: string;
  certificateId: string;
  verificationId: string;
  status: 'valid' | 'revoked';
  finalized: boolean;
  createdAt: string;
  initialCertificate: StoredCertificate;
}

interface CorrectionListRecord {
  requests: StoredCorrectionRequest[];
}

interface AuditRecentRecord {
  events: CertificateAuditEvent[];
}

export const SAMPLE_VERIFICATION_ID = 'VRF-SAMPLE-PREVIEW-01';
const DEFAULT_DEV_STORE_FILE = path.resolve(process.cwd(), '.learnml-cert-store.json');
const MAX_CAS_ATTEMPTS = 6;
const KNOWN_COURSE_IDS = [ML_FOUNDATIONS_COURSE_ID] as const;

function emptyProgress(): UserCourseProgress {
  return {
    completedLessonKeys: [],
    completedActivityIds: [],
    legacyCheckpointSyncedAt: null,
    confirmedCertificateName: null,
    nameUpdatedAt: null,
  };
}

function selectDefaultBackend(options?: {
  filePath?: string | null;
  blobBackend?: BlobBackend;
}): BlobBackend {
  if (options?.blobBackend) {
    return options.blobBackend;
  }

  const prodRequired = isProductionDurableRequired();
  if (options && 'filePath' in options) {
    if (prodRequired) {
      if (options.filePath === null || options.filePath) {
        throw new StorageUnavailableError(
          'Production certification storage requires Netlify Blobs; /tmp, local files, and memory fallback are disabled.',
        );
      }
    }
    if (options.filePath === null) {
      return new MemoryBlobBackend({ mode: 'memory', storeName: 'learnbit-cert-dev' });
    }
    if (options.filePath) {
      return new FileBlobBackend(options.filePath, resolveBlobStoreName());
    }
  }

  if (prodRequired || hasExplicitNetlifyBlobsEnv()) {
    return createProductionDurableBackend();
  }

  return new FileBlobBackend(DEFAULT_DEV_STORE_FILE, 'learnbit-cert-dev');
}

export class CertificationStore {
  private readonly backend: BlobBackend;
  private readonly persistenceMode: StoragePersistenceMode;
  private readonly signingSecret: string;
  private readonly hasPersistentSigningSecret: boolean;

  private readonly verifyRateBuckets = new Map<string, number[]>();
  private readonly routeRateBuckets = new Map<string, number[]>();
  private readonly activeAttemptHint = new Map<string, string | null>();
  private auditCountHint = 0;

  constructor(options?: {
    filePath?: string | null;
    signingSecret?: string;
    blobBackend?: BlobBackend;
  }) {
    this.backend = selectDefaultBackend(options);
    this.persistenceMode = this.backend.mode;
    const configuredSecret = (options?.signingSecret || process.env.CERT_SIGNING_SECRET || '').trim();
    this.hasPersistentSigningSecret = configuredSecret.length >= 16;
    this.signingSecret = this.hasPersistentSigningSecret
      ? configuredSecret
      : crypto.randomBytes(32).toString('hex');
  }

  getPersistenceMode(): StoragePersistenceMode {
    return this.persistenceMode;
  }

  getStoreName(): string {
    return this.backend.storeName;
  }

  hasConfiguredSigningSecret(): boolean {
    return this.hasPersistentSigningSecret;
  }

  getBackend(): BlobBackend {
    return this.backend;
  }

  private progressKey(uid: string, courseId: string): string {
    return `progress/${encodeURIComponent(uid)}/${encodeURIComponent(canonicalizeCourseId(courseId))}`;
  }

  private userExamsKey(uid: string, courseId: string): string {
    return `user-exams/${encodeURIComponent(uid)}/${encodeURIComponent(canonicalizeCourseId(courseId))}`;
  }

  private attemptRefKey(attemptId: string): string {
    return `attempt-ref/${encodeURIComponent(attemptId)}`;
  }

  private certOwnerKey(uid: string, courseId: string): string {
    return `cert-owner/${encodeURIComponent(uid)}/${encodeURIComponent(canonicalizeCourseId(courseId))}`;
  }

  private certKey(certificateId: string): string {
    return `cert/${certificateId.trim().toUpperCase()}`;
  }

  private verifyKey(verificationId: string): string {
    return `verify/${verificationId.trim().toUpperCase()}`;
  }

  private userCertsKey(uid: string): string {
    return `user-certs/${encodeURIComponent(uid)}`;
  }

  private correctionKey(requestId: string): string {
    return `correction/${requestId}`;
  }

  private certCorrectionsKey(certificateId: string): string {
    return `cert-corrections/${certificateId.trim().toUpperCase()}`;
  }

  private migrationKey(sourceId: string): string {
    const clean = sourceId.replace(/[^a-zA-Z0-9._-]+/g, '-').slice(0, 64) || 'default';
    return `migration/${clean}`;
  }

  private createAuditEvent(
    action: CertificateAuditEvent['action'],
    uid: string | null,
    entityId: string,
    details: Record<string, string | number | boolean | null>,
  ): CertificateAuditEvent {
    return {
      eventId: `evt_${crypto.randomBytes(8).toString('hex')}`,
      timestamp: new Date().toISOString(),
      action,
      uid,
      entityId,
      details,
    };
  }

  /**
   * Optimistic compare-and-set helper built on Netlify Blobs ETags (`onlyIfNew` / `onlyIfMatch`).
   */
  private async updateWithCas<T, R = T>(
    key: string,
    updater: (current: T | null) => { next: T; value: R; changed: boolean } | Promise<{ next:T; value:R; changed:boolean }>,
  ): Promise<R> {
    for (let attempt = 0; attempt < MAX_CAS_ATTEMPTS; attempt += 1) {
      const existing = await this.backend.getWithETag<T>(key);
      const { next, value, changed } = await updater(existing ? existing.data : null);
      if (!changed) {
        return value;
      }
      const writeOpts = existing ? { onlyIfMatch: existing.etag } : { onlyIfNew: true };
      const writeRes = await this.backend.setJSON(key, next, writeOpts);
      if (writeRes.modified) {
        return value;
      }
    }
    throw new StorageUnavailableError(
      'Storage update encountered concurrent modifications. Please retry.',
    );
  }

  private async appendAuditEvents(events: CertificateAuditEvent[]): Promise<void> {
    if (events.length === 0) return;
    try {
      await this.updateWithCas<AuditRecentRecord, void>('audit/recent', (cur) => {
        const prev = Array.isArray(cur?.events) ? cur.events : [];
        const combined = [...prev, ...events].slice(-500);
        this.auditCountHint = combined.length;
        return {
          next: { events: combined },
          value: undefined,
          changed: true,
        };
      });
    } catch {
      // Non-critical audit trail append must not mask completed primary operations
    }
  }

  private computeIntegritySeal(payload: {
    certificateId: string;
    verificationId: string;
    recipientName: string;
    courseId: string;
    scorePercent: number;
    issuedAt: string;
  }): string {
    const canonical = [
      payload.certificateId,
      payload.verificationId,
      payload.recipientName,
      payload.courseId,
      payload.scorePercent.toFixed(2),
      payload.issuedAt,
    ].join('|');
    return crypto.createHmac('sha256', this.signingSecret).update(canonical).digest('hex');
  }

  signCredentialToken(cert: StoredCertificate): string | null {
    if (!this.hasPersistentSigningSecret || cert.isSample || cert.status !== 'valid') {
      return null;
    }
    const payload = {
      v: 1,
      cid: cert.certificateId,
      vid: cert.verificationId,
      n: cert.recipientName,
      c: cert.courseTitle,
      i: cert.issuerName,
      a: cert.issuedAt,
      s: cert.showScorePublicly ? cert.scorePercent : null,
      ss: cert.showScorePublicly,
      p: cert.passingScorePercent,
      d: cert.disclaimer,
      u: cert.unproctoredNotice,
    };
    const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const sigB64 = crypto
      .createHmac('sha256', this.signingSecret)
      .update(`learnbit-cert-v1.${payloadB64}`)
      .digest('base64url');
    return `${payloadB64}.${sigB64}`;
  }

  verifyCredentialToken(token: string): {
    certificateId: string;
    verificationId: string;
    recipientName: string;
    courseTitle: string;
    issuerName: string;
    issuedAt: string;
    scorePercent: number | null;
    showScorePublicly: boolean;
    passingScorePercent: number;
    disclaimer: string;
    unproctoredNotice: string;
  } | null {
    if (!this.hasPersistentSigningSecret) return null;
    const raw = String(token || '').trim();
    const parts = raw.split('.');
    if (parts.length !== 2) return null;
    const [payloadB64, sigB64] = parts;
    if (!payloadB64 || !sigB64 || payloadB64.length > 2048 || sigB64.length > 128) return null;
    try {
      const expected = crypto
        .createHmac('sha256', this.signingSecret)
        .update(`learnbit-cert-v1.${payloadB64}`)
        .digest();
      const provided = Buffer.from(sigB64, 'base64url');
      if (expected.length !== provided.length) return null;
      if (!crypto.timingSafeEqual(expected, provided)) return null;
      const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as Record<
        string,
        unknown
      >;
      if (
        parsed.v !== 1 ||
        typeof parsed.cid !== 'string' ||
        typeof parsed.vid !== 'string' ||
        typeof parsed.n !== 'string' ||
        typeof parsed.c !== 'string' ||
        typeof parsed.i !== 'string' ||
        typeof parsed.a !== 'string'
      ) {
        return null;
      }
      return {
        certificateId: parsed.cid,
        verificationId: parsed.vid,
        recipientName: parsed.n,
        courseTitle: parsed.c,
        issuerName: parsed.i,
        issuedAt: parsed.a,
        scorePercent: typeof parsed.s === 'number' ? parsed.s : null,
        showScorePublicly: Boolean(parsed.ss),
        passingScorePercent: typeof parsed.p === 'number' ? parsed.p : 80,
        disclaimer: typeof parsed.d === 'string' ? parsed.d : CERT_DISCLAIMER,
        unproctoredNotice: typeof parsed.u === 'string' ? parsed.u : UNPROCTORED_EXAM_NOTICE,
      };
    } catch {
      return null;
    }
  }

  private expireAttemptsInBucket(
    bucket: UserExamsBucket,
    uid: string,
    nowMs: number,
  ): {
    mutated: boolean;
    auditEvents: CertificateAuditEvent[];
    activeAttempt: StoredExamAttempt | null;
  } {
    let mutated = false;
    const auditEvents: CertificateAuditEvent[] = [];
    let activeAttempt: StoredExamAttempt | null = null;

    for (const attempt of bucket.attempts) {
      if (attempt.uid !== uid) continue;
      if (isAttemptExpired(attempt, nowMs)) {
        const outcome = gradeAttempt(attempt, {
          submittedAtMs: Date.parse(attempt.expiresAt),
          expired: true,
        });
        attempt.status = outcome.status;
        attempt.submittedAt = outcome.submittedAt;
        attempt.marksEarned = outcome.marksEarned;
        attempt.scorePercent = outcome.scorePercent;
        attempt.correctCount = outcome.correctCount;
        attempt.incorrectCount = outcome.incorrectCount;
        attempt.unansweredCount = outcome.unansweredCount;
        attempt.passed = outcome.passed;
        attempt.topicBreakdown = outcome.topicBreakdown;
        attempt.cooldownEndsAt = outcome.cooldownEndsAt;
        mutated = true;
        auditEvents.push(
          this.createAuditEvent('exam_expired_submitted', uid, attempt.attemptId, {
            scorePercent: outcome.scorePercent,
            passed: outcome.passed,
          }),
        );
      } else if (attempt.status === 'in_progress') {
        activeAttempt = attempt;
      }
    }

    return { mutated, auditEvents, activeAttempt };
  }

  private syncActiveHint(uid: string, activeAttempt: StoredExamAttempt | null) {
    this.activeAttemptHint.set(uid, activeAttempt ? activeAttempt.expiresAt : null);
  }

  /**
   * Synchronous fast check backed by in-process hint for hot callers.
   */
  isExamActiveForUser(uid: string | null | undefined, nowMs = Date.now()): boolean {
    if (!uid) return false;
    const expiresAt = this.activeAttemptHint.get(uid);
    if (!expiresAt) return false;
    if (nowMs >= Date.parse(expiresAt)) {
      this.activeAttemptHint.set(uid, null);
      return false;
    }
    return true;
  }

  /**
   * Authoritative async exam-lock check used by Ask Bitty routes across cold serverless containers.
   * Propagates StorageUnavailableError (HTTP 503) so exam lock cannot be bypassed silently.
   */
  async isExamActiveForUserAsync(
    uid: string | null | undefined,
    nowMs = Date.now(),
  ): Promise<boolean> {
    if (!uid) return false;
    for (const courseId of KNOWN_COURSE_IDS) {
      const bucket = await this.updateWithCas<UserExamsBucket, UserExamsBucket>(
        this.userExamsKey(uid, courseId),
        (current) => {
          if (!current) {
            return { next: { version: 1, attempts: [] }, value: { version: 1, attempts: [] }, changed: false };
          }
          const clone = structuredClone(current);
          const { mutated, auditEvents } = this.expireAttemptsInBucket(clone, uid, nowMs);
          if (auditEvents.length > 0) {
            void this.appendAuditEvents(auditEvents);
          }
          return { next: clone, value: clone, changed: mutated };
        },
      );
      const active = bucket.attempts.find((a) => a.status === 'in_progress') || null;
      this.syncActiveHint(uid, active);
      if (active) return true;
    }
    return false;
  }

  /**
   * Reconciles `cert-owner/{uid}/{course}` lock against downstream indexes (`cert/`, `verify/`, `user-certs/`)
   * so any interrupted multi-key write heals deterministically without ever minting a second certificate.
   */
  private async reconcileOwnerLock(
    owner: CertOwnerLockRecord,
    uid: string,
    courseId: string,
  ): Promise<{ owner: CertOwnerLockRecord; certificate: StoredCertificate }> {
    const cKey = this.certKey(owner.certificateId);
    let cert = await this.backend.getJSON<StoredCertificate>(cKey);

    if (!cert) {
      cert = structuredClone(owner.initialCertificate);
      await this.backend.setJSON(cKey, cert, { onlyIfNew: true });
      cert = (await this.backend.getJSON<StoredCertificate>(cKey)) || cert;
    }

    const vKey = this.verifyKey(cert.verificationId);
    const existingVerify = await this.backend.getJSON<VerifyIndexRecord>(vKey);
    if (!existingVerify || existingVerify.certificateId !== cert.certificateId) {
      await this.backend.setJSON(vKey, {
        certificateId: cert.certificateId,
        verificationId: cert.verificationId,
      });
    }

    await this.updateWithCas<UserCertsIndex, void>(this.userCertsKey(uid), (current) => {
      const ids = new Set(current?.certificateIds || []);
      if (ids.has(cert!.certificateId)) {
        return {
          next: current || { certificateIds: [cert!.certificateId] },
          value: undefined,
          changed: false,
        };
      }
      ids.add(cert!.certificateId);
      return {
        next: { certificateIds: Array.from(ids) },
        value: undefined,
        changed: true,
      };
    });

    const targetStatus: 'valid' | 'revoked' = cert.status === 'revoked' ? 'revoked' : 'valid';
    if (!owner.finalized || owner.status !== targetStatus) {
      const updated = await this.updateWithCas<CertOwnerLockRecord, CertOwnerLockRecord>(
        this.certOwnerKey(uid, courseId),
        (current) => {
          const base = current ? structuredClone(current) : structuredClone(owner);
          base.finalized = true;
          base.status = targetStatus;
          return { next: base, value: base, changed: true };
        },
      );
      return { owner: updated, certificate: cert };
    }

    return { owner, certificate: cert };
  }

  private async getAccountCourseCertificate(
    uid: string,
    courseId: string,
  ): Promise<StoredCertificate | null> {
    const owner = await this.backend.getJSON<CertOwnerLockRecord>(
      this.certOwnerKey(uid, courseId),
    );
    if (!owner) return null;
    const { certificate } = await this.reconcileOwnerLock(owner, uid, courseId);
    return certificate;
  }

  async deleteUserData(uid: string): Promise<void> {
    this.activeAttemptHint.delete(uid);
    for (const courseId of KNOWN_COURSE_IDS) {
      const bucket = await this.backend.getJSON<UserExamsBucket>(this.userExamsKey(uid, courseId));
      if (bucket) {
        for (const att of bucket.attempts) {
          await this.backend.delete(this.attemptRefKey(att.attemptId));
        }
      }
      await Promise.all([
        this.backend.delete(this.progressKey(uid, courseId)),
        this.backend.delete(this.userExamsKey(uid, courseId)),
      ]);
    }
  }

  async recordLessonCompletion(
    uid: string,
    courseId: string,
    lessonKeys: string[],
    source: 'event' | 'legacy_checkpoint' = 'event',
  ) {
    const program = getProgramById(courseId);
    if (!program) throw new Error('Unknown certification programme.');
    const canonicalId = program.courseId;
    const allowed = new Set(program.requiredLessonKeys);

    return this.updateWithCas<
      UserCourseProgress,
      { added: number; completedLessonsCount: number; requiredLessonsCount: number }
    >(this.progressKey(uid, canonicalId), (current) => {
      const rec: UserCourseProgress = current ? structuredClone(current) : emptyProgress();
      const set = new Set(rec.completedLessonKeys);
      let added = 0;

      for (const raw of lessonKeys.slice(0, 300)) {
        if (typeof raw !== 'string') continue;
        const normalized = normalizeLessonKey(raw);
        if (allowed.has(normalized) && !set.has(normalized)) {
          set.add(normalized);
          added += 1;
        }
      }

      rec.completedLessonKeys = Array.from(set).sort();
      const shouldMarkLegacy = source === 'legacy_checkpoint' && !rec.legacyCheckpointSyncedAt;
      if (source === 'legacy_checkpoint') {
        rec.legacyCheckpointSyncedAt = new Date().toISOString();
      }
      const changed = added > 0 || shouldMarkLegacy || !current;

      if (source === 'legacy_checkpoint') {
        void this.appendAuditEvents([
          this.createAuditEvent('legacy_checkpoint_synced', uid, canonicalId, {
            addedCount: added,
            totalCompleted: rec.completedLessonKeys.length,
          }),
        ]);
      } else if (added > 0) {
        void this.appendAuditEvents([
          this.createAuditEvent('lesson_completed', uid, canonicalId, {
            addedCount: added,
            totalCompleted: rec.completedLessonKeys.length,
          }),
        ]);
      }

      return {
        next: rec,
        changed,
        value: {
          added,
          completedLessonsCount: rec.completedLessonKeys.length,
          requiredLessonsCount: program.requiredLessonKeys.length,
        },
      };
    });
  }

  async recordActivityCompletion(uid: string, courseId: string, activityIds: string[]) {
    const program = getProgramById(courseId);
    if (!program) throw new Error('Unknown certification programme.');
    const canonicalId = program.courseId;
    const allowed = new Set(program.mandatoryActivities.map((a) => a.id));

    return this.updateWithCas<
      UserCourseProgress,
      { added: number; completedActivityIds: string[] }
    >(this.progressKey(uid, canonicalId), (current) => {
      const rec: UserCourseProgress = current ? structuredClone(current) : emptyProgress();
      const set = new Set(rec.completedActivityIds);
      let added = 0;

      for (const raw of activityIds.slice(0, 20)) {
        if (typeof raw !== 'string') continue;
        const clean = raw.trim();
        if (allowed.has(clean) && !set.has(clean)) {
          set.add(clean);
          added += 1;
        }
      }

      rec.completedActivityIds = Array.from(set).sort();
      if (added > 0) {
        void this.appendAuditEvents([
          this.createAuditEvent('activity_completed', uid, canonicalId, {
            addedCount: added,
            totalActivities: rec.completedActivityIds.length,
          }),
        ]);
      }

      return {
        next: rec,
        changed: added > 0,
        value: {
          added,
          completedActivityIds: [...rec.completedActivityIds],
        },
      };
    });
  }

  async confirmCertificateName(uid: string, courseId: string, rawName: unknown) {
    const program = getProgramById(courseId);
    if (!program) throw new Error('Unknown certification programme.');
    const canonicalId = program.courseId;

    const check = validateCertificateDisplayName(rawName);
    if (!check.valid) {
      throw new Error(check.error || 'Invalid certificate name.');
    }

    return this.updateWithCas<
      UserCourseProgress,
      { confirmedCertificateName: string; updatedAt: string }
    >(this.progressKey(uid, canonicalId), (current) => {
      const rec: UserCourseProgress = current ? structuredClone(current) : emptyProgress();
      const updatedAt = new Date().toISOString();
      rec.confirmedCertificateName = check.normalized;
      rec.nameUpdatedAt = updatedAt;

      void this.appendAuditEvents([
        this.createAuditEvent('name_confirmed', uid, canonicalId, {
          nameLength: check.normalized.length,
        }),
      ]);

      return {
        next: rec,
        changed: true,
        value: {
          confirmedCertificateName: check.normalized,
          updatedAt,
        },
      };
    });
  }

  private buildEligibilityResponse(params: {
    program: NonNullable<ReturnType<typeof getProgramById>>;
    emailVerified: boolean;
    progress: UserCourseProgress;
    attempts: StoredExamAttempt[];
    accountCert: StoredCertificate | null;
    nowMs: number;
  }): EligibilityCheckResponse {
    const { program, emailVerified, progress: rec, attempts, accountCert, nowMs } = params;

    const completedSet = new Set(rec.completedLessonKeys);
    const missingLessonIds = program.requiredLessonKeys.filter((k) => !completedSet.has(k));
    const requiredLessonsCount = program.requiredLessonKeys.length;
    const completedLessonsCount = requiredLessonsCount - missingLessonIds.length;
    const lessonCompletionPercent =
      requiredLessonsCount > 0
        ? Math.round((completedLessonsCount / requiredLessonsCount) * 1000) / 10
        : 0;

    const requiredActivityIds = program.mandatoryActivities.map((a) => a.id);
    const userAttempts = [...attempts].sort(
      (a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt),
    );
    const activeAttempt = userAttempts.find((a) => a.status === 'in_progress') || null;
    const bestPassed =
      userAttempts
        .filter((a) => a.passed === true)
        .sort((a, b) => (b.scorePercent ?? 0) - (a.scorePercent ?? 0))[0] || null;
    const bestScorePercent = userAttempts.reduce<number | null>((best, a) => {
      if (typeof a.scorePercent !== 'number') return best;
      return best === null || a.scorePercent > best ? a.scorePercent : best;
    }, null);

    const validCert = accountCert && accountCert.status === 'valid' ? accountCert : null;
    const revokedCert =
      !validCert && accountCert && accountCert.status === 'revoked' ? accountCert : null;

    const cooldownEndsAt =
      userAttempts
        .map((a) => a.cooldownEndsAt)
        .filter((ts): ts is string => Boolean(ts) && Date.parse(ts) > nowMs)
        .sort((a, b) => Date.parse(b) - Date.parse(a))[0] || null;
    const cooldownRemainingMs = cooldownEndsAt ? Math.max(0, Date.parse(cooldownEndsAt) - nowMs) : 0;

    const windowStartMs = nowMs - ATTEMPT_WINDOW_24H_MS;
    const recent24hAttempts = userAttempts.filter((a) => Date.parse(a.startedAt) > windowStartMs);
    const attemptsLast24h = recent24hAttempts.length;
    const attemptsRemainingIn24h = Math.max(0, MAX_ATTEMPTS_PER_24H - attemptsLast24h);
    const oldestRecentStartMs =
      recent24hAttempts.length > 0
        ? Math.min(...recent24hAttempts.map((a) => Date.parse(a.startedAt)))
        : null;
    const nextAttemptAvailableAt =
      attemptsLast24h >= MAX_ATTEMPTS_PER_24H && oldestRecentStartMs !== null
        ? new Date(oldestRecentStartMs + ATTEMPT_WINDOW_24H_MS).toISOString()
        : cooldownEndsAt;

    let reasonCode: EligibilityReasonCode = 'eligible';
    let eligible = false;
    let statusMessage =
      'You can start the Final Assessment right away—even without finishing every lesson first.';

    if (validCert) {
      reasonCode = 'already_certified';
      eligible = false;
      statusMessage =
        'One certificate per account is allowed for this course. You have already earned your verified Learnbit certificate.';
    } else if (revokedCert) {
      reasonCode = 'revoked_certificate';
      eligible = false;
      statusMessage =
        'A previous certificate for this account and course was revoked. Duplicate re-attempts or re-issuance are blocked.';
    } else if (activeAttempt) {
      reasonCode = 'exam_in_progress';
      eligible = true;
      statusMessage = 'You have a formal assessment attempt currently in progress.';
    } else if (attemptsLast24h >= MAX_ATTEMPTS_PER_24H) {
      reasonCode = 'rate_limited_24h';
      eligible = false;
      statusMessage = `You have used all ${MAX_ATTEMPTS_PER_24H} assessment attempts within the rolling 24-hour window.`;
    } else if (cooldownRemainingMs > 0) {
      reasonCode = 'cooldown_active';
      eligible = false;
      const minsLeft = Math.max(1, Math.ceil(cooldownRemainingMs / 60000));
      statusMessage = `Retest cooldown is active. You may try again in approximately ${minsLeft} minute(s).`;
    } else {
      reasonCode = 'eligible';
      eligible = true;
    }

    return {
      program: getPublicProgramSummary(program),
      eligible,
      reasonCode,
      statusMessage,
      emailVerified,
      confirmedCertificateName: rec.confirmedCertificateName,
      completedLessonsCount,
      requiredLessonsCount,
      lessonCompletionPercent,
      missingLessonIds: missingLessonIds.slice(0, 20),
      completedActivityIds: rec.completedActivityIds,
      requiredActivityIds,
      hasPendingMigrationCheckpoint: !rec.legacyCheckpointSyncedAt && completedLessonsCount === 0,
      activeAttemptId: activeAttempt?.attemptId ?? null,
      activeAttemptExpiresAt: activeAttempt?.expiresAt ?? null,
      cooldownEndsAt,
      cooldownRemainingMs,
      attemptsLast24h,
      attemptsRemainingIn24h,
      nextAttemptAvailableAt,
      bestScorePercent,
      bestPassedAttemptId: bestPassed?.attemptId ?? null,
      issuedCertificateId: (validCert || revokedCert)?.certificateId ?? null,
      issuedCertificateStatus: (validCert || revokedCert)?.status ?? null,
      attemptCount: userAttempts.length,
      storagePersistenceMode: this.persistenceMode,
    };
  }

  async checkEligibility(
    uid: string,
    emailVerified: boolean,
    courseId: string,
    nowMs = Date.now(),
  ): Promise<EligibilityCheckResponse> {
    const program = getProgramById(courseId);
    if (!program) throw new Error('Unknown certification programme.');
    const canonicalId = program.courseId;

    const [progress, bucket, accountCert] = await Promise.all([
      this.backend.getJSON<UserCourseProgress>(this.progressKey(uid, canonicalId)),
      this.updateWithCas<UserExamsBucket, UserExamsBucket>(
        this.userExamsKey(uid, canonicalId),
        (current) => {
          const clone: UserExamsBucket = current
            ? structuredClone(current)
            : { version: 1, attempts: [] };
          const { mutated, auditEvents } = this.expireAttemptsInBucket(clone, uid, nowMs);
          if (auditEvents.length > 0) void this.appendAuditEvents(auditEvents);
          return { next: clone, value: clone, changed: mutated };
        },
      ),
      this.getAccountCourseCertificate(uid, canonicalId),
    ]);

    const active = bucket.attempts.find((a) => a.status === 'in_progress') || null;
    this.syncActiveHint(uid, active);

    return this.buildEligibilityResponse({
      program,
      emailVerified,
      progress: progress || emptyProgress(),
      attempts: bucket.attempts,
      accountCert,
      nowMs,
    });
  }

  async startExamAttempt(
    uid: string,
    emailVerified: boolean,
    courseId: string,
    honourPledgeAccepted: boolean,
    nowMs = Date.now(),
    confirmedName?: string,
  ): Promise<{ attempt: StoredExamAttempt; resumed: boolean }> {
    if (!honourPledgeAccepted) {
      throw new Error('Please accept the student honour pledge before starting.');
    }
    const program = getProgramById(courseId);
    if (!program) throw new Error('Unknown certification programme.');
    const canonicalId = program.courseId;

    const accountCert = await this.getAccountCourseCertificate(uid, canonicalId);
    if (accountCert && accountCert.status === 'valid') {
      throw new Error(
        'One certificate per account is allowed for this course. You have already earned your verified Learnbit certificate.',
      );
    }
    if (accountCert && accountCert.status === 'revoked') {
      throw new Error(
        'A previous certificate for this account and course was revoked. Duplicate re-attempts or re-issuance are blocked.',
      );
    }

    let snapshotName: string | null = null;
    let snapshotAt: string | null = null;
    if (typeof confirmedName === 'string' && confirmedName.trim().length > 0) {
      const check = validateCertificateDisplayName(confirmedName);
      if (!check.valid) {
        throw new Error(check.error || 'Please enter a valid full name for your certificate.');
      }
      const saved = await this.updateWithCas<UserCourseProgress, UserCourseProgress>(
        this.progressKey(uid, canonicalId),
        (current) => {
          const rec = current ? structuredClone(current) : emptyProgress();
          rec.confirmedCertificateName = check.normalized;
          rec.nameUpdatedAt = new Date(nowMs).toISOString();
          return { next: rec, value: rec, changed: true };
        },
      );
      snapshotName = saved.confirmedCertificateName;
      snapshotAt = saved.nameUpdatedAt;
      void this.appendAuditEvents([
        this.createAuditEvent('name_confirmed', uid, canonicalId, {
          nameLength: check.normalized.length,
          source: 'pre_exam_confirmation',
        }),
      ]);
    } else {
      const rec = await this.backend.getJSON<UserCourseProgress>(
        this.progressKey(uid, canonicalId),
      );
      snapshotName = rec?.confirmedCertificateName ?? null;
      snapshotAt = rec?.nameUpdatedAt ?? null;
    }

    const result = await this.updateWithCas<
      UserExamsBucket,
      { attempt: StoredExamAttempt; resumed: boolean }
    >(this.userExamsKey(uid, canonicalId), async (current) => {
      const bucket: UserExamsBucket = current
        ? structuredClone(current)
        : { version: 1, attempts: [] };
      const { mutated, auditEvents, activeAttempt } = this.expireAttemptsInBucket(
        bucket,
        uid,
        nowMs,
      );
      if (auditEvents.length > 0) {
        void this.appendAuditEvents(auditEvents);
      }

      if (activeAttempt) {
        return {
          next: bucket,
          changed: mutated,
          value: { attempt: activeAttempt, resumed: true },
        };
      }

      const elig = this.buildEligibilityResponse({
        program,
        emailVerified,
        progress: emptyProgress(),
        attempts: bucket.attempts,
        accountCert,
        nowMs,
      });
      if (!elig.eligible || elig.reasonCode !== 'eligible') {
        throw new Error(elig.statusMessage);
      }

      await new Billing(this).reserve(uid,nowMs,nowMs+program.durationMinutes*60000);
      const attemptId = generateAttemptId();
      const seed = `${attemptId}:${uid}:${crypto.randomBytes(16).toString('hex')}`;
      const assignments = buildExamAssignments(seed);
      const startedAt = new Date(nowMs).toISOString();
      const expiresAt = new Date(nowMs + program.durationMinutes * 60 * 1000).toISOString();

      const attempt: StoredExamAttempt = {
        attemptId,
        uid,
        courseId: program.courseId,
        courseTitle: program.title,
        examConfigVersion: program.version,
        status: 'in_progress',
        seed,
        honourPledgeAcceptedAt: startedAt,
        startedAt,
        expiresAt,
        submittedAt: null,
        assignments,
        answers: {},
        flaggedIds: [],
        marksEarned: null,
        totalMarks: program.totalQuestions * program.marksPerQuestion,
        scorePercent: null,
        correctCount: null,
        incorrectCount: null,
        unansweredCount: null,
        passed: null,
        topicBreakdown: null,
        cooldownEndsAt: null,
        certificateId: null,
        verificationId: null,
        confirmedCertificateName: snapshotName,
        nameConfirmedAt: snapshotAt,
      };

      bucket.attempts.push(attempt);
      void this.appendAuditEvents([
        this.createAuditEvent('exam_started', uid, attemptId, {
          courseId: program.courseId,
          totalQuestions: assignments.length,
          expiresAt,
          hasConfirmedName: Boolean(snapshotName),
        }),
      ]);

      return {
        next: bucket,
        changed: true,
        value: { attempt, resumed: false },
      };
    });

    await this.backend.setJSON(this.attemptRefKey(result.attempt.attemptId), {
      uid,
      courseId: canonicalId,
    } satisfies AttemptRefRecord);

    this.syncActiveHint(uid, result.attempt);
    return result;
  }

  private async resolveAttemptLocation(
    uid: string,
    attemptId: string,
  ): Promise<{ uid: string; courseId: string }> {
    const ref = await this.backend.getJSON<AttemptRefRecord>(this.attemptRefKey(attemptId));
    if (ref) {
      if (ref.uid !== uid) throw new Error('Examination attempt not found.');
      return { uid: ref.uid, courseId: canonicalizeCourseId(ref.courseId) };
    }
    for (const courseId of KNOWN_COURSE_IDS) {
      const bucket = await this.backend.getJSON<UserExamsBucket>(this.userExamsKey(uid, courseId));
      if (bucket?.attempts.some((a) => a.attemptId === attemptId && a.uid === uid)) {
        await this.backend.setJSON(this.attemptRefKey(attemptId), { uid, courseId });
        return { uid, courseId };
      }
    }
    throw new Error('Examination attempt not found.');
  }

  async getActiveAttempt(uid: string, courseId: string, nowMs = Date.now()) {
    const canonicalId = canonicalizeCourseId(courseId);
    const bucket = await this.updateWithCas<UserExamsBucket, UserExamsBucket>(
      this.userExamsKey(uid, canonicalId),
      (current) => {
        if (!current) {
          return { next: { version: 1, attempts: [] }, value: { version: 1, attempts: [] }, changed: false };
        }
        const clone = structuredClone(current);
        const { mutated, auditEvents } = this.expireAttemptsInBucket(clone, uid, nowMs);
        if (auditEvents.length > 0) void this.appendAuditEvents(auditEvents);
        return { next: clone, value: clone, changed: mutated };
      },
    );
    const active = bucket.attempts.find((a) => a.uid === uid && a.status === 'in_progress') || null;
    this.syncActiveHint(uid, active);
    return active;
  }

  private applyUpdatesToAttempt(
    attempt: StoredExamAttempt,
    updates: ExamAnswerUpdate[],
  ): boolean {
    const validIds = new Set(attempt.assignments.map((a) => a.questionId));
    let changed = false;

    for (const upd of updates.slice(0, 60)) {
      if (!validIds.has(upd.questionId)) {
        throw new Error('Question does not belong to this examination attempt.');
      }
      if (upd.selectedIndex === null) {
        if (upd.questionId in attempt.answers) {
          delete attempt.answers[upd.questionId];
          changed = true;
        }
      } else if (
        Number.isInteger(upd.selectedIndex) &&
        upd.selectedIndex >= 0 &&
        upd.selectedIndex <= 3
      ) {
        if (attempt.answers[upd.questionId] !== upd.selectedIndex) {
          attempt.answers[upd.questionId] = upd.selectedIndex;
          changed = true;
        }
      } else {
        throw new Error('Invalid option selection.');
      }

      if (typeof upd.flagged === 'boolean') {
        const flags = new Set(attempt.flaggedIds);
        const had = flags.has(upd.questionId);
        if (upd.flagged && !had) {
          flags.add(upd.questionId);
          attempt.flaggedIds = Array.from(flags);
          changed = true;
        } else if (!upd.flagged && had) {
          flags.delete(upd.questionId);
          attempt.flaggedIds = Array.from(flags);
          changed = true;
        }
      }
    }

    return changed;
  }

  async saveAnswer(
    uid: string,
    attemptId: string,
    questionId: string,
    selectedIndex: number | null,
    flagged?: boolean,
    nowMs = Date.now(),
  ): Promise<{ saved: boolean; expired: boolean; attempt: StoredExamAttempt }> {
    return this.saveAnswersBatch(
      uid,
      attemptId,
      [{ questionId, selectedIndex, flagged }],
      nowMs,
    );
  }

  async saveAnswersBatch(
    uid: string,
    attemptId: string,
    updates: ExamAnswerUpdate[],
    nowMs = Date.now(),
  ): Promise<{ saved: boolean; expired: boolean; attempt: StoredExamAttempt }> {
    const loc = await this.resolveAttemptLocation(uid, attemptId);

    const res = await this.updateWithCas<
      UserExamsBucket,
      { saved: boolean; expired: boolean; attempt: StoredExamAttempt }
    >(this.userExamsKey(uid, loc.courseId), (current) => {
      if (!current) throw new Error('Examination attempt not found.');
      const bucket = structuredClone(current);
      const { mutated, auditEvents } = this.expireAttemptsInBucket(bucket, uid, nowMs);
      if (auditEvents.length > 0) void this.appendAuditEvents(auditEvents);

      const attempt = bucket.attempts.find((a) => a.attemptId === attemptId && a.uid === uid);
      if (!attempt) throw new Error('Examination attempt not found.');

      if (attempt.status !== 'in_progress') {
        return {
          next: bucket,
          changed: mutated,
          value: {
            saved: false,
            expired: attempt.status === 'expired_submitted',
            attempt,
          },
        };
      }

      const applied = this.applyUpdatesToAttempt(attempt, updates);
      return {
        next: bucket,
        changed: mutated || applied,
        value: { saved: true, expired: false, attempt },
      };
    });

    if (res.expired) {
      this.syncActiveHint(uid, null);
    }
    return res;
  }

  async submitAttempt(
    uid: string,
    attemptId: string,
    nowMs = Date.now(),
    finalUpdates?: ExamAnswerUpdate[],
  ): Promise<{ attempt: StoredExamAttempt; alreadySubmitted: boolean }> {
    const loc = await this.resolveAttemptLocation(uid, attemptId);

    const result = await this.updateWithCas<
      UserExamsBucket,
      { attempt: StoredExamAttempt; alreadySubmitted: boolean }
    >(this.userExamsKey(uid, loc.courseId), (current) => {
      if (!current) throw new Error('Examination attempt not found.');
      const bucket = structuredClone(current);
      const attempt = bucket.attempts.find((a) => a.attemptId === attemptId && a.uid === uid);
      if (!attempt) throw new Error('Examination attempt not found.');

      if (attempt.status !== 'in_progress') {
        return {
          next: bucket,
          changed: false,
          value: { attempt, alreadySubmitted: true },
        };
      }

      const expired = nowMs >= Date.parse(attempt.expiresAt);
      if (!expired && Array.isArray(finalUpdates) && finalUpdates.length > 0) {
        this.applyUpdatesToAttempt(attempt, finalUpdates);
      }

      const outcome = gradeAttempt(attempt, {
        submittedAtMs: expired ? Date.parse(attempt.expiresAt) : nowMs,
        expired,
      });

      attempt.status = outcome.status;
      attempt.submittedAt = outcome.submittedAt;
      attempt.marksEarned = outcome.marksEarned;
      attempt.scorePercent = outcome.scorePercent;
      attempt.correctCount = outcome.correctCount;
      attempt.incorrectCount = outcome.incorrectCount;
      attempt.unansweredCount = outcome.unansweredCount;
      attempt.passed = outcome.passed;
      attempt.topicBreakdown = outcome.topicBreakdown;
      attempt.cooldownEndsAt = outcome.cooldownEndsAt;

      void this.appendAuditEvents([
        this.createAuditEvent(
          expired ? 'exam_expired_submitted' : 'exam_submitted',
          uid,
          attemptId,
          {
            scorePercent: outcome.scorePercent,
            marksEarned: outcome.marksEarned,
            passed: outcome.passed,
          },
        ),
      ]);

      return {
        next: bucket,
        changed: true,
        value: { attempt, alreadySubmitted: false },
      };
    });

    this.syncActiveHint(uid, null);
    return result;
  }

  async getAttemptResult(uid: string, attemptId: string, nowMs = Date.now()) {
    let loc: { uid: string; courseId: string };
    try {
      loc = await this.resolveAttemptLocation(uid, attemptId);
    } catch {
      return null;
    }

    const bucket = await this.updateWithCas<UserExamsBucket, UserExamsBucket>(
      this.userExamsKey(uid, loc.courseId),
      (current) => {
        if (!current) {
          return { next: { version: 1, attempts: [] }, value: { version: 1, attempts: [] }, changed: false };
        }
        const clone = structuredClone(current);
        const { mutated, auditEvents } = this.expireAttemptsInBucket(clone, uid, nowMs);
        if (auditEvents.length > 0) void this.appendAuditEvents(auditEvents);
        return { next: clone, value: clone, changed: mutated };
      },
    );

    const attempt = bucket.attempts.find((a) => a.attemptId === attemptId && a.uid === uid);
    if (!attempt || attempt.status === 'in_progress') return null;
    return attempt;
  }

  /** Read-only reporting. Viewing a directory must never submit or expire an exam. */
  async readLearningSnapshot(uid: string, courseId = ML_FOUNDATIONS_COURSE_ID) {
    const [bucket, progress] = await Promise.all([
      this.backend.getJSON<UserExamsBucket>(this.userExamsKey(uid,courseId)),
      this.backend.getJSON<UserCourseProgress>(this.progressKey(uid,courseId)),
    ]);
    const attempts = (bucket?.attempts || []).filter(a=>a.uid===uid)
      .map(a=>({
        attemptId:a.attemptId, courseId:a.courseId, courseTitle:a.courseTitle,
        startedAt:a.startedAt, submittedAt:a.submittedAt, expiresAt:a.expiresAt,
        status:a.status, passed:a.passed, scorePercent:a.scorePercent,
        totalMarks:a.totalMarks, marksEarned:a.marksEarned,
        answeredCount:Object.keys(a.answers || {}).length, totalQuestions:a.assignments?.length || 0,
        certificateId:a.certificateId, confirmedName:a.confirmedCertificateName,
      })).sort((a,b)=>Date.parse(b.startedAt)-Date.parse(a.startedAt));
    return {attempts, progress};
  }

  async getExamHistory(uid: string, courseId?: string): Promise<ExamHistoryEntry[]> {
    const targetCourse = canonicalizeCourseId(courseId || ML_FOUNDATIONS_COURSE_ID);
    const nowMs = Date.now();
    const bucket = await this.updateWithCas<UserExamsBucket, UserExamsBucket>(
      this.userExamsKey(uid, targetCourse),
      (current) => {
        if (!current) {
          return { next: { version: 1, attempts: [] }, value: { version: 1, attempts: [] }, changed: false };
        }
        const clone = structuredClone(current);
        const { mutated, auditEvents } = this.expireAttemptsInBucket(clone, uid, nowMs);
        if (auditEvents.length > 0) void this.appendAuditEvents(auditEvents);
        return { next: clone, value: clone, changed: mutated };
      },
    );

    return bucket.attempts
      .filter((a) => a.uid === uid && (!courseId || canonicalizeCourseId(a.courseId) === targetCourse))
      .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))
      .map((a) => ({
        attemptId: a.attemptId,
        courseId: a.courseId,
        status: a.status,
        passed: Boolean(a.passed),
        scorePercent: a.scorePercent,
        marksEarned: a.marksEarned,
        totalMarks: a.totalMarks,
        startedAt: a.startedAt,
        submittedAt: a.submittedAt,
        certificateId: a.certificateId,
      }));
  }

  private async linkCertificateToAttempt(
    uid: string,
    courseId: string,
    attemptId: string,
    certificateId: string,
    verificationId: string,
  ): Promise<void> {
    await this.updateWithCas<UserExamsBucket, void>(this.userExamsKey(uid, courseId), (current) => {
      if (!current) {
        return { next: { version: 1, attempts: [] }, value: undefined, changed: false };
      }
      const bucket = structuredClone(current);
      const att = bucket.attempts.find((a) => a.attemptId === attemptId && a.uid === uid);
      if (
        !att ||
        (att.certificateId === certificateId && att.verificationId === verificationId)
      ) {
        return { next: bucket, value: undefined, changed: false };
      }
      att.certificateId = certificateId;
      att.verificationId = verificationId;
      return { next: bucket, value: undefined, changed: true };
    });
  }

  async issueCertificateForAttempt(
    uid: string,
    _emailVerified: boolean,
    attemptId: string,
    options: { showScorePublicly?: boolean; confirmedName?: string; baseUrl?: string } = {},
  ): Promise<{ certificate: StoredCertificate; alreadyIssued: boolean }> {
    let loc: { uid: string; courseId: string };
    try {
      loc = await this.resolveAttemptLocation(uid, attemptId);
    } catch {
      throw new Error('Passed examination attempt not found.');
    }

    const bucket = await this.backend.getJSON<UserExamsBucket>(this.userExamsKey(uid, loc.courseId));
    const attempt = bucket?.attempts.find((a) => a.attemptId === attemptId && a.uid === uid);
    if (!attempt) {
      throw new Error('Passed examination attempt not found.');
    }

    const program = getProgramById(attempt.courseId);
    if (!program) throw new Error('Certification programme not found.');
    const canonicalId = program.courseId;

    const strictPass =
      Boolean(attempt.passed) &&
      attempt.marksEarned !== null &&
      attempt.totalMarks > 0 &&
      attempt.marksEarned * 100 >= attempt.totalMarks * program.passingScorePercent;
    if (!strictPass) {
      throw new Error('A passing score of at least 80% is required to earn a certificate.');
    }

    const ownerKey = this.certOwnerKey(uid, canonicalId);
    const existingLock = await this.backend.getJSON<CertOwnerLockRecord>(ownerKey);
    if (existingLock) {
      const { certificate } = await this.reconcileOwnerLock(existingLock, uid, canonicalId);
      if (certificate.status === 'revoked') {
        throw new Error(
          'A certificate for this account and course was revoked. Duplicate certificate issuance is not permitted.',
        );
      }
      await this.linkCertificateToAttempt(
        uid,
        canonicalId,
        attemptId,
        certificate.certificateId,
        certificate.verificationId,
      );
      return { certificate, alreadyIssued: true };
    }

    const progress =
      (await this.backend.getJSON<UserCourseProgress>(this.progressKey(uid, canonicalId))) ||
      emptyProgress();

    // Immutable pre-exam snapshot strictly takes precedence over post-exam edits
    const nameSource =
      attempt.confirmedCertificateName ??
      options.confirmedName ??
      progress.confirmedCertificateName;
    const nameCheck = validateCertificateDisplayName(nameSource);
    if (!nameCheck.valid) {
      throw new Error(nameCheck.error || 'Confirm your full certificate name first.');
    }

    await this.updateWithCas<UserCourseProgress, void>(
      this.progressKey(uid, canonicalId),
      (current) => {
        const rec = current ? structuredClone(current) : emptyProgress();
        rec.confirmedCertificateName = nameCheck.normalized;
        rec.nameUpdatedAt = new Date().toISOString();
        return { next: rec, value: undefined, changed: true };
      },
    );

    if (!attempt.confirmedCertificateName) {
      await this.updateWithCas<UserExamsBucket, void>(this.userExamsKey(uid, canonicalId), (cur) => {
        if (!cur) return { next: { version: 1, attempts: [] }, value: undefined, changed: false };
        const clone = structuredClone(cur);
        const att = clone.attempts.find((a) => a.attemptId === attemptId);
        if (!att || att.confirmedCertificateName) {
          return { next: clone, value: undefined, changed: false };
        }
        att.confirmedCertificateName = nameCheck.normalized;
        att.nameConfirmedAt = new Date().toISOString();
        return { next: clone, value: undefined, changed: true };
      });
    }

    let certificateId = generateCertificateId();
    while (await this.backend.getJSON(this.certKey(certificateId))) {
      certificateId = generateCertificateId();
    }
    let verificationId = generateVerificationId();
    while (await this.backend.getJSON(this.verifyKey(verificationId))) {
      verificationId = generateVerificationId();
    }

    const issuedAt = new Date().toISOString();
    const scorePercent = attempt.scorePercent ?? 0;
    const integritySeal = this.computeIntegritySeal({
      certificateId,
      verificationId,
      recipientName: nameCheck.normalized,
      courseId: attempt.courseId,
      scorePercent,
      issuedAt,
    });

    const cert: StoredCertificate = {
      certificateId,
      verificationId,
      uid,
      attemptId: attempt.attemptId,
      courseId: attempt.courseId,
      courseTitle: attempt.courseTitle,
      recipientName: nameCheck.normalized,
      issuerName: CERT_ISSUER_NAME,
      issuerSignatory: CERT_ISSUER_SIGNATORY,
      issuerTitle: CERT_ISSUER_TITLE,
      scorePercent,
      marksEarned: attempt.marksEarned ?? 0,
      totalMarks: attempt.totalMarks,
      passingScorePercent: program.passingScorePercent,
      issuedAt,
      status: 'valid',
      showScorePublicly: Boolean(options.showScorePublicly),
      templateVersion: CERTIFICATE_TEMPLATE_VERSION,
      examConfigVersion: attempt.examConfigVersion,
      disclaimer: CERT_DISCLAIMER,
      unproctoredNotice: UNPROCTORED_EXAM_NOTICE,
      integritySeal,
      reissuedFromCertificateId: null,
      supersededByCertificateId: null,
      supersededByVerificationId: null,
      revocationReason: null,
      revokedAt: null,
      correctionRequestPending: false,
    };

    const ownerRecord: CertOwnerLockRecord = {
      version: 1,
      uid,
      courseId: canonicalId,
      attemptId: attempt.attemptId,
      certificateId,
      verificationId,
      status: 'valid',
      finalized: false,
      createdAt: issuedAt,
      initialCertificate: cert,
    };

    // Atomic conditional lock: enforces STRICTLY One Account = One Certificate under concurrency
    const claim = await this.backend.setJSON(ownerKey, ownerRecord, { onlyIfNew: true });
    if (!claim.modified) {
      const winnerLock = await this.backend.getJSON<CertOwnerLockRecord>(ownerKey);
      if (!winnerLock) {
        throw new StorageUnavailableError(
          'Unable to reconcile certificate ownership lock. Please retry.',
        );
      }
      const { certificate: winnerCert } = await this.reconcileOwnerLock(
        winnerLock,
        uid,
        canonicalId,
      );
      if (winnerCert.status === 'revoked') {
        throw new Error(
          'A certificate for this account and course was revoked. Duplicate certificate issuance is not permitted.',
        );
      }
      await this.linkCertificateToAttempt(
        uid,
        canonicalId,
        attemptId,
        winnerCert.certificateId,
        winnerCert.verificationId,
      );
      return { certificate: winnerCert, alreadyIssued: true };
    }

    const { certificate } = await this.reconcileOwnerLock(ownerRecord, uid, canonicalId);
    await this.linkCertificateToAttempt(
      uid,
      canonicalId,
      attemptId,
      certificate.certificateId,
      certificate.verificationId,
    );

    await this.appendAuditEvents([
      this.createAuditEvent('certificate_issued', uid, certificate.certificateId, {
        courseId: certificate.courseId,
        verificationId: certificate.verificationId,
        scorePercent: certificate.scorePercent,
        showScorePublicly: certificate.showScorePublicly,
      }),
    ]);

    return { certificate, alreadyIssued: false };
  }

  toStudentCertificateRecord(
    cert: StoredCertificate,
    baseUrl?: string,
  ): StudentCertificateRecord {
    const baseVerificationUrl = buildVerificationUrl(cert.verificationId, baseUrl);
    const sigToken = this.signCredentialToken(cert);
    return {
      certificateId: cert.certificateId,
      verificationId: cert.verificationId,
      courseId: cert.courseId,
      courseTitle: cert.courseTitle,
      recipientName: cert.recipientName,
      issuerName: cert.issuerName,
      issuerSignatory: CERT_ISSUER_SIGNATORY,
      issuerTitle: cert.issuerTitle,
      scorePercent: cert.scorePercent,
      totalMarks: cert.totalMarks,
      marksEarned: cert.marksEarned,
      passingScorePercent: cert.passingScorePercent,
      issuedAt: cert.originalIssuedAt || cert.issuedAt,
      originalIssuedAt: cert.originalIssuedAt || cert.issuedAt,
      reissuedAt: cert.reissuedAt ?? null,
      status: cert.status,
      showScorePublicly: cert.showScorePublicly,
      verificationUrl: baseVerificationUrl,
      signedVerificationUrl: sigToken
        ? `${baseVerificationUrl}?sig=${encodeURIComponent(sigToken)}`
        : null,
      templateVersion: cert.templateVersion,
      examConfigVersion: cert.examConfigVersion,
      disclaimer: cert.disclaimer,
      unproctoredNotice: cert.unproctoredNotice,
      integritySealShort: cert.integritySeal.slice(0, 12).toUpperCase(),
      correctionRequestPending: Boolean(cert.correctionRequestPending),
      reissuedFromCertificateId: cert.reissuedFromCertificateId,
      supersededByCertificateId: cert.supersededByCertificateId,
      revocationReason: cert.revocationReason,
    };
  }

  async listUserCertificates(uid: string): Promise<StoredCertificate[]> {
    // Reconcile primary course ownership first in case multi-key finalization was interrupted
    await this.getAccountCourseCertificate(uid, ML_FOUNDATIONS_COURSE_ID);

    // Also inspect any historical cert-owner locks scoped strictly to this UID
    const ownerPrefix = `cert-owner/${encodeURIComponent(uid)}/`;
    const ownerKeys = await this.backend.list(ownerPrefix).catch(() => []);
    const ownerDiscoveredIds = new Set<string>();
    for (const oKey of ownerKeys) {
      const coursePart = oKey.slice(ownerPrefix.length);
      const owner = await this.backend.getJSON<Partial<CertOwnerLockRecord>>(oKey);
      if (!owner) continue;
      if (typeof owner.certificateId === 'string' && owner.certificateId.trim()) {
        ownerDiscoveredIds.add(owner.certificateId.trim().toUpperCase());
      }
      if (
        coursePart &&
        coursePart !== encodeURIComponent(ML_FOUNDATIONS_COURSE_ID) &&
        owner.uid === uid &&
        owner.initialCertificate
      ) {
        await this.reconcileOwnerLock(
          owner as CertOwnerLockRecord,
          uid,
          owner.courseId || decodeURIComponent(coursePart),
        );
      }
    }

    const index = await this.backend.getJSON<UserCertsIndex>(this.userCertsKey(uid));
    const ids = new Set<string>(index?.certificateIds || []);
    for (const cid of ownerDiscoveredIds) {
      ids.add(cid);
    }
    if (!ids.size) {
      // An interrupted older issuance can leave a link only on the student's exam.
      // Never match on display name/email and never mint credentials during recovery.
      const { attempts } = await this.readLearningSnapshot(uid);
      for (const attempt of attempts) if (attempt.certificateId) ids.add(attempt.certificateId);
    }
    const certs = await Promise.all([...ids].map(cid =>
      this.backend.getJSON<StoredCertificate>(this.certKey(cid))));
    const validOwned = certs.filter(
      (c): c is StoredCertificate => Boolean(c && c.uid === uid && !c.isSample),
    );

    await Promise.all(
      validOwned.map(async (c) => {
        if (typeof c.correctionRequestPending === 'boolean') return;
        const list = await this.backend.getJSON<CorrectionListRecord>(
          this.certCorrectionsKey(c.certificateId),
        );
        c.correctionRequestPending = Boolean(
          list?.requests?.some((r) => r.status === 'pending'),
        );
      }),
    );

    return validOwned.sort((a, b) => Date.parse(b.issuedAt) - Date.parse(a.issuedAt));
  }

  async getUserCertificateById(uid: string, certificateId: string): Promise<StoredCertificate | null> {
    const cleanId = certificateId.trim().toUpperCase();
    let cert = await this.backend.getJSON<StoredCertificate>(this.certKey(cleanId));
    if (!cert) {
      const recovered = await this.getAccountCourseCertificate(uid, ML_FOUNDATIONS_COURSE_ID);
      if (recovered && recovered.certificateId === cleanId) {
        cert = recovered;
      }
    }
    if (!cert) {
      const ownerPrefix = `cert-owner/${encodeURIComponent(uid)}/`;
      const ownerKeys = await this.backend.list(ownerPrefix).catch(() => []);
      for (const oKey of ownerKeys) {
        const owner = await this.backend.getJSON<Partial<CertOwnerLockRecord>>(oKey);
        if (owner && owner.uid === uid && owner.certificateId === cleanId && owner.initialCertificate) {
          const { certificate } = await this.reconcileOwnerLock(
            owner as CertOwnerLockRecord,
            uid,
            owner.courseId || ML_FOUNDATIONS_COURSE_ID,
          );
          if (certificate.certificateId === cleanId) {
            cert = certificate;
            break;
          }
        }
      }
    }
    if (!cert || cert.uid !== uid || cert.isSample) return null;
    return cert;
  }

  async getCertificateByIdAny(certificateId: string): Promise<StoredCertificate | null> {
    const cleanId = certificateId.trim().toUpperCase();
    const cert = await this.backend.getJSON<StoredCertificate>(this.certKey(cleanId));
    if (!cert || cert.isSample) return null;
    return cert;
  }

  /**
   * Scans all durable cert/* and cert-owner/* records and safely repairs missing
   * user-certs/{uid} indexes, verify/{verificationId} lookups, and owner locks.
   * Strictly UID-bound: never mints new credentials and never matches by name/email.
   */
  async reconcileAllHistoricalCertificates(): Promise<{
    scannedCerts: number;
    scannedOwnerLocks: number;
    repairedUserIndexes: number;
    repairedVerifyLinks: number;
    repairedOwnerLocks: number;
    affectedUids: string[];
  }> {
    const [certKeys, ownerKeys] = await Promise.all([
      this.backend.list('cert/').catch(() => [] as string[]),
      this.backend.list('cert-owner/').catch(() => [] as string[]),
    ]);

    let repairedUserIndexes = 0;
    let repairedVerifyLinks = 0;
    let repairedOwnerLocks = 0;
    const affectedUids = new Set<string>();
    const certsByUid = new Map<string, StoredCertificate[]>();

    // First recover any owner lock whose cert/* or user-certs/* write was interrupted
    for (const oKey of ownerKeys) {
      const owner = await this.backend.getJSON<Partial<CertOwnerLockRecord>>(oKey).catch(() => null);
      if (!owner || !owner.uid || !owner.initialCertificate) continue;
      const courseId = owner.courseId || ML_FOUNDATIONS_COURSE_ID;
      const cleanId = owner.initialCertificate.certificateId?.trim().toUpperCase();
      if (!cleanId) continue;
      const existingCert = await this.backend.getJSON<StoredCertificate>(this.certKey(cleanId)).catch(() => null);
      if (!existingCert) {
        await this.reconcileOwnerLock(owner as CertOwnerLockRecord, owner.uid, courseId);
        repairedOwnerLocks += 1;
        affectedUids.add(owner.uid);
      }
    }

    // Re-list cert/ in case owner lock recovery wrote new cert records
    const allCertKeys = Array.from(
      new Set([...certKeys, ...(await this.backend.list('cert/').catch(() => [] as string[]))]),
    );
    for (const key of allCertKeys) {
      const cert = await this.backend.getJSON<StoredCertificate>(key).catch(() => null);
      if (!cert || cert.isSample || !cert.uid || !cert.certificateId) continue;
      const list = certsByUid.get(cert.uid) || [];
      list.push(cert);
      certsByUid.set(cert.uid, list);

      // Ensure verify/{verificationId} lookup exists
      if (cert.verificationId) {
        const vKey = this.verifyKey(cert.verificationId);
        const existingVerify = await this.backend.getJSON<Record<string, unknown>>(vKey).catch(() => null);
        if (!existingVerify) {
          await this.backend.setJSON(vKey, {
            certificateId: cert.certificateId,
            verificationId: cert.verificationId,
            uid: cert.uid,
            courseId: cert.courseId,
            status: cert.status,
          });
          repairedVerifyLinks += 1;
          affectedUids.add(cert.uid);
        }
      }
    }

    // Ensure every certificate holder's user-certs/{uid} index contains all owned certificate IDs
    for (const [uid, owned] of certsByUid.entries()) {
      const indexKey = this.userCertsKey(uid);
      const current = await this.backend.getJSON<UserCertsIndex>(indexKey).catch(() => null);
      const existingIds = new Set(current?.certificateIds || []);
      let missing = false;
      for (const c of owned) {
        if (!existingIds.has(c.certificateId)) {
          existingIds.add(c.certificateId);
          missing = true;
        }
      }
      if (missing) {
        await this.updateWithCas<UserCertsIndex, void>(indexKey, (latest) => {
          const merged = new Set(latest?.certificateIds || []);
          for (const c of owned) merged.add(c.certificateId);
          return {
            next: { uid, certificateIds: Array.from(merged), updatedAt: new Date().toISOString() },
            value: undefined,
            changed: true,
          };
        });
        repairedUserIndexes += 1;
        affectedUids.add(uid);
      }
    }

    return {
      scannedCerts: allCertKeys.length,
      scannedOwnerLocks: ownerKeys.length,
      repairedUserIndexes,
      repairedVerifyLinks,
      repairedOwnerLocks,
      affectedUids: Array.from(affectedUids),
    };
  }

  async updateScoreVisibility(uid: string, certificateId: string, showScorePublicly: boolean) {
    const cleanId = certificateId.trim().toUpperCase();
    const updated = await this.updateWithCas<StoredCertificate, StoredCertificate>(
      this.certKey(cleanId),
      (current) => {
        if (!current || current.uid !== uid || current.isSample) {
          throw new Error('Certificate not found.');
        }
        const next = structuredClone(current);
        next.showScorePublicly = Boolean(showScorePublicly);
        return { next, value: next, changed: true };
      },
    );

    await this.appendAuditEvents([
      this.createAuditEvent('score_visibility_updated', uid, cleanId, {
        showScorePublicly: updated.showScorePublicly,
      }),
    ]);

    return updated;
  }

  /**
   * Backend-only protected lifecycle helper to restore a revoked certificate.
   */
  async restoreCertificate(certificateId: string, reason: string, actor = 'system') {
    const cleanId = certificateId.trim().toUpperCase();
    const current = await this.backend.getJSON<StoredCertificate>(this.certKey(cleanId));
    if (!current) throw new Error('Certificate not found.');
    if (current.status === 'superseded') {
      throw new Error('Superseded certificates cannot be restored because a newer credential already exists.');
    }
    if (current.status !== 'revoked') {
      throw new Error('Only revoked certificates can be restored.');
    }

    const canonicalId = canonicalizeCourseId(current.courseId);
    const owner = await this.backend.getJSON<CertOwnerLockRecord>(
      this.certOwnerKey(current.uid, canonicalId),
    );
    if (owner && owner.certificateId !== cleanId && owner.status === 'valid') {
      throw new Error(
        'Cannot restore this certificate because another valid credential is active for this course.',
      );
    }

    const updated = await this.updateWithCas<StoredCertificate, StoredCertificate>(
      this.certKey(cleanId),
      (cur) => {
        if (!cur) throw new Error('Certificate not found.');
        if (cur.status !== 'revoked') {
          throw new Error('Only revoked certificates can be restored.');
        }
        const next = structuredClone(cur);
        next.status = 'valid';
        next.revocationReason = null;
        next.revokedAt = null;
        return { next, value: next, changed: true };
      },
    );
    await this.updateWithCas<CertOwnerLockRecord, void>(
      this.certOwnerKey(updated.uid, canonicalId),
      (current) => {
        if (!current) {
          return { next: current!, value: undefined, changed: false };
        }
        const next = structuredClone(current);
        next.status = 'valid';
        next.finalized = true;
        return { next, value: undefined, changed: true };
      },
    );

    await this.appendAuditEvents([
      this.createAuditEvent('certificate_restored', updated.uid, cleanId, {
        actor,
        reason: reason.slice(0, 240),
      }),
    ]);

    return updated;
  }

  /**
   * Clears the 24-hour retake cooldown / grants an audited retake exception for a learner.
   */
  async resetExamCooldown(uid: string, courseId: string, reason: string, actor = 'system') {
    const canonicalId = canonicalizeCourseId(courseId);
    const updated = await this.updateWithCas<UserExamsBucket, { resetCount: number }>(
      this.userExamsKey(uid, canonicalId),
      (current) => {
        if (!current || !Array.isArray(current.attempts) || current.attempts.length === 0) {
          return {
            next: current || { version: 1, attempts: [] },
            value: { resetCount: 0 },
            changed: false,
          };
        }
        const bucket = structuredClone(current);
        const shiftMs = 25 * 3600 * 1000;
        let resetCount = 0;
        for (const att of bucket.attempts) {
          if (att.status === 'submitted' || att.status === 'expired_submitted') {
            const startMs = Date.parse(att.startedAt);
            if (Date.now() - startMs < 24 * 3600 * 1000) {
              att.startedAt = new Date(startMs - shiftMs).toISOString();
              resetCount += 1;
            }
          }
        }
        return { next: bucket, value: { resetCount }, changed: resetCount > 0 };
      },
    );

    await this.appendAuditEvents([
      this.createAuditEvent('exam_cooldown_reset', uid, canonicalId, {
        actor,
        reason: reason.slice(0, 240),
        resetCount: updated.resetCount,
      }),
    ]);

    return updated;
  }

  async requestNameCorrection(
    uid: string,
    certificateId: string,
    rawRequestedName: unknown,
    rawReason: unknown,
  ): Promise<StoredCorrectionRequest> {
    const cleanId = certificateId.trim().toUpperCase();
    const cert = await this.backend.getJSON<StoredCertificate>(this.certKey(cleanId));
    if (!cert || cert.uid !== uid || cert.isSample) {
      throw new Error('Certificate not found.');
    }
    if (cert.status !== 'valid') {
      throw new Error('Name corrections can only be requested for currently valid certificates.');
    }
    const check = validateCertificateDisplayName(rawRequestedName);
    if (!check.valid) throw new Error(check.error || 'Invalid requested name.');
    if (check.normalized === cert.recipientName) {
      throw new Error('The requested name matches the name already on this certificate.');
    }
    const reason =
      typeof rawReason === 'string'
        ? rawReason.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 400)
        : '';
    if (reason.length < 5) {
      throw new Error('Please explain the reason for the name correction (min 5 characters).');
    }

    const activeStatuses = new Set(['pending', 'in_review', 'information_required', 'processing']);
    const existingList = await this.backend.getJSON<CorrectionListRecord>(
      this.certCorrectionsKey(cleanId),
    );
    if (existingList?.requests?.some((r) => activeStatuses.has(r.status))) {
      throw new Error('An active name correction request already exists for this certificate.');
    }

    const nowIso = new Date().toISOString();
    const req: StoredCorrectionRequest = {
      requestId: `cor_${crypto.randomBytes(8).toString('hex')}`,
      certificateId: cleanId,
      uid,
      currentName: cert.recipientName,
      requestedName: check.normalized,
      reason,
      status: 'pending',
      createdAt: nowIso,
      timeline: [
        {
          at: nowIso,
          actorRole: 'student',
          action: 'submitted',
          message: `Requested correction from "${cert.recipientName}" to "${check.normalized}".`,
        },
      ],
    };

    await this.updateWithCas<CorrectionListRecord, void>(
      this.certCorrectionsKey(cleanId),
      (current) => {
        const list = current?.requests ? [...current.requests] : [];
        if (list.some((r) => activeStatuses.has(r.status))) {
          throw new Error('An active name correction request already exists for this certificate.');
        }
        list.push(req);
        return { next: { requests: list }, value: undefined, changed: true };
      },
    );

    await this.backend.setJSON(this.correctionKey(req.requestId), req, { onlyIfNew: true });
    await this.updateWithCas<StoredCertificate, void>(this.certKey(cleanId), (current) => {
      if (!current || current.correctionRequestPending) {
        return { next: current!, value: undefined, changed: false };
      }
      const next = structuredClone(current);
      next.correctionRequestPending = true;
      return { next, value: undefined, changed: true };
    });

    await this.appendAuditEvents([
      this.createAuditEvent('correction_requested', uid, cleanId, {
        requestId: req.requestId,
      }),
    ]);
    return req;
  }

  toStudentCorrectionRecord(raw: StoredCorrectionRequest): StudentCorrectionRequestRecord {
    return {
      requestId: raw.requestId,
      certificateId: raw.certificateId,
      currentName: raw.currentName,
      requestedName: raw.requestedName,
      reason: raw.reason,
      status: raw.status,
      createdAt: raw.createdAt,
      reviewedAt: raw.reviewedAt,
      rejectionReason: raw.rejectionReason,
      infoRequestMessage: raw.infoRequestMessage,
      studentReply: raw.studentReply,
      studentRepliedAt: raw.studentRepliedAt,
      newCertificateId: raw.newCertificateId,
      newVerificationId: raw.newVerificationId,
      timeline: raw.timeline,
    };
  }

  async listUserCorrectionRequests(uid: string): Promise<StudentCorrectionRequestRecord[]> {
    const certs = await this.listUserCertificates(uid);
    const out: StoredCorrectionRequest[] = [];
    for (const c of certs) {
      const list = await this.backend.getJSON<CorrectionListRecord>(
        this.certCorrectionsKey(c.certificateId),
      );
      for (const item of list?.requests || []) {
        const latest =
          (await this.backend.getJSON<StoredCorrectionRequest>(this.correctionKey(item.requestId))) ||
          item;
        if (latest.uid === uid) {
          out.push(latest);
        }
      }
    }
    out.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    return out.map((r) => this.toStudentCorrectionRecord(r));
  }

  async replyToCorrectionRequest(
    uid: string,
    requestId: string,
    rawReply: string,
  ): Promise<StudentCorrectionRequestRecord> {
    const reply = rawReply.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 600);
    if (reply.length < 2) {
      throw new Error('Please provide a response message.');
    }
    const updated = await this.updateWithCas<StoredCorrectionRequest, StoredCorrectionRequest>(
      this.correctionKey(requestId),
      (current) => {
        if (!current || current.uid !== uid) {
          throw new Error('Correction request not found.');
        }
        if (current.status !== 'information_required' && current.status !== 'pending') {
          throw new Error(`Cannot reply while request status is ${current.status}.`);
        }
        const nowIso = new Date().toISOString();
        const next = structuredClone(current);
        next.studentReply = reply;
        next.studentRepliedAt = nowIso;
        next.status = 'in_review';
        next.timeline = [
          ...(next.timeline || []),
          { at: nowIso, actorRole: 'student', action: 'student_replied', message: reply },
        ];
        return { next, value: next, changed: true };
      },
    );
    await this.syncCorrectionListItem(updated);
    return this.toStudentCorrectionRecord(updated);
  }

  async withdrawCorrectionRequest(
    uid: string,
    requestId: string,
  ): Promise<StudentCorrectionRequestRecord> {
    const updated = await this.updateWithCas<StoredCorrectionRequest, StoredCorrectionRequest>(
      this.correctionKey(requestId),
      (current) => {
        if (!current || current.uid !== uid) {
          throw new Error('Correction request not found.');
        }
        if (!['pending', 'in_review', 'information_required'].includes(current.status)) {
          throw new Error(`Request cannot be withdrawn while status is ${current.status}.`);
        }
        const nowIso = new Date().toISOString();
        const next = structuredClone(current);
        next.status = 'withdrawn';
        next.reviewedAt = nowIso;
        next.timeline = [
          ...(next.timeline || []),
          { at: nowIso, actorRole: 'student', action: 'withdrawn', message: 'Withdrawn by student.' },
        ];
        return { next, value: next, changed: true };
      },
    );
    await this.syncCorrectionListItem(updated);
    await this.updateWithCas<StoredCertificate, void>(this.certKey(updated.certificateId), (cur) => {
      if (!cur || !cur.correctionRequestPending) {
        return { next: cur!, value: undefined, changed: false };
      }
      const next = structuredClone(cur);
      next.correctionRequestPending = false;
      return { next, value: undefined, changed: true };
    });
    return this.toStudentCorrectionRecord(updated);
  }

  private async syncCorrectionListItem(updated: StoredCorrectionRequest): Promise<void> {
    try {
      await this.updateWithCas<CorrectionListRecord, void>(
        this.certCorrectionsKey(updated.certificateId),
        (current) => {
          const list = current?.requests ? [...current.requests] : [];
          const idx = list.findIndex((r) => r.requestId === updated.requestId);
          if (idx >= 0) list[idx] = updated;
          else list.push(updated);
          return { next: { requests: list }, value: undefined, changed: true };
        },
      );
    } catch {
      // Non-fatal secondary projection update
    }
  }

  /**
   * Backend-only protected lifecycle helper for certificate revocation.
   * Updates both `cert/{certificateId}` and `cert-owner/{uid}/{course}` lock atomically across restarts.
   */
  async revokeCertificate(certificateId: string, reason: string, actor = 'system') {
    const cleanId = certificateId.trim().toUpperCase();
    const updated = await this.updateWithCas<StoredCertificate, StoredCertificate>(
      this.certKey(cleanId),
      (current) => {
        if (!current) throw new Error('Certificate not found.');
        const next = structuredClone(current);
        next.status = 'revoked';
        next.revocationReason = reason.slice(0, 240);
        next.revokedAt = new Date().toISOString();
        return { next, value: next, changed: true };
      },
    );

    const canonicalId = canonicalizeCourseId(updated.courseId);
    await this.updateWithCas<CertOwnerLockRecord, void>(
      this.certOwnerKey(updated.uid, canonicalId),
      (current) => {
        if (!current) {
          return { next: current!, value: undefined, changed: false };
        }
        const next = structuredClone(current);
        next.status = 'revoked';
        next.finalized = true;
        return { next, value: undefined, changed: true };
      },
    );

    await this.appendAuditEvents([
      this.createAuditEvent('certificate_revoked', null, cleanId, {
        actor,
        reason: updated.revocationReason,
      }),
    ]);

    return updated;
  }

  /**
   * Backend-only protected lifecycle helper for reissue/correction.
   */
  async reissueCertificate(oldCertificateId: string, newRecipientName: string, actor = 'system') {
    const oldCleanId = oldCertificateId.trim().toUpperCase();
    const oldCert = await this.backend.getJSON<StoredCertificate>(this.certKey(oldCleanId));
    if (!oldCert) throw new Error('Original certificate not found.');

    const check = validateCertificateDisplayName(newRecipientName);
    if (!check.valid) throw new Error(check.error || 'Invalid replacement name.');

    let certificateId = generateCertificateId();
    while (await this.backend.getJSON(this.certKey(certificateId))) {
      certificateId = generateCertificateId();
    }
    let verificationId = generateVerificationId();
    while (await this.backend.getJSON(this.verifyKey(verificationId))) {
      verificationId = generateVerificationId();
    }

    const originalIssuedAt = oldCert.originalIssuedAt || oldCert.issuedAt;
    const reissuedAt = new Date().toISOString();
    const integritySeal = this.computeIntegritySeal({
      certificateId,
      verificationId,
      recipientName: check.normalized,
      courseId: oldCert.courseId,
      scorePercent: oldCert.scorePercent,
      issuedAt: originalIssuedAt,
    });

    const replacement: StoredCertificate = {
      ...oldCert,
      certificateId,
      verificationId,
      recipientName: check.normalized,
      issuedAt: originalIssuedAt,
      originalIssuedAt,
      reissuedAt,
      status: 'valid',
      integritySeal,
      reissuedFromCertificateId: oldCert.certificateId,
      supersededByCertificateId: null,
      supersededByVerificationId: null,
      revocationReason: null,
      revokedAt: null,
      correctionRequestPending: false,
    };

    await this.backend.setJSON(this.certKey(certificateId), replacement, { onlyIfNew: true });
    await this.backend.setJSON(this.verifyKey(verificationId), {
      certificateId,
      verificationId,
    } satisfies VerifyIndexRecord);

    await this.updateWithCas<StoredCertificate, void>(this.certKey(oldCleanId), (current) => {
      if (!current) throw new Error('Original certificate not found.');
      const next = structuredClone(current);
      next.status = 'superseded';
      next.supersededByCertificateId = certificateId;
      next.supersededByVerificationId = verificationId;
      return { next, value: undefined, changed: true };
    });

    const canonicalId = canonicalizeCourseId(oldCert.courseId);
    await this.updateWithCas<CertOwnerLockRecord, void>(
      this.certOwnerKey(oldCert.uid, canonicalId),
      (current) => {
        const next: CertOwnerLockRecord = current
          ? structuredClone(current)
          : {
              version: 1,
              uid: oldCert.uid,
              courseId: canonicalId,
              attemptId: oldCert.attemptId,
              certificateId,
              verificationId,
              status: 'valid',
              finalized: true,
              createdAt: reissuedAt,
              initialCertificate: replacement,
            };
        next.certificateId = certificateId;
        next.verificationId = verificationId;
        next.status = 'valid';
        next.finalized = true;
        next.initialCertificate = replacement;
        return { next, value: undefined, changed: true };
      },
    );

    await this.updateWithCas<UserCertsIndex, void>(this.userCertsKey(oldCert.uid), (current) => {
      const ids = new Set(current?.certificateIds || []);
      ids.add(oldCleanId);
      ids.add(certificateId);
      return { next: { certificateIds: Array.from(ids) }, value: undefined, changed: true };
    });

    await this.appendAuditEvents([
      this.createAuditEvent('certificate_reissued', oldCert.uid, certificateId, {
        actor,
        reissuedFrom: oldCert.certificateId,
      }),
    ]);

    return replacement;
  }

  /**
   * Idempotent, non-fabricating migration helper for complete legacy v1 snapshots.
   * Only imports complete, authentic records; never fabricates missing records or sample certificates.
   */
  async importLegacySnapshot(
    snapshot: LegacyPersistedShapeV1,
    sourceId = 'legacy-v1-snapshot',
  ): Promise<{
    alreadyMigrated: boolean;
    importedProgress: number;
    importedAttempts: number;
    importedCertificates: number;
    skippedIncomplete: number;
  }> {
    const markerKey = this.migrationKey(sourceId);
    const existingMarker = await this.backend.getJSON<{ migratedAt: string }>(markerKey);
    if (existingMarker) {
      return {
        alreadyMigrated: true,
        importedProgress: 0,
        importedAttempts: 0,
        importedCertificates: 0,
        skippedIncomplete: 0,
      };
    }

    let importedProgress = 0;
    let importedAttempts = 0;
    let importedCertificates = 0;
    let skippedIncomplete = 0;

    for (const [rawKey, prog] of Object.entries(snapshot.progress || {})) {
      const sep = rawKey.indexOf('::');
      if (sep <= 0 || !prog) {
        skippedIncomplete += 1;
        continue;
      }
      const uid = rawKey.slice(0, sep);
      const courseId = canonicalizeCourseId(rawKey.slice(sep + 2));
      const res = await this.backend.setJSON(
        this.progressKey(uid, courseId),
        {
          completedLessonKeys: Array.isArray(prog.completedLessonKeys) ? prog.completedLessonKeys : [],
          completedActivityIds: Array.isArray(prog.completedActivityIds) ? prog.completedActivityIds : [],
          legacyCheckpointSyncedAt: prog.legacyCheckpointSyncedAt ?? null,
          confirmedCertificateName: prog.confirmedCertificateName ?? null,
          nameUpdatedAt: prog.nameUpdatedAt ?? null,
        } satisfies UserCourseProgress,
        { onlyIfNew: true },
      );
      if (res.modified) importedProgress += 1;
    }

    const byUserCourse = new Map<string, { uid: string; courseId: string; list: StoredExamAttempt[] }>();
    for (const att of Object.values(snapshot.attempts || {})) {
      if (!att || typeof att.uid !== 'string' || typeof att.attemptId !== 'string') {
        skippedIncomplete += 1;
        continue;
      }
      const courseId = canonicalizeCourseId(String(att.courseId || ML_FOUNDATIONS_COURSE_ID));
      const mapKey = `${att.uid}::${courseId}`;
      const bucket = byUserCourse.get(mapKey) || { uid: att.uid, courseId, list: [] };
      bucket.list.push(att as unknown as StoredExamAttempt);
      byUserCourse.set(mapKey, bucket);
    }

    for (const entry of byUserCourse.values()) {
      await this.updateWithCas<UserExamsBucket, void>(
        this.userExamsKey(entry.uid, entry.courseId),
        (current) => {
          const existing = current?.attempts || [];
          const seen = new Set(existing.map((a) => a.attemptId));
          const merged = [...existing];
          let changed = false;
          for (const item of entry.list) {
            if (!seen.has(item.attemptId)) {
              merged.push(item);
              seen.add(item.attemptId);
              importedAttempts += 1;
              changed = true;
            }
          }
          return { next: { version: 1, attempts: merged }, value: undefined, changed };
        },
      );
      for (const att of entry.list) {
        await this.backend.setJSON(
          this.attemptRefKey(att.attemptId),
          { uid: entry.uid, courseId: entry.courseId },
          { onlyIfNew: true },
        );
      }
    }

    for (const rawCert of Object.values(snapshot.certificates || {})) {
      if (
        !rawCert ||
        rawCert.isSample ||
        typeof rawCert.certificateId !== 'string' ||
        typeof rawCert.verificationId !== 'string' ||
        typeof rawCert.uid !== 'string' ||
        typeof rawCert.recipientName !== 'string' ||
        typeof rawCert.issuedAt !== 'string'
      ) {
        skippedIncomplete += 1;
        continue;
      }
      const cid = rawCert.certificateId.trim().toUpperCase();
      const vid = rawCert.verificationId.trim().toUpperCase();
      if (vid === SAMPLE_VERIFICATION_ID) {
        skippedIncomplete += 1;
        continue;
      }
      const cert = structuredClone(rawCert) as unknown as StoredCertificate;
      cert.certificateId = cid;
      cert.verificationId = vid;
      const canonicalCourse = canonicalizeCourseId(cert.courseId || ML_FOUNDATIONS_COURSE_ID);

      const certWrite = await this.backend.setJSON(this.certKey(cid), cert, { onlyIfNew: true });
      if (certWrite.modified) importedCertificates += 1;

      await this.backend.setJSON(
        this.verifyKey(vid),
        { certificateId: cid, verificationId: vid } satisfies VerifyIndexRecord,
        { onlyIfNew: true },
      );

      await this.updateWithCas<UserCertsIndex, void>(this.userCertsKey(cert.uid), (current) => {
        const ids = new Set(current?.certificateIds || []);
        if (ids.has(cid)) {
          return { next: current!, value: undefined, changed: false };
        }
        ids.add(cid);
        return { next: { certificateIds: Array.from(ids) }, value: undefined, changed: true };
      });

      if (cert.status === 'valid' || cert.status === 'revoked') {
        await this.backend.setJSON(
          this.certOwnerKey(cert.uid, canonicalCourse),
          {
            version: 1,
            uid: cert.uid,
            courseId: canonicalCourse,
            attemptId: cert.attemptId || '',
            certificateId: cid,
            verificationId: vid,
            status: cert.status === 'revoked' ? 'revoked' : 'valid',
            finalized: true,
            createdAt: cert.issuedAt,
            initialCertificate: cert,
          } satisfies CertOwnerLockRecord,
          { onlyIfNew: true },
        );
      }
    }

    await this.backend.setJSON(
      markerKey,
      {
        migratedAt: new Date().toISOString(),
        importedProgress,
        importedAttempts,
        importedCertificates,
        skippedIncomplete,
      },
      { onlyIfNew: true },
    );

    await this.appendAuditEvents([
      this.createAuditEvent('legacy_snapshot_migrated', null, sourceId, {
        importedProgress,
        importedAttempts,
        importedCertificates,
        skippedIncomplete,
      }),
    ]);

    return {
      alreadyMigrated: false,
      importedProgress,
      importedAttempts,
      importedCertificates,
      skippedIncomplete,
    };
  }

  /**
   * Lightweight in-memory sliding-window rate limiter for public verification lookups.
   */
  checkVerifyRateLimit(clientIp: string, limitPerMinute = 30, nowMs = Date.now()): boolean {
    const key = (clientIp || 'unknown').slice(0, 64);
    const windowMs = 60_000;
    const prev = (this.verifyRateBuckets.get(key) || []).filter((ts) => nowMs - ts < windowMs);
    if (prev.length >= limitPerMinute) {
      this.verifyRateBuckets.set(key, prev);
      return false;
    }
    prev.push(nowMs);
    this.verifyRateBuckets.set(key, prev);
    if (this.verifyRateBuckets.size > 1000) {
      for (const [k, list] of this.verifyRateBuckets.entries()) {
        if (list.length === 0 || nowMs - list[list.length - 1] > windowMs) {
          this.verifyRateBuckets.delete(k);
        }
      }
    }
    return true;
  }

  checkRouteRateLimit(
    scope: string,
    subjectKey: string,
    limitPerMinute = 60,
    nowMs = Date.now(),
  ): boolean {
    const key = `${scope}:${(subjectKey || 'unknown').slice(0, 64)}`;
    const windowMs = 60_000;
    const prev = (this.routeRateBuckets.get(key) || []).filter((ts) => nowMs - ts < windowMs);
    if (prev.length >= limitPerMinute) {
      this.routeRateBuckets.set(key, prev);
      return false;
    }
    prev.push(nowMs);
    this.routeRateBuckets.set(key, prev);
    if (this.routeRateBuckets.size > 2000) {
      for (const [k, list] of this.routeRateBuckets.entries()) {
        if (list.length === 0 || nowMs - list[list.length - 1] > windowMs) {
          this.routeRateBuckets.delete(k);
        }
      }
    }
    return true;
  }

  /**
   * Public exact-ID verification lookup backed authoritatively by Netlify Blobs
   * (`consistency: 'strong'`) with secondary HMAC signature verification.
   * NEVER exposes UID, email, attempt answers, or directory listings.
   */
  async verifyPublicById(
    rawVerificationId: string,
    sigToken?: string,
  ): Promise<PublicVerificationResponse> {
    const cleaned = String(rawVerificationId || '').trim().toUpperCase();
    if (!/^[A-Z0-9-]{6,40}$/.test(cleaned)) {
      return {
        state: 'invalid',
        verified: false,
        message: 'No Learnbit certificate matched that verification ID format.',
      };
    }

    if (cleaned === SAMPLE_VERIFICATION_ID) {
      return {
        state: 'sample',
        verified: false,
        verificationId: SAMPLE_VERIFICATION_ID,
        recipientName: 'Aarav Sharma',
        courseTitle: 'Machine Learning Foundations and Applications',
        issuerName: CERT_ISSUER_NAME,
        passingScorePercent: 80,
        showScorePublicly: false,
        scorePercent: null,
        disclaimer: CERT_DISCLAIMER,
        unproctoredNotice: UNPROCTORED_EXAM_NOTICE,
        message:
          'This is a sample certificate preview used for design and QR testing. It is NOT a valid issued credential.',
      };
    }

    const vIdx = await this.backend.getJSON<VerifyIndexRecord>(this.verifyKey(cleaned));
    const resolvedCertId = vIdx?.certificateId || cleaned;
    const cert = await this.backend.getJSON<StoredCertificate>(this.certKey(resolvedCertId));

    const notFoundInRegistry =
      !cert ||
      cert.isSample ||
      (cert.verificationId.toUpperCase() !== cleaned && cert.certificateId.toUpperCase() !== cleaned);

    if (notFoundInRegistry) {
      // In durable production (`netlify_blobs`) and disk-backed modes (`file`),
      // authoritative registry existence is strictly required across deployments:
      // unrecorded certificates with or without `?sig=` never falsely verify.
      if (this.persistenceMode === 'memory' && sigToken && typeof sigToken === 'string') {
        const decoded = this.verifyCredentialToken(sigToken);
        if (
          decoded &&
          (decoded.verificationId.toUpperCase() === cleaned ||
            decoded.certificateId.toUpperCase() === cleaned)
        ) {
          return {
            state: 'valid',
            verified: true,
            verificationId: decoded.verificationId,
            certificateId: decoded.certificateId,
            recipientName: decoded.recipientName,
            courseTitle: decoded.courseTitle,
            issuerName: decoded.issuerName,
            issuedAt: decoded.issuedAt,
            status: 'valid',
            showScorePublicly: decoded.showScorePublicly,
            scorePercent: decoded.showScorePublicly ? decoded.scorePercent : null,
            passingScorePercent: decoded.passingScorePercent,
            disclaimer: decoded.disclaimer,
            unproctoredNotice: decoded.unproctoredNotice,
            message:
              'This certificate credential signature is cryptographically verified by Learnbit.',
          };
        }
      }
      return {
        state: 'invalid',
        verified: false,
        message:
          'No certificate record was found for this verification ID. Check the ID carefully and try again.',
      };
    }

    const baseFields = {
      verificationId: cert.verificationId,
      certificateId: cert.certificateId,
      recipientName: cert.recipientName,
      courseTitle: cert.courseTitle,
      issuerName: cert.issuerName,
      issuedAt: cert.originalIssuedAt || cert.issuedAt,
      originalIssuedAt: cert.originalIssuedAt || cert.issuedAt,
      reissuedAt: cert.reissuedAt ?? null,
      status: cert.status,
      showScorePublicly: cert.showScorePublicly,
      scorePercent: cert.showScorePublicly ? cert.scorePercent : null,
      passingScorePercent: cert.passingScorePercent,
      disclaimer: cert.disclaimer,
      unproctoredNotice: cert.unproctoredNotice,
    };

    if (cert.status === 'revoked') {
      return {
        ...baseFields,
        state: 'revoked',
        verified: false,
        revocationSummary: cert.revocationReason || 'This certificate has been revoked by Learnbit.',
        message: 'This certificate was revoked and is no longer valid.',
      };
    }

    if (cert.status === 'superseded') {
      return {
        ...baseFields,
        state: 'superseded',
        verified: false,
        supersededByVerificationId: cert.supersededByVerificationId,
        message: 'This certificate has been replaced by a newer reissued version.',
      };
    }

    if (sigToken && typeof sigToken === 'string' && this.hasPersistentSigningSecret) {
      const decoded = this.verifyCredentialToken(sigToken);
      if (
        !decoded ||
        decoded.verificationId.toUpperCase() !== cert.verificationId.toUpperCase() ||
        decoded.certificateId.toUpperCase() !== cert.certificateId.toUpperCase()
      ) {
        return {
          state: 'invalid',
          verified: false,
          message:
            'The credential signature token on this verification link did not match the authentic registry record.',
        };
      }
    }

    return {
      ...baseFields,
      state: 'valid',
      verified: true,
      message: 'This certificate is authentic and valid in the Learnbit verification registry.',
    };
  }

  getAuditLogCount(): number {
    return this.auditCountHint;
  }

  /**
   * Read-only integrity inspection across certificates, ownership locks,
   * verification indexes, per-user certificate indexes, and exam attempt links.
   * Never modifies records, IDs, dates, signatures, ownership, or statuses.
   */
  async reconcileCertificationRecords(options?: {
    dryRun?: boolean;
    sampleLimit?: number;
  }): Promise<CertificationReconciliationReport> {
    const maxItems = Math.max(20, Math.min(2000, options?.sampleLimit ?? 500));

    async function readBounded<T>(keys: string[], reader: (k: string) => Promise<T | null>): Promise<Array<{ key: string; value: T | null }>> {
      const out: Array<{ key: string; value: T | null }> = [];
      for (let i = 0; i < keys.length; i += 10) {
        const chunk = keys.slice(i, i + 10);
        const vals = await Promise.all(chunk.map(async (key) => ({ key, value: await reader(key) })));
        out.push(...vals);
      }
      return out;
    }

    const [certKeys, ownerKeys, verifyKeys, userCertKeys, examKeys, attemptRefKeys] = await Promise.all([
      this.backend.list('cert/'),
      this.backend.list('cert-owner/'),
      this.backend.list('verify/'),
      this.backend.list('user-certs/'),
      this.backend.list('user-exams/'),
      this.backend.list('attempt-ref/'),
    ]);

    const [certRows, ownerRows, verifyRows, userCertRows, examRows] = await Promise.all([
      readBounded(certKeys.slice(0, maxItems), (k) => this.backend.getJSON<StoredCertificate>(k)),
      readBounded(ownerKeys.slice(0, maxItems), (k) => this.backend.getJSON<CertOwnerLockRecord>(k)),
      readBounded(verifyKeys.slice(0, maxItems), (k) => this.backend.getJSON<VerifyIndexRecord>(k)),
      readBounded(userCertKeys.slice(0, maxItems), (k) => this.backend.getJSON<UserCertsIndex>(k)),
      readBounded(examKeys.slice(0, maxItems), (k) => this.backend.getJSON<UserExamsBucket>(k)),
    ]);

    const missingIndexes: CertificationReconciliationReport['missingIndexes'] = [];
    const orphanedRecords: CertificationReconciliationReport['orphanedRecords'] = [];
    const duplicateReferences: CertificationReconciliationReport['duplicateReferences'] = [];
    const brokenVerificationMappings: CertificationReconciliationReport['brokenVerificationMappings'] = [];
    const ownershipConflicts: CertificationReconciliationReport['ownershipConflicts'] = [];
    const statusInconsistencies: CertificationReconciliationReport['statusInconsistencies'] = [];

    const certById = new Map<string, StoredCertificate>();
    const verifyMap = new Map<string, { key: string; rec: VerifyIndexRecord }>();
    const userCertSets = new Map<string, Set<string>>();
    const ownerByUidCourse = new Map<string, { key: string; lock: CertOwnerLockRecord }>();
    const attemptRefSet = new Set(attemptRefKeys);

    for (const row of verifyRows) {
      if (!row.value) continue;
      const vid = row.value.verificationId?.toUpperCase() || row.key.slice('verify/'.length).toUpperCase();
      verifyMap.set(vid, { key: row.key, rec: row.value });
    }

    for (const row of userCertRows) {
      if (!row.value) continue;
      const encodedUid = row.key.slice('user-certs/'.length);
      const uid = decodeURIComponent(encodedUid);
      const rawIds = Array.isArray(row.value.certificateIds) ? row.value.certificateIds : [];
      const unique = new Set<string>();
      for (const id of rawIds) {
        const clean = id.trim().toUpperCase();
        if (unique.has(clean)) {
          duplicateReferences.push({
            key: row.key,
            detail: `Duplicate certificateId "${clean}" inside user-certs index for ${uid}.`,
          });
        }
        unique.add(clean);
      }
      userCertSets.set(uid, unique);
    }

    for (const row of ownerRows) {
      if (!row.value) continue;
      const keyUid = decodeURIComponent(row.key.split('/')[1] || '');
      const ownerUid = row.value.uid || keyUid;
      if (!ownerUid) continue;
      const canonical = canonicalizeCourseId(row.value.courseId || ML_FOUNDATIONS_COURSE_ID);
      ownerByUidCourse.set(`${ownerUid}::${canonical}`, { key: row.key, lock: row.value });
    }

    const certsByVerificationId = new Map<string, string[]>();
    for (const row of certRows) {
      const cert = row.value;
      if (!cert || cert.isSample) continue;
      const cid = cert.certificateId.toUpperCase();
      certById.set(cid, cert);

      const vid = cert.verificationId.toUpperCase();
      const vidList = certsByVerificationId.get(vid) || [];
      vidList.push(cid);
      certsByVerificationId.set(vid, vidList);

      // 1. Check verify index
      const vEntry = verifyMap.get(vid);
      if (!vEntry) {
        missingIndexes.push({
          type: 'verify',
          certificateId: cid,
          verificationId: vid,
          uid: cert.uid,
          detail: `Missing verify/${vid} index pointing to ${cid}.`,
        });
      } else if (vEntry.rec.certificateId.toUpperCase() !== cid) {
        brokenVerificationMappings.push({
          verificationId: vid,
          expectedCertificateId: cid,
          actualCertificateId: vEntry.rec.certificateId,
          detail: `verify/${vid} points to ${vEntry.rec.certificateId} instead of ${cid}.`,
        });
      }

      // 2. Check user-certs index
      const uidCertSet = userCertSets.get(cert.uid);
      if (!uidCertSet || !uidCertSet.has(cid)) {
        missingIndexes.push({
          type: 'user_certs',
          certificateId: cid,
          uid: cert.uid,
          detail: `Certificate ${cid} is missing from user-certs/${cert.uid}.`,
        });
      }

      // 3. Check cert-owner lock for active/revoked credentials
      const canonicalCourse = canonicalizeCourseId(cert.courseId || ML_FOUNDATIONS_COURSE_ID);
      const lockEntry = ownerByUidCourse.get(`${cert.uid}::${canonicalCourse}`);
      if (cert.status === 'valid' || cert.status === 'revoked') {
        if (!lockEntry) {
          missingIndexes.push({
            type: 'owner_lock',
            certificateId: cid,
            uid: cert.uid,
            detail: `Missing cert-owner/${cert.uid}/${canonicalCourse} lock for ${cert.status} certificate ${cid}.`,
          });
        } else if (lockEntry.lock.certificateId.toUpperCase() !== cid) {
          ownershipConflicts.push({
            uid: cert.uid,
            courseId: canonicalCourse,
            lockCertificateId: lockEntry.lock.certificateId,
            conflictingCertificateId: cid,
            detail: `Ownership lock references ${lockEntry.lock.certificateId}, but ${cid} is also marked ${cert.status} for the same UID & course.`,
          });
        } else if (lockEntry.lock.status !== cert.status) {
          statusInconsistencies.push({
            certificateId: cid,
            detail: `Certificate ${cid} has status "${cert.status}", whereas cert-owner lock has "${lockEntry.lock.status}".`,
          });
        }
      }

      // 4. Superseded invariants
      if (cert.status === 'superseded' && !cert.supersededByCertificateId) {
        statusInconsistencies.push({
          certificateId: cid,
          detail: `Certificate ${cid} is marked superseded but supersededByCertificateId is null.`,
        });
      } else if (cert.status !== 'superseded' && cert.supersededByCertificateId) {
        statusInconsistencies.push({
          certificateId: cid,
          detail: `Certificate ${cid} has supersededByCertificateId=${cert.supersededByCertificateId} while status is "${cert.status}".`,
        });
      }
    }

    for (const [vid, cids] of certsByVerificationId.entries()) {
      if (cids.length > 1) {
        duplicateReferences.push({
          key: `verify/${vid}`,
          detail: `Verification ID ${vid} appears on multiple certificates: ${cids.join(', ')}.`,
        });
      }
    }

    // Check orphaned verify indexes
    for (const [vid, entry] of verifyMap.entries()) {
      const targetCid = entry.rec.certificateId?.toUpperCase();
      if (!targetCid || (!certById.has(targetCid) && !(await this.backend.getJSON(this.certKey(targetCid))))) {
        orphanedRecords.push({
          type: 'verify',
          key: entry.key,
          detail: `verify/${vid} points to missing certificate ${targetCid || '(empty)'}.`,
        });
      }
    }

    // Check orphaned owner locks
    for (const entry of ownerRows) {
      if (!entry.value) continue;
      const cid = entry.value.certificateId?.toUpperCase();
      if (!cid || (!certById.has(cid) && !(await this.backend.getJSON(this.certKey(cid))))) {
        orphanedRecords.push({
          type: 'owner_lock',
          key: entry.key,
          detail: `Owner lock ${entry.key} references missing certificate ${cid || '(empty)'}.`,
        });
      }
    }

    // Check orphaned user-certs entries
    for (const [uid, cids] of userCertSets.entries()) {
      for (const cid of cids) {
        if (!certById.has(cid) && !(await this.backend.getJSON(this.certKey(cid)))) {
          orphanedRecords.push({
            type: 'user_cert_entry',
            key: `user-certs/${uid}`,
            detail: `user-certs/${uid} references missing certificate ${cid}.`,
          });
        }
      }
    }

    // Check missing attempt-ref for exam buckets
    for (const row of examRows) {
      if (!row.value || !Array.isArray(row.value.attempts)) continue;
      for (const att of row.value.attempts) {
        const refKey = this.attemptRefKey(att.attemptId);
        if (!attemptRefSet.has(refKey)) {
          missingIndexes.push({
            type: 'attempt_ref',
            attemptId: att.attemptId,
            uid: att.uid,
            certificateId: att.certificateId || undefined,
            detail: `Exam attempt ${att.attemptId} for ${att.uid} is missing ${refKey}.`,
          });
        }
      }
    }

    const totalFindings =
      missingIndexes.length +
      orphanedRecords.length +
      duplicateReferences.length +
      brokenVerificationMappings.length +
      ownershipConflicts.length +
      statusInconsistencies.length;

    return {
      dryRun: true,
      generatedAt: new Date().toISOString(),
      storagePersistenceMode: this.persistenceMode,
      checkedCounts: {
        certificates: certById.size,
        ownerLocks: ownerRows.filter((r) => Boolean(r.value)).length,
        verifyIndexes: verifyMap.size,
        userCertIndexes: userCertSets.size,
        examBuckets: examRows.filter((r) => Boolean(r.value)).length,
        attemptRefs: attemptRefKeys.length,
      },
      missingIndexes,
      orphanedRecords,
      duplicateReferences,
      brokenVerificationMappings,
      ownershipConflicts,
      statusInconsistencies,
      summary: {
        healthy: totalFindings === 0,
        totalFindings,
      },
    };
  }
}

export const defaultCertStore = new CertificationStore();
