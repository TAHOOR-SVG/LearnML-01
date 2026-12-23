import type { NextFunction, Request, Response } from 'express';
import {
  sendAuthFailureResponse,
  verifyRequestPrincipal,
  type VerifiedPrincipal,
} from '../authVerify';
import {
  hasPermission,
  type AdminMembership,
  type AdminPermission,
} from './adminTypes';
import { defaultAdminStore, type AdminStore } from './adminStore';

export interface VerifiedAdminPrincipal {
  isAuthorized: boolean;
  principal: VerifiedPrincipal;
  membership?: AdminMembership;
  error?: string;
  code?: string;
  status?: number;
}

export type PrincipalVerifier = (req: Request) => Promise<VerifiedPrincipal>;

/**
 * Authenticates request and verifies required administrative RBAC permission.
 * Strictly fails closed:
 * - No dev bypass headers or hardcoded fallback emails/UIDs.
 * - Requires verified Firebase ID token.
 * - Requires verified email address.
 * - Requires configured LEARNBIT_SUPER_ADMIN_UID bootstrap or active stored membership.
 * - Rejects suspended/revoked memberships.
 * - Enforces granular permission check on every request.
 */
export async function verifyAdminRequest(
  req: Request,
  requiredPermission: AdminPermission = 'dashboard.read',
  adminStore: AdminStore = defaultAdminStore,
  principalVerifier: PrincipalVerifier = verifyRequestPrincipal,
): Promise<VerifiedAdminPrincipal> {
  const principal = await principalVerifier(req);
  if (!principal.isAuthenticated || !principal.uid) {
    return {
      isAuthorized: false,
      principal,
      error:
        principal.status === 503
          ? 'Authentication verification is temporarily unavailable.'
          : 'Administrator authentication required. Please sign in.',
      code: principal.code || 'auth_required',
      status: principal.status || 401,
    };
  }

  // Admin panel strictly requires a verified email address
  if (!principal.emailVerified) {
    return {
      isAuthorized: false,
      principal,
      error: 'Access denied: A verified email address is required for administrator access.',
      code: 'email_not_verified',
      status: 403,
    };
  }

  const bootstrapUid = adminStore.getSuperAdminUid();

  // Look up membership using verified token claims (never hardcoded creator email)
  const membership = await adminStore.getAdminMembership(principal.uid, {
    email: principal.email ?? undefined,
    displayName: principal.displayName ?? undefined,
  });

  if (!membership) {
    if (!bootstrapUid) {
      return {
        isAuthorized: false,
        principal,
        error:
          'Administrator access is not yet configured on this server. Contact the platform owner.',
        code: 'admin_config_unavailable',
        status: 503,
      };
    }

    return {
      isAuthorized: false,
      principal,
      error: 'Access denied: You do not have administrator privileges on Learnbit.',
      code: 'admin_forbidden',
      status: 403,
    };
  }

  if (membership.status !== 'ACTIVE') {
    return {
      isAuthorized: false,
      principal,
      error: `Administrator account is ${membership.status.toLowerCase()}. Access revoked.`,
      code: 'admin_account_disabled',
      status: 403,
    };
  }

  const permitted = hasPermission(
    membership.role,
    membership.permissions,
    requiredPermission,
  );

  if (!permitted) {
    return {
      isAuthorized: false,
      principal,
      membership,
      error: 'Insufficient permissions for this administrative resource.',
      code: 'insufficient_permissions',
      status: 403,
    };
  }

  return {
    isAuthorized: true,
    principal,
    membership,
  };
}

/**
 * Express middleware for guarding admin routes by granular permission.
 * Logs access-denied events without ever logging secrets or tokens.
 */
export function requireAdminPermission(
  requiredPermission: AdminPermission = 'dashboard.read',
  adminStore: AdminStore = defaultAdminStore,
  principalVerifier: PrincipalVerifier = verifyRequestPrincipal,
) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const check = await verifyAdminRequest(
        req,
        requiredPermission,
        adminStore,
        principalVerifier,
      );

      if (!check.isAuthorized) {
        if (check.principal.isAuthenticated && check.principal.uid && check.status === 403) {
          void adminStore.logAuditEvent({
            timestamp: new Date().toISOString(),
            actorUid: check.principal.uid,
            actorEmail: check.principal.email || '',
            actorRole: check.membership?.role || 'NONE',
            action: 'ADMIN_ACCESS_DENIED',
            targetType: 'system',
            targetId: req.path.slice(0, 128),
            outcome: 'DENIED',
            metadata: {
              requiredPermission,
              reason: check.code || 'forbidden',
            },
            dedupeKey: `denied:${check.principal.uid}:${req.path}:${check.code || 'forbidden'}`,
            ip: req.ip || (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim(),
          });
        }

        if (check.status === 401 || !check.principal.isAuthenticated) {
          return sendAuthFailureResponse(
            res,
            check.principal,
            check.error || 'Please sign in with administrator credentials.',
          );
        }

        return res.status(check.status || 403).json({
          error: check.error || 'Access denied.',
          code: check.code || 'forbidden',
          requiresAdmin: check.status !== 503,
        });
      }

      (req as Request & { adminPrincipal: VerifiedAdminPrincipal }).adminPrincipal = check;
      next();
    } catch {
      return res.status(503).json({
        error: 'Unable to verify administrator authorization right now.',
        code: 'admin_auth_unavailable',
      });
    }
  };
}
