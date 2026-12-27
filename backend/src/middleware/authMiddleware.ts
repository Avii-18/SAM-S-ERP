import express from 'express';
import { eq } from 'drizzle-orm';
import { db, ensureDatabaseReady } from '../config/database.ts';
import { adminAccounts, userSessions, users } from '../../../src/db/schema.ts';
import { getOrCreateUser } from '../../../src/db/users.ts';
import { adminAuth } from '../../../src/lib/firebase-admin.ts';
import { AuthenticatedContext, PermissionActionKey } from '../models/types.ts';
import {
  getUserEffectivePermissions,
  mapPgUserToDbUserRow,
  normalizeModuleKey,
} from '../permissions/rbacService.ts';
import { recordAuditLog } from '../utils/activityLogger.ts';
import { getClientIp } from '../utils/crypto.ts';
import {
  SESSION_COOKIE_NAME,
  parseCookieValue,
  verifyJwtToken,
  verifyUserIsSuperAdminFromDb,
} from '../auth/authService.ts';

declare global {
  namespace Express {
    interface Request {
      auth?: AuthenticatedContext;
    }
  }
}

export function extractBearerToken(req: express.Request): string {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return parseCookieValue(req, SESSION_COOKIE_NAME);
}

export async function authenticateRequest(req: express.Request): Promise<AuthenticatedContext | null> {
  await ensureDatabaseReady();

  const token = extractBearerToken(req);
  if (!token) return null;

  const decoded = verifyJwtToken(token);
  if (decoded) {
    const sessionRows = await db
      .select({
        id: userSessions.id,
        userId: userSessions.userId,
        portal: userSessions.portal,
        status: userSessions.status,
        expiresAt: userSessions.expiresAt,
      })
      .from(userSessions)
      .where(eq(userSessions.id, decoded.jti))
      .limit(1);

    const session = sessionRows[0];
    if (!session || session.status !== 'Active' || new Date(session.expiresAt).getTime() < Date.now()) {
      return null;
    }

    const userRows = await db
      .select()
      .from(users)
      .where(eq(users.id, decoded.sub))
      .limit(1);

    const pgUser = userRows[0];
    if (!pgUser || pgUser.status !== 'Active') {
      return null;
    }

    const user = mapPgUserToDbUserRow(pgUser);
    const isSuperAdmin = await verifyUserIsSuperAdminFromDb(user);
    const now = new Date().toISOString();
    await db
      .update(userSessions)
      .set({ lastActiveAt: now })
      .where(eq(userSessions.id, session.id));

    return {
      user,
      sessionId: session.id,
      portal: session.portal === 'super_admin' ? 'super_admin' : 'erp',
      isSuperAdmin,
    };
  }

  // Fallback: verify Firebase Auth ID token via Admin SDK and map to PostgreSQL user
  try {
    const fbDecoded = await adminAuth.verifyIdToken(token);
    if (!fbDecoded?.uid || !fbDecoded?.email) return null;

    const pgUser = await getOrCreateUser(
      fbDecoded.uid,
      fbDecoded.email,
      typeof fbDecoded.name === 'string' ? fbDecoded.name : undefined
    );
    if (!pgUser || pgUser.status !== 'Active') return null;

    const user = mapPgUserToDbUserRow(pgUser);
    const isSuperAdmin = await verifyUserIsSuperAdminFromDb(user);
    return {
      user,
      sessionId: `FB-${fbDecoded.uid}`,
      portal: isSuperAdmin ? 'super_admin' : 'erp',
      isSuperAdmin,
    };
  } catch {
    return null;
  }
}

export function verifyCookieCsrf(req: express.Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ') && authHeader.slice(7).trim()) {
    return true;
  }
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
    return true;
  }
  const origin = (req.headers.origin || '').replace(/\/+$/, '');
  const host = (req.headers['x-forwarded-host'] as string) || req.get('host') || '';
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) return true;
    } catch {
      return false;
    }
  }
  return false;
}

export const requireAuth: express.RequestHandler = async (req, res, next) => {
  try {
    const ctx = await authenticateRequest(req);
    if (!ctx) {
      return res.status(401).json({ error: 'Authentication required or session expired.' });
    }
    if (!verifyCookieCsrf(req)) {
      return res.status(403).json({ error: 'Cross-site request validation failed.' });
    }
    req.auth = ctx;
    return next();
  } catch (err) {
    return next(err);
  }
};

export const requireSuperAdmin: express.RequestHandler = async (req, res, next) => {
  try {
    const ctx = await authenticateRequest(req);
    if (!ctx) {
      return res.status(401).json({ error: 'Super Admin authentication required.' });
    }
    if (!verifyCookieCsrf(req)) {
      return res.status(403).json({ error: 'Cross-site request validation failed.' });
    }

    if (!ctx.isSuperAdmin || ctx.portal !== 'super_admin') {
      await recordAuditLog({
        actorUserId: ctx.user.id,
        actorUsername: ctx.user.username,
        action: 'UNAUTHORIZED_SUPER_ADMIN_ACCESS',
        module: 'Super Admin Portal',
        recordId: req.originalUrl,
        result: 'Denied',
        ipAddress: getClientIp(req),
      });
      return res.status(403).json({
        error: 'Access denied. Only authorized Super Admin accounts can access this resource.',
      });
    }

    req.auth = ctx;
    return next();
  } catch (err) {
    return next(err);
  }
};

export const requireAdminOrSuperAdmin: express.RequestHandler = async (req, res, next) => {
  try {
    const ctx = await authenticateRequest(req);
    if (!ctx) {
      return res.status(401).json({ error: 'Authentication required or session expired.' });
    }
    if (!verifyCookieCsrf(req)) {
      return res.status(403).json({ error: 'Cross-site request validation failed.' });
    }

    if (ctx.isSuperAdmin) {
      req.auth = ctx;
      return next();
    }

    const isRoleAdmin = ctx.user.role_id === 'ROLE-ADMIN' && ctx.user.status === 'Active';
    let hasActiveAdminAccount = true;
    if (isRoleAdmin) {
      const adminRows = await db
        .select({ status: adminAccounts.status, adminLevel: adminAccounts.adminLevel })
        .from(adminAccounts)
        .where(eq(adminAccounts.userId, ctx.user.id))
        .limit(1);
      if (adminRows[0]) {
        hasActiveAdminAccount =
          adminRows[0].status === 'Active' &&
          (adminRows[0].adminLevel === 'Admin' || adminRows[0].adminLevel === 'Super Admin');
      }
    }

    if (!isRoleAdmin || !hasActiveAdminAccount) {
      await recordAuditLog({
        actorUserId: ctx.user.id,
        actorUsername: ctx.user.username,
        action: 'UNAUTHORIZED_ADMIN_USER_ACCESS',
        module: 'Admin Employee Management',
        recordId: req.originalUrl,
        result: 'Denied',
        ipAddress: getClientIp(req),
      });
      return res.status(403).json({
        error: 'Access denied. Only Admin or Super Admin accounts can manage employee IDs and passwords.',
      });
    }

    req.auth = ctx;
    return next();
  } catch (err) {
    return next(err);
  }
};

export function requireModulePermission(moduleKey: string, actionKey: PermissionActionKey): express.RequestHandler {
  const canonicalModule = normalizeModuleKey(moduleKey);
  return async (req, res, next) => {
    try {
      const ctx = await authenticateRequest(req);
      if (!ctx) {
        return res.status(401).json({ error: 'Authentication required.' });
      }
      if (!verifyCookieCsrf(req)) {
        return res.status(403).json({ error: 'Cross-site request validation failed.' });
      }
      req.auth = ctx;

      if (ctx.isSuperAdmin) {
        return next();
      }

      const effective = await getUserEffectivePermissions(ctx.user.id);
      const allowed = Boolean(
        effective.permissions[canonicalModule]?.[actionKey] ||
          effective.permissions[moduleKey]?.[actionKey]
      );
      if (!allowed) {
        await recordAuditLog({
          actorUserId: ctx.user.id,
          actorUsername: ctx.user.username,
          action: `PERMISSION_DENIED_${actionKey.toUpperCase()}`,
          module: canonicalModule,
          recordId: req.originalUrl,
          result: 'Denied',
          ipAddress: getClientIp(req),
        });
        return res.status(403).json({
          error: `Permission denied: "${actionKey}" on module "${canonicalModule}" is not assigned to your role.`,
        });
      }
      return next();
    } catch (err) {
      return next(err);
    }
  };
}
