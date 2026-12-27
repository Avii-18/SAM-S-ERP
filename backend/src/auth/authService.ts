import express from 'express';
import crypto from 'crypto';
import { eq } from 'drizzle-orm';
import { db } from '../config/database.ts';
import { ENV } from '../config/env.ts';
import { adminAccounts, employees, roles, userSessions, users } from '../../../src/db/schema.ts';
import { DbUserRow, JWTPayload } from '../models/types.ts';
import { resolveJwtSecret } from '../utils/crypto.ts';

const JWT_SECRET = resolveJwtSecret();
export const SESSION_COOKIE_NAME = 'sams_session';

export function parseCookieValue(req: express.Request, name: string): string {
  const cookieHeader = req.headers.cookie || '';
  if (!cookieHeader) return '';
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx < 0) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(eqIdx + 1).trim());
    }
  }
  return '';
}

export function setSessionCookie(
  req: express.Request,
  res: express.Response,
  token: string,
  portal: 'erp' | 'super_admin'
): void {
  const maxAgeSec = portal === 'super_admin' ? 60 * 60 * 8 : 60 * 60 * 24 * 7;
  const protoHeader = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  const isHttps = req.secure || protoHeader.includes('https');
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${maxAgeSec}`,
    'HttpOnly',
  ];
  if (isHttps) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function clearSessionCookie(req: express.Request, res: express.Response): void {
  const protoHeader = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  const isHttps = req.secure || protoHeader.includes('https');
  const attrs = [`${SESSION_COOKIE_NAME}=`, 'Path=/', 'Max-Age=0', 'HttpOnly'];
  if (isHttps) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export async function signJwtToken(params: {
  user: DbUserRow;
  portal: 'erp' | 'super_admin';
  ipAddress: string;
  userAgent: string;
}): Promise<{ token: string; sessionId: string; expiresAt: string }> {
  const sessionId = `SES-${crypto.randomBytes(12).toString('hex')}`;
  const nowSec = Math.floor(Date.now() / 1000);
  const ttlSec = params.portal === 'super_admin' ? 60 * 60 * 8 : 60 * 60 * 24 * 7;
  const expSec = nowSec + ttlSec;
  const nowIso = new Date().toISOString();
  const expiresAt = new Date(expSec * 1000).toISOString();

  await db.insert(userSessions).values({
    id: sessionId,
    userId: params.user.id,
    portal: params.portal,
    ipAddress: params.ipAddress,
    userAgent: params.userAgent.slice(0, 240),
    status: 'Active',
    loginAt: nowIso,
    lastActiveAt: nowIso,
    expiresAt,
  });

  await db
    .update(users)
    .set({ lastLoginAt: nowIso, lastActiveAt: nowIso })
    .where(eq(users.id, params.user.id));

  await db
    .update(employees)
    .set({ lastLoginAt: nowIso })
    .where(eq(employees.userId, params.user.id));

  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payloadObj: JWTPayload = {
    sub: params.user.id,
    jti: sessionId,
    username: params.user.username,
    roleId: params.user.role_id,
    roleName: params.user.role_name,
    isSuperAdmin: params.user.is_super_admin === 1,
    portal: params.portal,
    iat: nowSec,
    exp: expSec,
  };
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${header}.${payload}`)
    .digest('base64url');

  return { token: `${header}.${payload}.${signature}`, sessionId, expiresAt };
}

export function verifyJwtToken(token: string): JWTPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, payload, sig] = parts;
    const expected = crypto
      .createHmac('sha256', JWT_SECRET)
      .update(`${header}.${payload}`)
      .digest('base64url');
    if (sig.length !== expected.length) return null;
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;

    const decoded = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf-8')
    ) as JWTPayload;
    if (!decoded.sub || !decoded.jti || decoded.exp * 1000 < Date.now()) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export async function verifyUserIsSuperAdminFromDb(user: DbUserRow): Promise<boolean> {
  if (!user || user.status !== 'Active') return false;
  const roleRows = await db
    .select({ id: roles.id, isSuperAdmin: roles.isSuperAdmin })
    .from(roles)
    .where(eq(roles.id, user.role_id))
    .limit(1);

  const roleRow = roleRows[0];
  const hasSuperRole = user.is_super_admin === 1 && Boolean(roleRow && roleRow.isSuperAdmin === 1);
  if (!hasSuperRole) return false;

  const adminRows = await db
    .select({ adminLevel: adminAccounts.adminLevel, status: adminAccounts.status })
    .from(adminAccounts)
    .where(eq(adminAccounts.userId, user.id))
    .limit(1);

  const adminRow = adminRows[0];
  if (adminRow) {
    return adminRow.adminLevel === 'Super Admin' && adminRow.status === 'Active';
  }

  return user.role_id === 'ROLE-SUPER-ADMIN';
}

export function getGoogleRedirectUri(req: express.Request): string {
  const configuredAppUrl = ENV.APP_URL || process.env.APP_URL || '';
  if (configuredAppUrl && configuredAppUrl !== 'MY_APP_URL' && /^https?:\/\//i.test(configuredAppUrl)) {
    return `${configuredAppUrl.replace(/\/+$/, '')}/auth/google/callback`;
  }
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'http';
  const host = (req.headers['x-forwarded-host'] as string) || req.get('host') || `localhost:${ENV.PORT}`;
  return `${proto}://${host}/auth/google/callback`;
}
