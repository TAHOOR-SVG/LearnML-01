import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  CertificateStatus,
  EligibilityCheckResponse,
  EligibilityReasonCode,
  ExamHistoryEntry,
  PublicVerificationResponse,
  StudentCertificateRecord,
} from '../shared/certificationTypes';
import {
  ATTEMPT_WINDOW_24H_MS,
  CERT_DISCLAIMER,
  CERT_ISSUER_NAME,
  CERT_ISSUER_SIGNATORY,
  CERT_ISSUER_TITLE,
  CERTIFICATE_TEMPLATE_VERSION,
  MAX_ATTEMPTS_PER_24H,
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
  isSample?: boolean;
}

export interface StoredCorrectionRequest {
  requestId: string;
  certificateId: string;
  uid: string;
  currentName: string;
  requestedName: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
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
    | 'certificate_reissued';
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

interface PersistedShape {
  version: 1;
  progress: Record<string, UserCourseProgress>;
  attempts: Record<string, StoredExamAttempt>;
  certificates: Record<string, StoredCertificate>;
  correctionRequests: StoredCorrectionRequest[];
  auditLogs: CertificateAuditEvent[];
}

export const SAMPLE_VERIFICATION_ID = 'VRF-SAMPLE-PREVIEW-01';
const DEFAULT_STORE_FILE = path.resolve(process.cwd(), '.learnml-cert-store.json');
const SERVERLESS_TMP_STORE_FILE = path.join('/tmp', 'learnml-cert-store.json');

function resolveDefaultFilePath(): string {
  if (process.env.NETLIFY === 'true' || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return SERVERLESS_TMP_STORE_FILE;
  }
  return DEFAULT_STORE_FILE;
}

export class CertificationStore {
  private progress = new Map<string, UserCourseProgress>();
  private attempts = new Map<string, StoredExamAttempt>();
  private certificates = new Map<string, StoredCertificate>();
  private certByVerificationId = new Map<string, string>();
  private correctionRequests: StoredCorrectionRequest[] = [];
  private auditLogs: CertificateAuditEvent[] = [];
  private verifyRateBuckets = new Map<string, number[]>();
  private routeRateBuckets = new Map<string, number[]>();
  private filePath: string | null;
  private persistenceMode: 'file' | 'ephemeral_tmp' | 'memory' = 'memory';
  private lock: Promise<void> = Promise.resolve();
  private signingSecret: string;
  private hasPersistentSigningSecret: boolean;

  constructor(options?: { filePath?: string | null; signingSecret?: string }) {
    this.filePath =
      options && 'filePath' in options ? options.filePath ?? null : resolveDefaultFilePath();
    const configuredSecret = (options?.signingSecret || process.env.CERT_SIGNING_SECRET || '').trim();
    this.hasPersistentSigningSecret = configuredSecret.length >= 16;
    this.signingSecret = this.hasPersistentSigningSecret
      ? configuredSecret
      : crypto.randomBytes(32).toString('hex');

    this.loadFromDisk();
  }

  getPersistenceMode(): 'file' | 'ephemeral_tmp' | 'memory' {
    return this.persistenceMode;
  }

  hasConfiguredSigningSecret(): boolean {
    return this.hasPersistentSigningSecret;
  }

  private progressKey(uid: string, courseId: string): string {
    return `${uid}::${canonicalizeCourseId(courseId)}`;
  }

  private loadFromDisk() {
    if (!this.filePath) {
      this.persistenceMode = 'memory';
      return;
    }
    try {
      const dir = path.dirname(this.filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf8');
        const parsed = JSON.parse(raw) as PersistedShape;
        if (parsed && parsed.version === 1) {
          for (const [k, v] of Object.entries(parsed.progress || {})) {
            this.progress.set(k, v);
          }
          for (const [k, v] of Object.entries(parsed.attempts || {})) {
            this.attempts.set(k, v);
          }
          for (const [k, v] of Object.entries(parsed.certificates || {})) {
            this.certificates.set(k, v);
            this.certByVerificationId.set(v.verificationId.toUpperCase(), v.certificateId);
          }
          this.correctionRequests = Array.isArray(parsed.correctionRequests)
            ? parsed.correctionRequests
            : [];
          this.auditLogs = Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [];
        }
      }
      this.persistenceMode =
        this.filePath === SERVERLESS_TMP_STORE_FILE ? 'ephemeral_tmp' : 'file';
    } catch {
      this.persistenceMode = 'memory';
    }
  }

  private persistToDisk() {
    if (!this.filePath || (this.persistenceMode !== 'file' && this.persistenceMode !== 'ephemeral_tmp')) {
      return;
    }
    try {
      const shape: PersistedShape = {
        version: 1,
        progress: Object.fromEntries(this.progress.entries()),
        attempts: Object.fromEntries(this.attempts.entries()),
        certificates: Object.fromEntries(this.certificates.entries()),
        correctionRequests: this.correctionRequests,
        auditLogs: this.auditLogs.slice(-2000),
      };
      const tmp = `${this.filePath}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(shape), { encoding: 'utf8', mode: 0o600 });
      fs.renameSync(tmp, this.filePath);
    } catch {
      this.persistenceMode = 'memory';
    }
  }

  private async serialized<T>(fn: () => Promise<T> | T): Promise<T> {
    let release!: () => void;
    const prev = this.lock;
    this.lock = new Promise<void>((resolve) => {
      release = resolve;
    });
    await prev;
    try {
      return await fn();
    } finally {
      release();
    }
  }

  private logAudit(
    action: CertificateAuditEvent['action'],
    uid: string | null,
    entityId: string,
    details: Record<string, string | number | boolean | null>,
  ) {
    const evt: CertificateAuditEvent = {
      eventId: `evt_${crypto.randomBytes(8).toString('hex')}`,
      timestamp: new Date().toISOString(),
      action,
      uid,
      entityId,
      details,
    };
    this.auditLogs.push(evt);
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
      const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as Record<string, unknown>;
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

  private getOrCreateProgress(uid: string, courseId: string): UserCourseProgress {
    const key = this.progressKey(uid, courseId);
    let rec = this.progress.get(key);
    if (!rec) {
      rec = {
        completedLessonKeys: [],
        completedActivityIds: [],
        legacyCheckpointSyncedAt: null,
        confirmedCertificateName: null,
        nameUpdatedAt: null,
      };
      this.progress.set(key, rec);
    }
    return rec;
  }

  private expireOverdueAttemptsForUser(uid: string, nowMs = Date.now()): boolean {
    let mutated = false;
    for (const attempt of this.attempts.values()) {
      if (attempt.uid === uid && isAttemptExpired(attempt, nowMs)) {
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
        this.logAudit('exam_expired_submitted', uid, attempt.attemptId, {
          scorePercent: outcome.scorePercent,
          passed: outcome.passed,
        });
        mutated = true;
      }
    }
    if (mutated) this.persistToDisk();
    return mutated;
  }

  /**
   * Synchronous fast check used by unit tests and Ask Bitty tutor endpoints
   * to block AI help while an authenticated student has an active formal examination.
   */
  isExamActiveForUser(uid: string | null | undefined, nowMs = Date.now()): boolean {
    if (!uid) return false;
    this.expireOverdueAttemptsForUser(uid, nowMs);
    for (const attempt of this.attempts.values()) {
      if (attempt.uid === uid && attempt.status === 'in_progress') {
        return true;
      }
    }
    return false;
  }

  async isExamActiveForUserAsync(uid: string | null | undefined, nowMs = Date.now()): Promise<boolean> {
    if (!uid) return false;
    return this.serialized(() => this.isExamActiveForUser(uid, nowMs));
  }

  async deleteUserData(uid: string): Promise<void> {
    return this.serialized(() => {
      for (const [key] of this.progress.entries()) {
        if (key.startsWith(`${uid}::`)) {
          this.progress.delete(key);
        }
      }
      for (const [attemptId, attempt] of this.attempts.entries()) {
        if (attempt.uid === uid) {
          this.attempts.delete(attemptId);
        }
      }
      this.persistToDisk();
    });
  }

  async recordLessonCompletion(
    uid: string,
    courseId: string,
    lessonKeys: string[],
    source: 'event' | 'legacy_checkpoint' = 'event',
  ) {
    return this.serialized(() => {
      const program = getProgramById(courseId);
      if (!program) throw new Error('Unknown certification programme.');
      const canonicalId = program.courseId;

      const allowed = new Set(program.requiredLessonKeys);
      const rec = this.getOrCreateProgress(uid, canonicalId);
      const current = new Set(rec.completedLessonKeys);
      let added = 0;

      for (const raw of lessonKeys.slice(0, 300)) {
        if (typeof raw !== 'string') continue;
        const normalized = normalizeLessonKey(raw);
        if (allowed.has(normalized) && !current.has(normalized)) {
          current.add(normalized);
          added += 1;
        }
      }

      rec.completedLessonKeys = Array.from(current).sort();
      if (source === 'legacy_checkpoint') {
        rec.legacyCheckpointSyncedAt = new Date().toISOString();
        this.logAudit('legacy_checkpoint_synced', uid, canonicalId, {
          addedCount: added,
          totalCompleted: rec.completedLessonKeys.length,
        });
      } else if (added > 0) {
        this.logAudit('lesson_completed', uid, canonicalId, {
          addedCount: added,
          totalCompleted: rec.completedLessonKeys.length,
        });
      }
      this.persistToDisk();
      return {
        added,
        completedLessonsCount: rec.completedLessonKeys.length,
        requiredLessonsCount: program.requiredLessonKeys.length,
      };
    });
  }

  async recordActivityCompletion(uid: string, courseId: string, activityIds: string[]) {
    return this.serialized(() => {
      const program = getProgramById(courseId);
      if (!program) throw new Error('Unknown certification programme.');
      const canonicalId = program.courseId;

      const allowed = new Set(program.mandatoryActivities.map((a) => a.id));
      const rec = this.getOrCreateProgress(uid, canonicalId);
      const current = new Set(rec.completedActivityIds);
      let added = 0;

      for (const raw of activityIds.slice(0, 20)) {
        if (typeof raw !== 'string') continue;
        const clean = raw.trim();
        if (allowed.has(clean) && !current.has(clean)) {
          current.add(clean);
          added += 1;
        }
      }

      rec.completedActivityIds = Array.from(current).sort();
      if (added > 0) {
        this.logAudit('activity_completed', uid, canonicalId, {
          addedCount: added,
          totalActivities: rec.completedActivityIds.length,
        });
        this.persistToDisk();
      }
      return {
        added,
        completedActivityIds: [...rec.completedActivityIds],
      };
    });
  }

  async confirmCertificateName(uid: string, courseId: string, rawName: unknown) {
    return this.serialized(() => {
      const program = getProgramById(courseId);
      if (!program) throw new Error('Unknown certification programme.');
      const canonicalId = program.courseId;

      const check = validateCertificateDisplayName(rawName);
      if (!check.valid) {
        throw new Error(check.error || 'Invalid certificate name.');
      }
      const rec = this.getOrCreateProgress(uid, canonicalId);
      rec.confirmedCertificateName = check.normalized;
      rec.nameUpdatedAt = new Date().toISOString();
      this.logAudit('name_confirmed', uid, canonicalId, {
        nameLength: check.normalized.length,
      });
      this.persistToDisk();
      return {
        confirmedCertificateName: check.normalized,
        updatedAt: rec.nameUpdatedAt,
      };
    });
  }

  private computeEligibilitySync(
    uid: string,
    emailVerified: boolean,
    courseId: string,
    nowMs = Date.now(),
  ): EligibilityCheckResponse {
    const program = getProgramById(courseId);
    if (!program) throw new Error('Unknown certification programme.');
    const canonicalId = program.courseId;

    this.expireOverdueAttemptsForUser(uid, nowMs);

    const rec = this.getOrCreateProgress(uid, canonicalId);
    const completedSet = new Set(rec.completedLessonKeys);
    const missingLessonIds = program.requiredLessonKeys.filter((k) => !completedSet.has(k));
    const requiredLessonsCount = program.requiredLessonKeys.length;
    const completedLessonsCount = requiredLessonsCount - missingLessonIds.length;
    const lessonCompletionPercent =
      requiredLessonsCount > 0
        ? Math.round((completedLessonsCount / requiredLessonsCount) * 1000) / 10
        : 0;

    const requiredActivityIds = program.mandatoryActivities.map((a) => a.id);

    const userAttempts = Array.from(this.attempts.values())
      .filter((a) => a.uid === uid && canonicalizeCourseId(a.courseId) === canonicalId)
      .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));

    const activeAttempt = userAttempts.find((a) => a.status === 'in_progress') || null;
    const bestPassed =
      userAttempts
        .filter((a) => a.passed === true)
        .sort((a, b) => (b.scorePercent ?? 0) - (a.scorePercent ?? 0))[0] || null;
    const bestScorePercent = userAttempts.reduce<number | null>((best, a) => {
      if (typeof a.scorePercent !== 'number') return best;
      return best === null || a.scorePercent > best ? a.scorePercent : best;
    }, null);

    const accountCourseCerts = Array.from(this.certificates.values())
      .filter((c) => c.uid === uid && canonicalizeCourseId(c.courseId) === canonicalId && !c.isSample)
      .sort((a, b) => Date.parse(b.issuedAt) - Date.parse(a.issuedAt));
    const validCert = accountCourseCerts.find((c) => c.status === 'valid') || null;
    const revokedCert = !validCert
      ? accountCourseCerts.find((c) => c.status === 'revoked') || null
      : null;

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
    return this.serialized(() => this.computeEligibilitySync(uid, emailVerified, courseId, nowMs));
  }

  async startExamAttempt(
    uid: string,
    emailVerified: boolean,
    courseId: string,
    honourPledgeAccepted: boolean,
    nowMs = Date.now(),
    confirmedName?: string,
  ): Promise<{ attempt: StoredExamAttempt; resumed: boolean }> {
    return this.serialized(() => {
      if (!honourPledgeAccepted) {
        throw new Error('Please accept the student honour pledge before starting.');
      }
      const eligibility = this.computeEligibilitySync(uid, emailVerified, courseId, nowMs);
      if (eligibility.activeAttemptId) {
        const existing = this.attempts.get(eligibility.activeAttemptId);
        if (existing) return { attempt: existing, resumed: true };
      }
      if (!eligibility.eligible || eligibility.reasonCode !== 'eligible') {
        throw new Error(eligibility.statusMessage);
      }
      const program = getProgramById(courseId)!;
      const progRec = this.getOrCreateProgress(uid, program.courseId);

      let snapshotName: string | null = progRec.confirmedCertificateName;
      let snapshotAt: string | null = progRec.nameUpdatedAt;
      if (typeof confirmedName === 'string' && confirmedName.trim().length > 0) {
        const check = validateCertificateDisplayName(confirmedName);
        if (!check.valid) {
          throw new Error(check.error || 'Please enter a valid full name for your certificate.');
        }
        snapshotName = check.normalized;
        snapshotAt = new Date(nowMs).toISOString();
        progRec.confirmedCertificateName = snapshotName;
        progRec.nameUpdatedAt = snapshotAt;
        this.logAudit('name_confirmed', uid, program.courseId, {
          nameLength: snapshotName.length,
          source: 'pre_exam_confirmation',
        });
      }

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

      this.attempts.set(attemptId, attempt);
      this.logAudit('exam_started', uid, attemptId, {
        courseId: program.courseId,
        totalQuestions: assignments.length,
        expiresAt,
        hasConfirmedName: Boolean(snapshotName),
      });
      this.persistToDisk();
      return { attempt, resumed: false };
    });
  }

  async getActiveAttempt(uid: string, courseId: string, nowMs = Date.now()) {
    return this.serialized(() => {
      const canonicalId = canonicalizeCourseId(courseId);
      this.expireOverdueAttemptsForUser(uid, nowMs);
      const active = Array.from(this.attempts.values()).find(
        (a) =>
          a.uid === uid &&
          canonicalizeCourseId(a.courseId) === canonicalId &&
          a.status === 'in_progress',
      );
      return active ?? null;
    });
  }

  async saveAnswer(
    uid: string,
    attemptId: string,
    questionId: string,
    selectedIndex: number | null,
    flagged?: boolean,
    nowMs = Date.now(),
  ): Promise<{ saved: boolean; expired: boolean; attempt: StoredExamAttempt }> {
    return this.serialized(() => {
      this.expireOverdueAttemptsForUser(uid, nowMs);
      const attempt = this.attempts.get(attemptId);
      if (!attempt || attempt.uid !== uid) {
        throw new Error('Examination attempt not found.');
      }
      if (attempt.status !== 'in_progress') {
        return { saved: false, expired: attempt.status === 'expired_submitted', attempt };
      }
      const validQ = attempt.assignments.some((a) => a.questionId === questionId);
      if (!validQ) {
        throw new Error('Question does not belong to this examination attempt.');
      }
      if (selectedIndex === null) {
        delete attempt.answers[questionId];
      } else if (Number.isInteger(selectedIndex) && selectedIndex >= 0 && selectedIndex <= 3) {
        attempt.answers[questionId] = selectedIndex;
      } else {
        throw new Error('Invalid option selection.');
      }
      if (typeof flagged === 'boolean') {
        const flags = new Set(attempt.flaggedIds);
        if (flagged) flags.add(questionId);
        else flags.delete(questionId);
        attempt.flaggedIds = Array.from(flags);
      }
      this.persistToDisk();
      return { saved: true, expired: false, attempt };
    });
  }

  async submitAttempt(
    uid: string,
    attemptId: string,
    nowMs = Date.now(),
  ): Promise<{ attempt: StoredExamAttempt; alreadySubmitted: boolean }> {
    return this.serialized(() => {
      const attempt = this.attempts.get(attemptId);
      if (!attempt || attempt.uid !== uid) {
        throw new Error('Examination attempt not found.');
      }
      if (attempt.status !== 'in_progress') {
        return { attempt, alreadySubmitted: true };
      }
      const expired = nowMs >= Date.parse(attempt.expiresAt);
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

      this.logAudit(expired ? 'exam_expired_submitted' : 'exam_submitted', uid, attemptId, {
        scorePercent: outcome.scorePercent,
        marksEarned: outcome.marksEarned,
        passed: outcome.passed,
      });
      this.persistToDisk();
      return { attempt, alreadySubmitted: false };
    });
  }

  async getAttemptResult(uid: string, attemptId: string, nowMs = Date.now()) {
    return this.serialized(() => {
      this.expireOverdueAttemptsForUser(uid, nowMs);
      const attempt = this.attempts.get(attemptId);
      if (!attempt || attempt.uid !== uid) return null;
      if (attempt.status === 'in_progress') return null;
      return attempt;
    });
  }

  async getExamHistory(uid: string, courseId?: string): Promise<ExamHistoryEntry[]> {
    return this.serialized(() => {
      const canonicalId = courseId ? canonicalizeCourseId(courseId) : undefined;
      this.expireOverdueAttemptsForUser(uid);
      return Array.from(this.attempts.values())
        .filter((a) => a.uid === uid && (!canonicalId || canonicalizeCourseId(a.courseId) === canonicalId))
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
    });
  }

  async issueCertificateForAttempt(
    uid: string,
    _emailVerified: boolean,
    attemptId: string,
    options: { showScorePublicly?: boolean; confirmedName?: string; baseUrl?: string } = {},
  ): Promise<{ certificate: StoredCertificate; alreadyIssued: boolean }> {
    return this.serialized(() => {
      const attempt = this.attempts.get(attemptId);
      if (!attempt || attempt.uid !== uid) {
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

      // Strict One Account = One Certificate policy across ALL attempts & course aliases
      const accountCourseCerts = Array.from(this.certificates.values())
        .filter((c) => c.uid === uid && canonicalizeCourseId(c.courseId) === canonicalId && !c.isSample)
        .sort((a, b) => Date.parse(b.issuedAt) - Date.parse(a.issuedAt));
      const existingValid = accountCourseCerts.find((c) => c.status === 'valid') || null;
      if (existingValid) {
        attempt.certificateId = existingValid.certificateId;
        attempt.verificationId = existingValid.verificationId;
        return { certificate: existingValid, alreadyIssued: true };
      }
      const existingRevoked = accountCourseCerts.find((c) => c.status === 'revoked') || null;
      if (existingRevoked) {
        throw new Error(
          'A certificate for this account and course was revoked. Duplicate certificate issuance is not permitted.',
        );
      }

      if (attempt.certificateId) {
        const existing = this.certificates.get(attempt.certificateId);
        if (existing) return { certificate: existing, alreadyIssued: true };
      }

      const progRec = this.getOrCreateProgress(uid, canonicalId);
      // Immutable pre-exam snapshot strictly takes precedence over post-exam edits
      const nameSource =
        attempt.confirmedCertificateName ??
        options.confirmedName ??
        progRec.confirmedCertificateName;
      const nameCheck = validateCertificateDisplayName(nameSource);
      if (!nameCheck.valid) {
        throw new Error(nameCheck.error || 'Confirm your full certificate name first.');
      }

      if (!attempt.confirmedCertificateName) {
        attempt.confirmedCertificateName = nameCheck.normalized;
        attempt.nameConfirmedAt = new Date().toISOString();
      }
      progRec.confirmedCertificateName = nameCheck.normalized;
      progRec.nameUpdatedAt = new Date().toISOString();

      let certificateId = generateCertificateId();
      while (this.certificates.has(certificateId)) {
        certificateId = generateCertificateId();
      }
      let verificationId = generateVerificationId();
      while (this.certByVerificationId.has(verificationId.toUpperCase())) {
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
      };

      this.certificates.set(certificateId, cert);
      this.certByVerificationId.set(verificationId.toUpperCase(), certificateId);
      attempt.certificateId = certificateId;
      attempt.verificationId = verificationId;

      this.logAudit('certificate_issued', uid, certificateId, {
        courseId: cert.courseId,
        verificationId,
        scorePercent,
        showScorePublicly: cert.showScorePublicly,
      });
      this.persistToDisk();
      return { certificate: cert, alreadyIssued: false };
    });
  }

  toStudentCertificateRecord(
    cert: StoredCertificate,
    baseUrl?: string,
  ): StudentCertificateRecord {
    const correctionPending = this.correctionRequests.some(
      (r) => r.certificateId === cert.certificateId && r.status === 'pending',
    );
    const baseVerificationUrl = buildVerificationUrl(cert.verificationId, baseUrl);
    const sigToken = this.signCredentialToken(cert);
    return {
      certificateId: cert.certificateId,
      verificationId: cert.verificationId,
      courseId: cert.courseId,
      courseTitle: cert.courseTitle,
      recipientName: cert.recipientName,
      issuerName: cert.issuerName,
      issuerSignatory: cert.issuerSignatory,
      issuerTitle: cert.issuerTitle,
      scorePercent: cert.scorePercent,
      totalMarks: cert.totalMarks,
      marksEarned: cert.marksEarned,
      passingScorePercent: cert.passingScorePercent,
      issuedAt: cert.issuedAt,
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
      correctionRequestPending: correctionPending,
      reissuedFromCertificateId: cert.reissuedFromCertificateId,
      supersededByCertificateId: cert.supersededByCertificateId,
      revocationReason: cert.revocationReason,
    };
  }

  async listUserCertificates(uid: string): Promise<StoredCertificate[]> {
    return this.serialized(() => {
      return Array.from(this.certificates.values())
        .filter((c) => c.uid === uid && !c.isSample)
        .sort((a, b) => Date.parse(b.issuedAt) - Date.parse(a.issuedAt));
    });
  }

  async getUserCertificateById(uid: string, certificateId: string): Promise<StoredCertificate | null> {
    return this.serialized(() => {
      const cert = this.certificates.get(certificateId);
      if (!cert || cert.uid !== uid || cert.isSample) return null;
      return cert;
    });
  }

  async updateScoreVisibility(uid: string, certificateId: string, showScorePublicly: boolean) {
    return this.serialized(() => {
      const cert = this.certificates.get(certificateId);
      if (!cert || cert.uid !== uid || cert.isSample) {
        throw new Error('Certificate not found.');
      }
      cert.showScorePublicly = Boolean(showScorePublicly);
      this.logAudit('score_visibility_updated', uid, certificateId, {
        showScorePublicly: cert.showScorePublicly,
      });
      this.persistToDisk();
      return cert;
    });
  }

  async requestNameCorrection(
    uid: string,
    certificateId: string,
    rawRequestedName: unknown,
    rawReason: unknown,
  ) {
    return this.serialized(() => {
      const cert = this.certificates.get(certificateId);
      if (!cert || cert.uid !== uid || cert.isSample) {
        throw new Error('Certificate not found.');
      }
      const check = validateCertificateDisplayName(rawRequestedName);
      if (!check.valid) throw new Error(check.error || 'Invalid requested name.');
      const reason =
        typeof rawReason === 'string'
          ? rawReason.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 400)
          : '';
      if (reason.length < 5) {
        throw new Error('Please explain the reason for the name correction (min 5 characters).');
      }

      const req: StoredCorrectionRequest = {
        requestId: `cor_${crypto.randomBytes(8).toString('hex')}`,
        certificateId,
        uid,
        currentName: cert.recipientName,
        requestedName: check.normalized,
        reason,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };
      this.correctionRequests.push(req);
      this.logAudit('correction_requested', uid, certificateId, {
        requestId: req.requestId,
      });
      this.persistToDisk();
      return req;
    });
  }

  /**
   * Backend-only protected lifecycle helper for future Super Admin use (Phase 09 ON HOLD).
   */
  async revokeCertificate(certificateId: string, reason: string, actor = 'system') {
    return this.serialized(() => {
      const cert = this.certificates.get(certificateId);
      if (!cert) throw new Error('Certificate not found.');
      cert.status = 'revoked';
      cert.revocationReason = reason.slice(0, 240);
      cert.revokedAt = new Date().toISOString();
      this.logAudit('certificate_revoked', null, certificateId, {
        actor,
        reason: cert.revocationReason,
      });
      this.persistToDisk();
      return cert;
    });
  }

  /**
   * Backend-only protected lifecycle helper for future reissue/correction (Phase 09 ON HOLD).
   */
  async reissueCertificate(oldCertificateId: string, newRecipientName: string, actor = 'system') {
    return this.serialized(() => {
      const oldCert = this.certificates.get(oldCertificateId);
      if (!oldCert) throw new Error('Original certificate not found.');
      const check = validateCertificateDisplayName(newRecipientName);
      if (!check.valid) throw new Error(check.error || 'Invalid replacement name.');

      const certificateId = generateCertificateId();
      const verificationId = generateVerificationId();
      const issuedAt = new Date().toISOString();
      const integritySeal = this.computeIntegritySeal({
        certificateId,
        verificationId,
        recipientName: check.normalized,
        courseId: oldCert.courseId,
        scorePercent: oldCert.scorePercent,
        issuedAt,
      });

      const replacement: StoredCertificate = {
        ...oldCert,
        certificateId,
        verificationId,
        recipientName: check.normalized,
        issuedAt,
        status: 'valid',
        integritySeal,
        reissuedFromCertificateId: oldCert.certificateId,
        supersededByCertificateId: null,
        supersededByVerificationId: null,
        revocationReason: null,
        revokedAt: null,
      };

      oldCert.status = 'superseded';
      oldCert.supersededByCertificateId = certificateId;
      oldCert.supersededByVerificationId = verificationId;

      this.certificates.set(certificateId, replacement);
      this.certByVerificationId.set(verificationId.toUpperCase(), certificateId);
      this.logAudit('certificate_reissued', oldCert.uid, certificateId, {
        actor,
        reissuedFrom: oldCert.certificateId,
      });
      this.persistToDisk();
      return replacement;
    });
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
   * Public exact-ID verification lookup with strict allowlist.
   * NEVER exposes UID, email, attempt answers, or directory listings.
   */
  async verifyPublicById(
    rawVerificationId: string,
    sigToken?: string,
  ): Promise<PublicVerificationResponse> {
    return this.serialized(() => {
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

      const certId =
        this.certByVerificationId.get(cleaned) ||
        (this.certificates.has(cleaned) ? cleaned : undefined);

      const cert = certId ? this.certificates.get(certId) : undefined;

      // If not found in store (e.g. cold serverless container), check optional HMAC-SHA256 token
      if (!certId || !cert || cert.isSample) {
        if (sigToken && typeof sigToken === 'string') {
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
        issuedAt: cert.issuedAt,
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

      return {
        ...baseFields,
        state: 'valid',
        verified: true,
        message: 'This certificate is authentic and valid in the Learnbit verification registry.',
      };
    });
  }

  getAuditLogCount(): number {
    return this.auditLogs.length;
  }
}

export const defaultCertStore = new CertificationStore();
