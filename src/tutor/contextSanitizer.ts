import type { TutorContext } from './types';

const SENSITIVE_KEY_PATTERN =
  /email|phone|password|token|secret|apikey|api_key|credential|cookie|auth|profile|rawrows|rawdata|datasetrows|rows|privatenote|notes|image|canvas|pixels/i;

const SECRET_VALUE_PATTERNS: RegExp[] = [
  /AIza[0-9A-Za-z_-]{20,}/g,
  /sk-[0-9A-Za-z]{20,}/g,
  /ghp_[0-9A-Za-z]{20,}/g,
  /Bearer\s+[A-Za-z0-9._-]+/gi,
  /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
  /(?:\+?\d[\s-]?){10,13}/g,
];

export interface RedactionResult {
  text: string;
  redactedCount: number;
}

export function scrubSensitiveText(input: string, maxLength = 2200): RedactionResult {
  let redactedCount = 0;
  let cleaned = (input || '').slice(0, maxLength);
  for (const pattern of SECRET_VALUE_PATTERNS) {
    cleaned = cleaned.replace(pattern, () => {
      redactedCount += 1;
      return '[redacted]';
    });
  }
  return { text: cleaned, redactedCount };
}

export function sanitizeScalarRecord(
  input: Record<string, unknown> | undefined,
  maxKeys = 14,
): Record<string, string | number | boolean | null> | undefined {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return undefined;
  const out: Record<string, string | number | boolean | null> = {};
  for (const [key, value] of Object.entries(input).slice(0, maxKeys)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) continue;
    if (typeof value === 'number' && Number.isFinite(value)) {
      out[key.slice(0, 48)] = Number(value.toFixed(4));
    } else if (typeof value === 'boolean') {
      out[key.slice(0, 48)] = value;
    } else if (value === null) {
      out[key.slice(0, 48)] = null;
    } else if (typeof value === 'string') {
      out[key.slice(0, 48)] = scrubSensitiveText(value, 120).text;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * Produces a strict minimal privacy-safe payload to send to /api/tutor/*.
 * Never auto-includes raw datasets, private notes, auth tokens, full profiles,
 * images, or unapproved source code.
 */
export function buildPrivacySafePayload(
  ctx: TutorContext,
  options?: { allowCodeSnippet?: boolean },
): Partial<TutorContext> {
  if (ctx.contextDetached) {
    return {
      pageType: 'general',
      language: ctx.language,
      experienceLevel: ctx.experienceLevel,
    };
  }

  const payload: Partial<TutorContext> = {
    pageType: ctx.pageType,
    route: ctx.route?.startsWith('/') ? ctx.route.slice(0, 120) : undefined,
    moduleId: ctx.moduleId?.slice(0, 64),
    moduleTitle: ctx.moduleTitle?.slice(0, 120),
    lessonId: ctx.lessonId?.slice(0, 64),
    lessonTitle: ctx.lessonTitle?.slice(0, 120),
    algorithm: ctx.algorithm?.slice(0, 80),
    language: ctx.language,
    experienceLevel: ctx.experienceLevel,
    learningObjective: ctx.learningObjective
      ? scrubSensitiveText(ctx.learningObjective, 240).text
      : undefined,
    parameters: sanitizeScalarRecord(ctx.parameters as Record<string, unknown> | undefined),
    metrics: sanitizeScalarRecord(ctx.metrics as Record<string, unknown> | undefined),
  };

  if (options?.allowCodeSnippet && ctx.codeSnippet) {
    payload.codeSnippet = scrubSensitiveText(ctx.codeSnippet, 2200).text;
  }
  if (ctx.errorMessage) {
    payload.errorMessage = scrubSensitiveText(ctx.errorMessage, 600).text;
  }
  if (ctx.outputExcerpt) {
    payload.outputExcerpt = scrubSensitiveText(ctx.outputExcerpt, 600).text;
  }

  return payload;
}

export function extractPreviewSnippet(rawCode: string, maxLines = 45): RedactionResult {
  const lines = rawCode.split('\n').slice(0, maxLines).join('\n');
  return scrubSensitiveText(lines, 1800);
}
