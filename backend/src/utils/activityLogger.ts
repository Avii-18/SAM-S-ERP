import crypto from 'crypto';
import { eq } from 'drizzle-orm';
import { db } from '../config/database.ts';
import { auditLogs, userActivityLogs, users } from '../../../src/db/schema.ts';

export async function recordUserActivity(params: {
  userId: string;
  username: string;
  userName: string;
  employeeId?: string;
  moduleKey: string;
  moduleName: string;
  actionType: string;
  description: string;
  projectId?: string | null;
  projectName?: string | null;
  siteName?: string | null;
  recordId?: string | null;
  ipAddress?: string;
}): Promise<void> {
  const now = new Date().toISOString();
  const id = `ACT-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  try {
    await db.insert(userActivityLogs).values({
      id,
      userId: params.userId,
      username: params.username,
      userName: params.userName,
      employeeId: params.employeeId || '',
      moduleKey: params.moduleKey === 'site_ops' ? 'site_operations' : params.moduleKey,
      moduleName: params.moduleName,
      actionType: params.actionType,
      description: params.description,
      projectId: params.projectId || null,
      projectName: params.projectName || null,
      siteName: params.siteName || null,
      recordId: params.recordId || null,
      ipAddress: params.ipAddress || 'unknown',
      createdAt: now,
    });

    await db
      .update(users)
      .set({ lastActiveAt: now })
      .where(eq(users.id, params.userId));
  } catch {
    // Non-fatal logging safety
  }
}

export async function recordAuditLog(params: {
  actorUserId?: string | null;
  actorUsername: string;
  action: string;
  module: string;
  recordId?: string | null;
  previousValue?: unknown;
  updatedValue?: unknown;
  result?: 'Success' | 'Denied' | 'Failed';
  ipAddress?: string;
}): Promise<void> {
  const now = new Date().toISOString();
  const id = `AUD-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  try {
    await db.insert(auditLogs).values({
      id,
      actorUserId: params.actorUserId && params.actorUserId.trim() ? params.actorUserId : null,
      actorUsername: params.actorUsername,
      action: params.action,
      module: params.module,
      recordId: params.recordId || null,
      previousValue: params.previousValue !== undefined ? JSON.stringify(params.previousValue) : null,
      updatedValue: params.updatedValue !== undefined ? JSON.stringify(params.updatedValue) : null,
      result: params.result || 'Success',
      ipAddress: params.ipAddress || 'unknown',
      createdAt: now,
    });
  } catch {
    // Non-fatal logging safety
  }
}
