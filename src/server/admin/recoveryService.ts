import { getFirebaseConfigApiKey } from '../firebaseAdmin';
import type { PasswordResetAttemptStatus } from './adminTypes';

export interface PasswordResetDispatchResult {
  status: PasswordResetAttemptStatus;
  message: string;
  providerConfigured: boolean;
}

export type PasswordResetSender = (email: string) => Promise<PasswordResetDispatchResult>;

/**
 * Initiates a genuine Firebase Authentication password reset email using the
 * configured Firebase Identity Toolkit `accounts:sendOobCode` endpoint.
 * Never generates, returns, logs, or stores a raw reset URL or oobCode.
 */
export const defaultPasswordResetSender: PasswordResetSender = async (
  email: string,
): Promise<PasswordResetDispatchResult> => {
  const apiKey = getFirebaseConfigApiKey();
  if (!apiKey) {
    return {
      status: 'PROVIDER_UNAVAILABLE',
      message: 'Firebase Auth email provider is not configured on this server.',
      providerConfigured: false,
    };
  }

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestType: 'PASSWORD_RESET',
          email,
        }),
      },
    );

    if (res.ok) {
      return {
        status: 'REQUEST_ACCEPTED',
        message: 'Password reset request accepted by Firebase Authentication.',
        providerConfigured: true,
      };
    }

    const payload = (await res.json().catch(() => ({}))) as {
      error?: { message?: string };
    };
    const msg = payload?.error?.message || '';
    if (msg.includes('TOO_MANY_ATTEMPTS')) {
      return {
        status: 'RATE_LIMITED',
        message: 'Firebase rate-limited password reset emails for this address. Wait before retrying.',
        providerConfigured: true,
      };
    }
    if (msg.includes('OPERATION_NOT_ALLOWED')) {
      return {
        status: 'PROVIDER_UNAVAILABLE',
        message: 'Password reset email operation is disabled in Firebase Console.',
        providerConfigured: true,
      };
    }
    return {
      status: 'REQUEST_REJECTED',
      message: 'Firebase Authentication rejected the password reset request for this account.',
      providerConfigured: true,
    };
  } catch {
    return {
      status: 'PROVIDER_UNAVAILABLE',
      message: 'Unable to reach Firebase Authentication email service.',
      providerConfigured: true,
    };
  }
};

/**
 * Validates internal relative redirect paths to prevent open redirects or javascript:/data: schemes.
 */
export function sanitizeInternalLinkUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return undefined;
  }
  if (/^\/(javascript|data|vbscript):/i.test(trimmed)) return undefined;
  return trimmed.slice(0, 200);
}
