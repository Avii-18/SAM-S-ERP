import express from 'express';
import crypto from 'crypto';
import { and, asc, desc, eq, inArray, isNull, ne, or, sql } from 'drizzle-orm';
import { db, ensureDatabaseReady } from '../config/database.ts';
import { ENV } from '../config/env.ts';
import { ERP_MODULES_SEED, PERMISSION_ACTIONS } from '../config/constants.ts';
import {
  adminAccounts,
  auditLogs,
  departments,
  employees,
  loginAttempts,
  modules,
  passwordResetTokens,
  permissions,
  projects,
  rolePermissions,
  roles,
  userActivityLogs,
  userPermissions,
  userSessions,
  users,
} from '../../../src/db/schema.ts';
import { PermissionActionKey } from '../models/types.ts';
import {
  getUserEffectivePermissions,
  mapPgUserToDbUserRow,
  normalizeModuleKey,
  sanitizeUserRow,
} from '../permissions/rbacService.ts';
import { recordAuditLog, recordUserActivity } from '../utils/activityLogger.ts';
import { getClientIp, hashPassword, verifyPassword } from '../utils/crypto.ts';
import {
  clearSessionCookie,
  setSessionCookie,
  signJwtToken,
  verifyUserIsSuperAdminFromDb,
} from '../auth/authService.ts';
import { requireAuth, requireSuperAdmin } from '../middleware/authMiddleware.ts';

export const superAdminRouter = express.Router();
export const erpRbacRouter = express.Router();

async function getSuperAdminCount(): Promise<number> {
  const rows = await db
    .select({ cnt: sql<number>`COUNT(DISTINCT ${users.id})::int` })
    .from(users)
    .innerJoin(roles, eq(roles.id, users.roleId))
    .leftJoin(adminAccounts, eq(adminAccounts.userId, users.id))
    .where(
      and(
        eq(users.isSuperAdmin, 1),
        eq(roles.isSuperAdmin, 1),
        eq(users.status, 'Active'),
        or(
          isNull(adminAccounts.id),
          and(eq(adminAccounts.adminLevel, 'Super Admin'), eq(adminAccounts.status, 'Active'))
        )
      )
    );
  return Number(rows[0]?.cnt || 0);
}

// ---------------------------------------------------------------------------
// 1. SUPER ADMIN BOOTSTRAP & AUTHENTICATION
// ---------------------------------------------------------------------------
superAdminRouter.get('/status', async (_req, res) => {
  try {
    await ensureDatabaseReady();
    const superAdminCount = await getSuperAdminCount();
    const setupCode = ENV.SUPER_ADMIN_SETUP_CODE || (process.env.SUPER_ADMIN_SETUP_CODE || '').trim();
    return res.json({
      initialized: superAdminCount > 0,
      superAdminCount,
      requiresSetupCode: Boolean(setupCode),
    });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Status check failed.' });
  }
});

superAdminRouter.post('/bootstrap', async (req, res) => {
  try {
    await ensureDatabaseReady();
    const ip = getClientIp(req);
    const existingCount = await getSuperAdminCount();
    if (existingCount > 0) {
      await recordAuditLog({
        actorUsername: 'anonymous',
        action: 'BLOCKED_BOOTSTRAP_ATTEMPT',
        module: 'Super Admin Auth',
        result: 'Denied',
        ipAddress: ip,
      });
      return res.status(403).json({
        error: 'Super Admin portal is already initialized. Please sign in with an authorized Super Admin account.',
      });
    }

    const configuredCode = ENV.SUPER_ADMIN_SETUP_CODE || (process.env.SUPER_ADMIN_SETUP_CODE || '').trim();
    const {
      setupCode,
      fullName,
      employeeId,
      username,
      email,
      phone,
      password,
      confirmPassword,
      department,
      designation,
    } = req.body as Record<string, string | undefined>;

    if (configuredCode && (setupCode || '').trim() !== configuredCode) {
      return res.status(403).json({ error: 'Invalid Super Admin setup code.' });
    }

    const cleanName = (fullName || '').trim();
    const cleanEmpId = (employeeId || 'SAMS-SA-001').trim().toUpperCase();
    const cleanUsername = (username || '').trim();
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanPhone = (phone || '').trim();
    const cleanDept = (department || 'IT & Administration').trim();
    const cleanDesig = (designation || 'Chief Super Administrator').trim();

    if (cleanName.length < 2) {
      return res.status(400).json({ error: 'Full Name is required.' });
    }
    if (!cleanUsername || cleanUsername.length < 3 || /\s/.test(cleanUsername)) {
      return res.status(400).json({ error: 'Username must be at least 3 characters without spaces.' });
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'A valid Official Email is required.' });
    }
    if (!password || password.length < 8) {
      return res.status(400).json({ error: 'Super Admin password must be at least 8 characters.' });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ error: 'Password and Confirm Password do not match.' });
    }

    const conflicts = await db
      .select({ id: users.id })
      .from(users)
      .where(
        or(
          sql`LOWER(${users.email}) = LOWER(${cleanEmail})`,
          sql`LOWER(${users.username}) = LOWER(${cleanUsername})`
        )
      )
      .limit(1);
    if (conflicts[0]) {
      return res.status(409).json({
        error: 'This email or username already exists as a standard user. Use a unique Super Admin identity.',
      });
    }

    const now = new Date().toISOString();
    const userId = `USR-SA-${Date.now().toString().slice(-6)}`;
    const { salt, hash } = hashPassword(password);

    const createdPgUser = await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(users)
        .values({
          id: userId,
          username: cleanUsername,
          email: cleanEmail,
          fullName: cleanName,
          passwordSalt: salt,
          passwordHash: hash,
          roleId: 'ROLE-SUPER-ADMIN',
          roleName: 'Super Admin',
          organization: "SAM'S Solution India",
          city: 'Mumbai',
          phone: cleanPhone,
          empCode: cleanEmpId,
          status: 'Active',
          accountCompleted: 1,
          isSuperAdmin: 1,
          createdAt: now,
          updatedAt: now,
        })
        .returning();

      await tx.insert(employees).values({
        id: `EMPREC-${userId}`,
        userId,
        employeeId: cleanEmpId,
        fullName: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        department: cleanDept,
        designation: cleanDesig,
        assignedProjectId: null,
        assignedProjectName: 'All Portfolio Projects',
        assignedSite: 'Mumbai HQ · Command Center',
        roleId: 'ROLE-SUPER-ADMIN',
        status: 'Active',
        joiningDate: now.slice(0, 10),
        createdAt: now,
        updatedAt: now,
      });

      await tx.insert(adminAccounts).values({
        id: `ADM-${Date.now().toString().slice(-6)}`,
        userId,
        employeeId: cleanEmpId,
        department: cleanDept,
        designation: cleanDesig,
        adminLevel: 'Super Admin',
        status: 'Active',
        createdByUserId: userId,
        createdAt: now,
        updatedAt: now,
      });

      return inserted[0];
    });

    const createdUser = mapPgUserToDbUserRow(createdPgUser);
    const { token } = await signJwtToken({
      user: createdUser,
      portal: 'super_admin',
      ipAddress: ip,
      userAgent: req.headers['user-agent'] || '',
    });

    await recordUserActivity({
      userId: createdUser.id,
      username: createdUser.username,
      userName: createdUser.full_name,
      employeeId: cleanEmpId,
      moduleKey: 'super_admin',
      moduleName: 'Super Admin Portal',
      actionType: 'ADMIN_ACTION',
      description: 'Initialized root Super Admin account and logged into Super Admin Control Panel',
      ipAddress: ip,
    });

    await recordAuditLog({
      actorUserId: createdUser.id,
      actorUsername: createdUser.username,
      action: 'SUPER_ADMIN_BOOTSTRAP',
      module: 'Super Admin Auth',
      recordId: createdUser.id,
      updatedValue: { email: cleanEmail, username: cleanUsername, employeeId: cleanEmpId },
      result: 'Success',
      ipAddress: ip,
    });

    setSessionCookie(req, res, token, 'super_admin');
    return res.status(201).json({
      ok: true,
      token,
      user: await sanitizeUserRow(createdUser),
    });
  } catch (err: unknown) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to initialize Super Admin account.',
    });
  }
});

superAdminRouter.post('/login', async (req, res) => {
  try {
    await ensureDatabaseReady();
    const ip = getClientIp(req);
    const { loginId, password } = req.body as { loginId?: string; password?: string };
    const cleanId = (loginId || '').trim().toLowerCase();
    const rawPassword = password || '';

    if (!cleanId || !rawPassword) {
      return res.status(400).json({ error: 'Enter Super Admin Email / Username and Password.' });
    }

    const matchedRows = await db
      .select({ user: users })
      .from(users)
      .leftJoin(employees, eq(employees.userId, users.id))
      .where(
        or(
          sql`LOWER(${users.email}) = ${cleanId}`,
          sql`LOWER(${users.username}) = ${cleanId}`,
          sql`LOWER(${users.empCode}) = ${cleanId}`,
          sql`LOWER(${employees.employeeId}) = ${cleanId}`
        )
      )
      .limit(1);

    const matchedPg = matchedRows[0]?.user;
    const now = new Date().toISOString();
    const logAttempt = async (success: number, reason: string | null) => {
      await db.insert(loginAttempts).values({
        id: `ATT-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        loginIdentifier: cleanId,
        portal: 'super_admin',
        ipAddress: ip,
        success,
        failureReason: reason,
        attemptedAt: now,
      });
    };

    if (!matchedPg) {
      await logAttempt(0, 'Account not found');
      return res.status(401).json({ error: 'Invalid Super Admin credentials.' });
    }

    const user = mapPgUserToDbUserRow(matchedPg);
    if (user.status !== 'Active') {
      await logAttempt(0, `Account status is ${user.status}`);
      await recordAuditLog({
        actorUserId: user.id,
        actorUsername: user.username,
        action: 'SUPER_ADMIN_LOGIN_BLOCKED',
        module: 'Super Admin Auth',
        recordId: user.id,
        result: 'Denied',
        ipAddress: ip,
      });
      return res.status(403).json({ error: `Account is ${user.status}. Contact primary administrator.` });
    }

    const adminRows = await db
      .select()
      .from(adminAccounts)
      .where(eq(adminAccounts.userId, user.id))
      .limit(1);
    const adminRow = adminRows[0];

    if (!(await verifyUserIsSuperAdminFromDb(user))) {
      await logAttempt(0, 'Non-Super-Admin attempted Super Admin login');
      await recordAuditLog({
        actorUserId: user.id,
        actorUsername: user.username,
        action: 'PRIVILEGE_ESCALATION_BLOCKED',
        module: 'Super Admin Auth',
        recordId: user.id,
        result: 'Denied',
        ipAddress: ip,
      });
      return res.status(403).json({
        error: 'Access denied. Normal employees, managers, and standard users cannot sign into the Super Admin portal.',
      });
    }

    if (!verifyPassword(rawPassword, user.password_salt, user.password_hash)) {
      await logAttempt(0, 'Incorrect password');
      await recordAuditLog({
        actorUserId: user.id,
        actorUsername: user.username,
        action: 'SUPER_ADMIN_LOGIN_FAILED',
        module: 'Super Admin Auth',
        recordId: user.id,
        result: 'Failed',
        ipAddress: ip,
      });
      return res.status(401).json({ error: 'Incorrect password for Super Admin account.' });
    }

    await logAttempt(1, null);
    const { token, sessionId } = await signJwtToken({
      user,
      portal: 'super_admin',
      ipAddress: ip,
      userAgent: req.headers['user-agent'] || '',
    });

    await recordUserActivity({
      userId: user.id,
      username: user.username,
      userName: user.full_name,
      employeeId: adminRow?.employeeId || user.emp_code,
      moduleKey: 'super_admin',
      moduleName: 'Super Admin Portal',
      actionType: 'LOGIN',
      description: 'Signed in to Super Admin Control Panel',
      recordId: sessionId,
      ipAddress: ip,
    });

    await recordAuditLog({
      actorUserId: user.id,
      actorUsername: user.username,
      action: 'SUPER_ADMIN_LOGIN',
      module: 'Super Admin Auth',
      recordId: sessionId,
      result: 'Success',
      ipAddress: ip,
    });

    const effective = await getUserEffectivePermissions(user.id);
    setSessionCookie(req, res, token, 'super_admin');

    return res.json({
      ok: true,
      token,
      user: {
        ...(await sanitizeUserRow(user)),
        isSuperAdmin: true,
        redirectTo: '/super-admin',
      },
      adminProfile: adminRow,
      permissions: effective.permissions,
      redirectTo: '/super-admin',
    });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Login failed.' });
  }
});

superAdminRouter.get('/session', requireSuperAdmin, async (req, res) => {
  try {
    const user = req.auth!.user;
    const adminRows = await db
      .select()
      .from(adminAccounts)
      .where(eq(adminAccounts.userId, user.id))
      .limit(1);
    const effective = await getUserEffectivePermissions(user.id);
    return res.json({
      ok: true,
      user: await sanitizeUserRow(user),
      adminProfile: adminRows[0] || null,
      permissions: effective.permissions,
    });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Session lookup failed.' });
  }
});

superAdminRouter.post('/logout', requireSuperAdmin, async (req, res) => {
  try {
    const { user, sessionId } = req.auth!;
    const now = new Date().toISOString();
    const ip = getClientIp(req);

    if (!sessionId.startsWith('FB-')) {
      await db
        .update(userSessions)
        .set({ status: 'Logged Out', logoutAt: now })
        .where(eq(userSessions.id, sessionId));
    }

    await recordUserActivity({
      userId: user.id,
      username: user.username,
      userName: user.full_name,
      employeeId: user.emp_code,
      moduleKey: 'super_admin',
      moduleName: 'Super Admin Portal',
      actionType: 'LOGOUT',
      description: 'Signed out of Super Admin Control Panel',
      recordId: sessionId,
      ipAddress: ip,
    });

    await recordAuditLog({
      actorUserId: user.id,
      actorUsername: user.username,
      action: 'SUPER_ADMIN_LOGOUT',
      module: 'Super Admin Auth',
      recordId: sessionId,
      result: 'Success',
      ipAddress: ip,
    });

    clearSessionCookie(req, res);
    return res.json({ ok: true });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Logout failed.' });
  }
});

// ---------------------------------------------------------------------------
// 2. DASHBOARD KPIs & 5 ANALYTICS CHARTS
// ---------------------------------------------------------------------------
superAdminRouter.get('/dashboard', requireSuperAdmin, async (_req, res) => {
  try {
    const [
      empCnt,
      regUsersCnt,
      activeUsersCnt,
      inactiveUsersCnt,
      adminsCnt,
      projCnt,
      activeSitesCnt,
      pendingApprSum,
      activitiesCnt,
      activeSessionsCnt,
      userActivityStats,
      departmentDistribution,
      moduleUsageStats,
      projectActivityOverview,
      rawLoginTrends,
      recentActivities,
    ] = await Promise.all([
      db.select({ cnt: sql<number>`COUNT(*)::int` }).from(employees).where(ne(employees.status, 'Archived')),
      db.select({ cnt: sql<number>`COUNT(*)::int` }).from(users).where(ne(users.status, 'Archived')),
      db.select({ cnt: sql<number>`COUNT(*)::int` }).from(users).where(eq(users.status, 'Active')),
      db
        .select({ cnt: sql<number>`COUNT(*)::int` })
        .from(users)
        .where(inArray(users.status, ['Inactive', 'Suspended'])),
      db.select({ cnt: sql<number>`COUNT(*)::int` }).from(adminAccounts).where(eq(adminAccounts.status, 'Active')),
      db.select({ cnt: sql<number>`COUNT(*)::int` }).from(projects),
      db.select({ cnt: sql<number>`COUNT(*)::int` }).from(projects).where(ne(projects.status, 'Completed')),
      db.select({ total: sql<number>`COALESCE(SUM(${projects.pendingApprovalsCount}), 0)::int` }).from(projects),
      db.select({ cnt: sql<number>`COUNT(*)::int` }).from(userActivityLogs),
      db.select({ cnt: sql<number>`COUNT(*)::int` }).from(userSessions).where(eq(userSessions.status, 'Active')),
      db
        .select({
          label: userActivityLogs.actionType,
          count: sql<number>`COUNT(*)::int`,
        })
        .from(userActivityLogs)
        .groupBy(userActivityLogs.actionType)
        .orderBy(desc(sql`COUNT(*)`)),
      db
        .select({
          label: employees.department,
          count: sql<number>`COUNT(*)::int`,
        })
        .from(employees)
        .where(ne(employees.status, 'Archived'))
        .groupBy(employees.department)
        .orderBy(desc(sql`COUNT(*)`)),
      db
        .select({
          label: modules.name,
          moduleKey: modules.moduleKey,
          count: sql<number>`COUNT(${userActivityLogs.id})::int`,
        })
        .from(modules)
        .leftJoin(userActivityLogs, eq(userActivityLogs.moduleKey, modules.moduleKey))
        .groupBy(modules.id)
        .orderBy(desc(sql`COUNT(${userActivityLogs.id})`), asc(modules.displayOrder)),
      db
        .select({
          id: projects.id,
          code: projects.code,
          name: projects.name,
          progress: projects.progress,
          status: projects.status,
          workforceCount: projects.workforceCount,
          assignedEmployees: sql<number>`COUNT(DISTINCT ${employees.id})::int`,
          activityCount: sql<number>`COUNT(DISTINCT ${userActivityLogs.id})::int`,
        })
        .from(projects)
        .leftJoin(
          employees,
          and(eq(employees.assignedProjectId, projects.id), ne(employees.status, 'Archived'))
        )
        .leftJoin(userActivityLogs, eq(userActivityLogs.projectId, projects.id))
        .groupBy(projects.id)
        .orderBy(desc(projects.progress)),
      db
        .select({
          day: sql<string>`SUBSTRING(${loginAttempts.attemptedAt}, 1, 10)`,
          successCount: sql<number>`SUM(CASE WHEN ${loginAttempts.success} = 1 THEN 1 ELSE 0 END)::int`,
          failedCount: sql<number>`SUM(CASE WHEN ${loginAttempts.success} = 0 THEN 1 ELSE 0 END)::int`,
        })
        .from(loginAttempts)
        .groupBy(sql`SUBSTRING(${loginAttempts.attemptedAt}, 1, 10)`)
        .orderBy(asc(sql`SUBSTRING(${loginAttempts.attemptedAt}, 1, 10)`))
        .limit(14),
      db
        .select({
          id: userActivityLogs.id,
          userId: userActivityLogs.userId,
          username: userActivityLogs.username,
          userName: userActivityLogs.userName,
          employeeId: userActivityLogs.employeeId,
          moduleKey: userActivityLogs.moduleKey,
          moduleName: userActivityLogs.moduleName,
          actionType: userActivityLogs.actionType,
          description: userActivityLogs.description,
          projectId: userActivityLogs.projectId,
          projectName: userActivityLogs.projectName,
          ipAddress: userActivityLogs.ipAddress,
          createdAt: userActivityLogs.createdAt,
        })
        .from(userActivityLogs)
        .orderBy(desc(userActivityLogs.createdAt))
        .limit(12),
    ]);

    const today = new Date().toISOString().slice(0, 10);
    const loginActivityTrends =
      rawLoginTrends.length > 0
        ? rawLoginTrends
        : [{ day: today, successCount: 1, failedCount: 0 }];

    return res.json({
      kpis: {
        totalEmployees: Number(empCnt[0]?.cnt || 0),
        totalRegisteredUsers: Number(regUsersCnt[0]?.cnt || 0),
        activeUsers: Number(activeUsersCnt[0]?.cnt || 0),
        inactiveUsers: Number(inactiveUsersCnt[0]?.cnt || 0),
        totalAdministrators: Number(adminsCnt[0]?.cnt || 0),
        totalProjects: Number(projCnt[0]?.cnt || 0),
        activeSites: Number(activeSitesCnt[0]?.cnt || 0),
        pendingApprovals: Number(pendingApprSum[0]?.total || 0),
        recentSystemActivitiesCount: Number(activitiesCnt[0]?.cnt || 0),
        activeSessionsCount: Number(activeSessionsCnt[0]?.cnt || 0),
      },
      charts: {
        userActivityStats,
        departmentDistribution,
        moduleUsageStats,
        projectActivityOverview,
        loginActivityTrends,
      },
      recentActivities,
    });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Dashboard load failed.' });
  }
});

// ---------------------------------------------------------------------------
// 3. ADMIN ACCOUNT CREATION & MANAGEMENT
// ---------------------------------------------------------------------------
superAdminRouter.get('/admins', requireSuperAdmin, async (_req, res) => {
  try {
    const creator = db.$with('creator').as(
      db.select({ id: users.id, username: users.username }).from(users)
    );
    const rows = await db
      .with(creator)
      .select({
        adminId: adminAccounts.id,
        userId: adminAccounts.userId,
        employeeId: adminAccounts.employeeId,
        department: adminAccounts.department,
        designation: adminAccounts.designation,
        adminLevel: adminAccounts.adminLevel,
        status: adminAccounts.status,
        createdByUserId: adminAccounts.createdByUserId,
        createdAt: adminAccounts.createdAt,
        updatedAt: adminAccounts.updatedAt,
        username: users.username,
        email: users.email,
        fullName: users.fullName,
        phone: users.phone,
        lastLoginAt: users.lastLoginAt,
        lastActiveAt: users.lastActiveAt,
        createdByUsername: creator.username,
      })
      .from(adminAccounts)
      .innerJoin(users, eq(users.id, adminAccounts.userId))
      .leftJoin(creator, eq(creator.id, adminAccounts.createdByUserId))
      .orderBy(desc(adminAccounts.createdAt));

    const nowIso = new Date().toISOString();
    const pendingResets = await db
      .select({
        userId: passwordResetTokens.userId,
        createdAt: passwordResetTokens.createdAt,
        expiresAt: passwordResetTokens.expiresAt,
      })
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.status, 'Pending'))
      .orderBy(desc(passwordResetTokens.createdAt));
    const pendingMap = new Map<string, string>();
    for (const pr of pendingResets) {
      if (pr.expiresAt >= nowIso && !pendingMap.has(pr.userId)) {
        pendingMap.set(pr.userId, pr.createdAt);
      }
    }

    return res.json({
      admins: rows.map((r) => ({
        ...r,
        pendingPasswordReset: pendingMap.has(r.userId),
        passwordResetRequestedAt: pendingMap.get(r.userId) || null,
      })),
    });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed loading admins.' });
  }
});

superAdminRouter.post('/admins', requireSuperAdmin, async (req, res) => {
  try {
    const actor = req.auth!.user;
    const ip = getClientIp(req);
    const {
      fullName,
      employeeId,
      username,
      email,
      phone,
      password,
      confirmPassword,
      department,
      designation,
      status,
      adminLevel,
    } = req.body as Record<string, string | undefined>;

    const cleanName = (fullName || '').trim();
    const cleanEmpId = (employeeId || '').trim().toUpperCase();
    const cleanUsername = (username || '').trim();
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanPhone = (phone || '').trim();
    const cleanDept = (department || 'IT & Administration').trim();
    const cleanDesig = (designation || 'ERP Administrator').trim();
    const cleanStatus = status === 'Inactive' ? 'Inactive' : 'Active';
    const cleanLevel = adminLevel === 'Super Admin' ? 'Super Admin' : 'Admin';
    const roleId = cleanLevel === 'Super Admin' ? 'ROLE-SUPER-ADMIN' : 'ROLE-ADMIN';

    if (cleanName.length < 2) return res.status(400).json({ error: 'Full Name is required.' });
    if (!cleanEmpId) return res.status(400).json({ error: 'Employee ID is required.' });
    if (!cleanUsername || cleanUsername.length < 3 || /\s/.test(cleanUsername)) {
      return res.status(400).json({ error: 'Username must be at least 3 characters without spaces.' });
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Valid Official Email is required.' });
    }
    if (!password || password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ error: 'Password and Confirm Password do not match.' });
    }

    const conflicts = await db
      .select({ id: users.id })
      .from(users)
      .leftJoin(employees, eq(employees.userId, users.id))
      .where(
        or(
          sql`LOWER(${users.email}) = LOWER(${cleanEmail})`,
          sql`LOWER(${users.username}) = LOWER(${cleanUsername})`,
          sql`UPPER(${users.empCode}) = UPPER(${cleanEmpId})`,
          sql`UPPER(${employees.employeeId}) = UPPER(${cleanEmpId})`
        )
      )
      .limit(1);

    if (conflicts[0]) {
      return res.status(409).json({ error: 'Email, Username, or Employee ID already exists in the system.' });
    }

    const now = new Date().toISOString();
    const userId = `USR-ADM-${Date.now().toString().slice(-6)}`;
    const adminId = `ADM-${Date.now().toString().slice(-6)}`;
    const { salt, hash } = hashPassword(password);

    await db.transaction(async (tx) => {
      await tx.insert(users).values({
        id: userId,
        username: cleanUsername,
        email: cleanEmail,
        fullName: cleanName,
        passwordSalt: salt,
        passwordHash: hash,
        roleId,
        roleName: cleanLevel,
        organization: "SAM'S Solution India",
        city: 'Mumbai',
        phone: cleanPhone,
        empCode: cleanEmpId,
        status: cleanStatus,
        accountCompleted: 1,
        isSuperAdmin: cleanLevel === 'Super Admin' ? 1 : 0,
        createdAt: now,
        updatedAt: now,
      });

      await tx.insert(employees).values({
        id: `EMPREC-${userId}`,
        userId,
        employeeId: cleanEmpId,
        fullName: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        department: cleanDept,
        designation: cleanDesig,
        assignedProjectId: null,
        assignedProjectName: 'All Portfolio Projects',
        assignedSite: 'Mumbai HQ',
        roleId,
        status: cleanStatus,
        joiningDate: now.slice(0, 10),
        createdAt: now,
        updatedAt: now,
      });

      await tx.insert(adminAccounts).values({
        id: adminId,
        userId,
        employeeId: cleanEmpId,
        department: cleanDept,
        designation: cleanDesig,
        adminLevel: cleanLevel,
        status: cleanStatus,
        createdByUserId: actor.id,
        createdAt: now,
        updatedAt: now,
      });
    });

    await recordUserActivity({
      userId: actor.id,
      username: actor.username,
      userName: actor.full_name,
      employeeId: actor.emp_code,
      moduleKey: 'super_admin',
      moduleName: 'Admin Management',
      actionType: 'CREATE',
      description: `Created ${cleanLevel} account for ${cleanName} (${cleanEmpId})`,
      recordId: adminId,
      ipAddress: ip,
    });

    await recordAuditLog({
      actorUserId: actor.id,
      actorUsername: actor.username,
      action: 'CREATE_ADMIN_ACCOUNT',
      module: 'Admin Management',
      recordId: adminId,
      updatedValue: {
        userId,
        fullName: cleanName,
        employeeId: cleanEmpId,
        username: cleanUsername,
        email: cleanEmail,
        department: cleanDept,
        designation: cleanDesig,
        adminLevel: cleanLevel,
        status: cleanStatus,
      },
      result: 'Success',
      ipAddress: ip,
    });

    return res.status(201).json({ ok: true, adminId, userId });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to create admin account.' });
  }
});

superAdminRouter.patch('/admins/:id', requireSuperAdmin, async (req, res) => {
  try {
    const actor = req.auth!.user;
    const ip = getClientIp(req);
    const adminId = String(req.params.id || '');
    const { status, department, designation, adminLevel } = req.body as {
      status?: 'Active' | 'Inactive';
      department?: string;
      designation?: string;
      adminLevel?: 'Super Admin' | 'Admin';
    };

    const existingRows = await db
      .select()
      .from(adminAccounts)
      .where(or(eq(adminAccounts.id, adminId), eq(adminAccounts.userId, adminId)))
      .limit(1);
    const existing = existingRows[0];

    if (!existing) {
      return res.status(404).json({ error: 'Admin account not found.' });
    }

    if (existing.userId === actor.id && (status === 'Inactive' || adminLevel === 'Admin')) {
      return res.status(400).json({ error: 'You cannot deactivate or demote your own Super Admin account.' });
    }

    const nextStatus = status === 'Inactive' ? 'Inactive' : status === 'Active' ? 'Active' : existing.status;
    const nextLevel =
      adminLevel === 'Super Admin' || adminLevel === 'Admin' ? adminLevel : existing.adminLevel;
    const nextDept = (department || existing.department).trim();
    const nextDesig = (designation || existing.designation).trim();
    const nextRoleId = nextLevel === 'Super Admin' ? 'ROLE-SUPER-ADMIN' : 'ROLE-ADMIN';
    const now = new Date().toISOString();

    await db.transaction(async (tx) => {
      await tx
        .update(adminAccounts)
        .set({
          department: nextDept,
          designation: nextDesig,
          adminLevel: nextLevel,
          status: nextStatus,
          updatedAt: now,
        })
        .where(eq(adminAccounts.id, existing.id));

      await tx
        .update(users)
        .set({
          roleId: nextRoleId,
          roleName: nextLevel,
          isSuperAdmin: nextLevel === 'Super Admin' ? 1 : 0,
          status: nextStatus,
          updatedAt: now,
        })
        .where(eq(users.id, existing.userId));

      await tx
        .update(employees)
        .set({
          department: nextDept,
          designation: nextDesig,
          roleId: nextRoleId,
          status: nextStatus,
          updatedAt: now,
        })
        .where(eq(employees.userId, existing.userId));

      if (nextStatus === 'Inactive') {
        await tx
          .update(userSessions)
          .set({ status: 'Revoked', logoutAt: now })
          .where(and(eq(userSessions.userId, existing.userId), eq(userSessions.status, 'Active')));
      }
    });

    await recordAuditLog({
      actorUserId: actor.id,
      actorUsername: actor.username,
      action: 'UPDATE_ADMIN_ACCOUNT',
      module: 'Admin Management',
      recordId: existing.id,
      previousValue: existing,
      updatedValue: { department: nextDept, designation: nextDesig, adminLevel: nextLevel, status: nextStatus },
      result: 'Success',
      ipAddress: ip,
    });

    return res.json({ ok: true });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed updating admin account.' });
  }
});

// ---------------------------------------------------------------------------
// 4. EMPLOYEE & USER MANAGEMENT
// ---------------------------------------------------------------------------
superAdminRouter.get('/users', requireSuperAdmin, async (req, res) => {
  try {
    const search = String(req.query.search || '').trim().toLowerCase();
    const department = String(req.query.department || '').trim();
    const roleId = String(req.query.roleId || '').trim();
    const status = String(req.query.status || '').trim();
    const projectId = String(req.query.projectId || '').trim();
    const includeArchived = req.query.includeArchived === 'true';

    const rows = await db
      .select({
        id: users.id,
        username: users.username,
        email: users.email,
        fullName: users.fullName,
        roleId: users.roleId,
        roleName: roles.name,
        organization: users.organization,
        city: users.city,
        phone: users.phone,
        empCode: users.empCode,
        status: users.status,
        isSuperAdmin: users.isSuperAdmin,
        lastLoginAt: users.lastLoginAt,
        lastActiveAt: users.lastActiveAt,
        createdAt: users.createdAt,
        employeeId: employees.employeeId,
        department: employees.department,
        designation: employees.designation,
        assignedProjectId: employees.assignedProjectId,
        assignedProjectName: employees.assignedProjectName,
        assignedSite: employees.assignedSite,
        joiningDate: employees.joiningDate,
        activeSessions: sql<number>`(SELECT COUNT(*)::int FROM user_sessions s WHERE s.user_id = ${users.id} AND s.status = 'Active')`,
        activityCount: sql<number>`(SELECT COUNT(*)::int FROM user_activity_logs a WHERE a.user_id = ${users.id})`,
      })
      .from(users)
      .innerJoin(roles, eq(roles.id, users.roleId))
      .leftJoin(employees, eq(employees.userId, users.id))
      .orderBy(desc(users.createdAt));

    const nowIso = new Date().toISOString();
    const pendingResets = await db
      .select({
        userId: passwordResetTokens.userId,
        createdAt: passwordResetTokens.createdAt,
        expiresAt: passwordResetTokens.expiresAt,
      })
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.status, 'Pending'))
      .orderBy(desc(passwordResetTokens.createdAt));
    const pendingMap = new Map<string, string>();
    for (const pr of pendingResets) {
      if (pr.expiresAt >= nowIso && !pendingMap.has(pr.userId)) {
        pendingMap.set(pr.userId, pr.createdAt);
      }
    }

    const filtered = rows
      .filter((row) => {
        if (!includeArchived && row.status === 'Archived') return false;
        if (status && status !== 'All' && row.status !== status) return false;
        if (department && department !== 'All' && row.department !== department) return false;
        if (roleId && roleId !== 'All' && row.roleId !== roleId) return false;
        if (projectId && projectId !== 'All' && row.assignedProjectId !== projectId) return false;
        if (search) {
          const hay = `${row.fullName} ${row.username} ${row.email} ${row.employeeId || row.empCode} ${row.department || ''} ${row.designation || ''}`.toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      })
      .map((row) => ({
        ...row,
        pendingPasswordReset: pendingMap.has(row.id),
        passwordResetRequestedAt: pendingMap.get(row.id) || null,
      }));

    return res.json({ users: filtered });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed loading users.' });
  }
});

superAdminRouter.post('/users', requireSuperAdmin, async (req, res) => {
  try {
    const actor = req.auth!.user;
    const ip = getClientIp(req);
    const {
      fullName,
      employeeId,
      username,
      email,
      phone,
      password,
      department,
      designation,
      assignedProjectId,
      assignedSite,
      roleId,
      status,
      joiningDate,
      city,
    } = req.body as Record<string, string | undefined>;

    const cleanName = (fullName || '').trim();
    const cleanEmpId = (employeeId || `EMP-${Math.floor(100 + Math.random() * 899)}`).trim().toUpperCase();
    const cleanUsername = (username || '').trim();
    const cleanEmail = (email || '').trim().toLowerCase();
    const targetRoleId = (roleId || 'ROLE-EMPLOYEE').trim();

    if (cleanName.length < 2) return res.status(400).json({ error: 'Employee Name is required.' });
    if (!cleanUsername || cleanUsername.length < 3 || /\s/.test(cleanUsername)) {
      return res.status(400).json({ error: 'Username must be at least 3 characters without spaces.' });
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Valid Email is required.' });
    }
    if (!password || password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const roleRows = await db
      .select({ id: roles.id, name: roles.name, isSuperAdmin: roles.isSuperAdmin })
      .from(roles)
      .where(eq(roles.id, targetRoleId))
      .limit(1);
    const role = roleRows[0];
    if (!role) return res.status(400).json({ error: 'Invalid role selected.' });
    if (role.isSuperAdmin === 1) {
      return res.status(400).json({ error: 'Create Super Admin accounts via the dedicated Admin Accounts workflow.' });
    }

    const conflicts = await db
      .select({ id: users.id })
      .from(users)
      .leftJoin(employees, eq(employees.userId, users.id))
      .where(
        or(
          sql`LOWER(${users.email}) = LOWER(${cleanEmail})`,
          sql`LOWER(${users.username}) = LOWER(${cleanUsername})`,
          sql`UPPER(${employees.employeeId}) = UPPER(${cleanEmpId})`
        )
      )
      .limit(1);
    if (conflicts[0]) {
      return res.status(409).json({ error: 'Email, Username, or Employee ID already exists.' });
    }

    const projectRow = assignedProjectId
      ? (
          await db
            .select({ id: projects.id, name: projects.name, siteName: projects.siteName })
            .from(projects)
            .where(eq(projects.id, assignedProjectId))
            .limit(1)
        )[0]
      : undefined;

    const now = new Date().toISOString();
    const userId = `USR-${Date.now().toString().slice(-6)}`;
    const { salt, hash } = hashPassword(password);
    const cleanStatus = status === 'Inactive' || status === 'Suspended' ? status : 'Active';

    await db.transaction(async (tx) => {
      await tx.insert(users).values({
        id: userId,
        username: cleanUsername,
        email: cleanEmail,
        fullName: cleanName,
        passwordSalt: salt,
        passwordHash: hash,
        roleId: role.id,
        roleName: role.name,
        organization: "SAM'S Solution India",
        city: (city || 'Mumbai').trim(),
        phone: (phone || '').trim(),
        empCode: cleanEmpId,
        status: cleanStatus,
        accountCompleted: 1,
        isSuperAdmin: 0,
        createdAt: now,
        updatedAt: now,
      });

      await tx.insert(employees).values({
        id: `EMPREC-${userId}`,
        userId,
        employeeId: cleanEmpId,
        fullName: cleanName,
        email: cleanEmail,
        phone: (phone || '').trim(),
        department: (department || 'Engineering & Technical').trim(),
        designation: (designation || role.name).trim(),
        assignedProjectId: projectRow?.id || null,
        assignedProjectName: projectRow?.name || 'All Portfolio Sites',
        assignedSite: (assignedSite || projectRow?.siteName || 'Mumbai HQ').trim(),
        roleId: role.id,
        status: cleanStatus,
        joiningDate: (joiningDate || now.slice(0, 10)).trim(),
        createdAt: now,
        updatedAt: now,
      });

      if (role.id === 'ROLE-ADMIN') {
        await tx.insert(adminAccounts).values({
          id: `ADM-${Date.now().toString().slice(-6)}`,
          userId,
          employeeId: cleanEmpId,
          department: (department || 'IT & Administration').trim(),
          designation: (designation || 'Admin').trim(),
          adminLevel: 'Admin',
          status: cleanStatus === 'Active' ? 'Active' : 'Inactive',
          createdByUserId: actor.id,
          createdAt: now,
          updatedAt: now,
        });
      }
    });

    await recordUserActivity({
      userId: actor.id,
      username: actor.username,
      userName: actor.full_name,
      employeeId: actor.emp_code,
      moduleKey: 'super_admin',
      moduleName: 'User & Employee Management',
      actionType: 'CREATE',
      description: `Created employee account ${cleanName} (${cleanEmpId}) with role ${role.name}`,
      projectId: projectRow?.id || null,
      projectName: projectRow?.name || null,
      recordId: userId,
      ipAddress: ip,
    });

    await recordAuditLog({
      actorUserId: actor.id,
      actorUsername: actor.username,
      action: 'CREATE_EMPLOYEE_USER',
      module: 'User Management',
      recordId: userId,
      updatedValue: {
        fullName: cleanName,
        employeeId: cleanEmpId,
        email: cleanEmail,
        role: role.name,
        department,
        designation,
        assignedProjectId: projectRow?.id || null,
        status: cleanStatus,
      },
      result: 'Success',
      ipAddress: ip,
    });

    return res.status(201).json({ ok: true, userId });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to create employee.' });
  }
});

superAdminRouter.get('/users/:id', requireSuperAdmin, async (req, res) => {
  try {
    const userId = String(req.params.id || '');
    const profiles = await db
      .select({
        id: users.id,
        username: users.username,
        email: users.email,
        fullName: users.fullName,
        roleId: users.roleId,
        roleName: roles.name,
        organization: users.organization,
        city: users.city,
        phone: users.phone,
        empCode: users.empCode,
        status: users.status,
        isSuperAdmin: users.isSuperAdmin,
        lastLoginAt: users.lastLoginAt,
        lastActiveAt: users.lastActiveAt,
        createdAt: users.createdAt,
        employeeId: employees.employeeId,
        department: employees.department,
        designation: employees.designation,
        assignedProjectId: employees.assignedProjectId,
        assignedProjectName: employees.assignedProjectName,
        assignedSite: employees.assignedSite,
        joiningDate: employees.joiningDate,
      })
      .from(users)
      .innerJoin(roles, eq(roles.id, users.roleId))
      .leftJoin(employees, eq(employees.userId, users.id))
      .where(eq(users.id, userId))
      .limit(1);

    const profile = profiles[0];
    if (!profile) return res.status(404).json({ error: 'Employee / User not found.' });

    const [effective, userOverrides, sessions, activities] = await Promise.all([
      getUserEffectivePermissions(userId),
      db
        .select({
          moduleKey: modules.moduleKey,
          actionKey: permissions.actionKey,
          allowed: userPermissions.allowed,
        })
        .from(userPermissions)
        .innerJoin(modules, eq(modules.id, userPermissions.moduleId))
        .innerJoin(permissions, eq(permissions.id, userPermissions.permissionId))
        .where(eq(userPermissions.userId, userId)),
      db
        .select({
          id: userSessions.id,
          portal: userSessions.portal,
          ipAddress: userSessions.ipAddress,
          status: userSessions.status,
          loginAt: userSessions.loginAt,
          lastActiveAt: userSessions.lastActiveAt,
          logoutAt: userSessions.logoutAt,
        })
        .from(userSessions)
        .where(eq(userSessions.userId, userId))
        .orderBy(desc(userSessions.loginAt))
        .limit(10),
      db
        .select({
          id: userActivityLogs.id,
          moduleKey: userActivityLogs.moduleKey,
          moduleName: userActivityLogs.moduleName,
          actionType: userActivityLogs.actionType,
          description: userActivityLogs.description,
          projectName: userActivityLogs.projectName,
          ipAddress: userActivityLogs.ipAddress,
          createdAt: userActivityLogs.createdAt,
        })
        .from(userActivityLogs)
        .where(eq(userActivityLogs.userId, userId))
        .orderBy(desc(userActivityLogs.createdAt))
        .limit(25),
    ]);

    return res.json({
      profile,
      effectivePermissions: effective.permissions,
      userOverrides,
      sessions,
      activities,
    });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed loading user detail.' });
  }
});

superAdminRouter.patch('/users/:id', requireSuperAdmin, async (req, res) => {
  try {
    const actor = req.auth!.user;
    const ip = getClientIp(req);
    const userId = String(req.params.id || '');
    const existingRows = await db
      .select({
        user: users,
        employeeId: employees.employeeId,
        department: employees.department,
        empDesignation: employees.designation,
        assignedProjectId: employees.assignedProjectId,
        assignedProjectName: employees.assignedProjectName,
        assignedSite: employees.assignedSite,
        joiningDate: employees.joiningDate,
      })
      .from(users)
      .leftJoin(employees, eq(employees.userId, users.id))
      .where(eq(users.id, userId))
      .limit(1);

    const existingRow = existingRows[0];
    if (!existingRow) return res.status(404).json({ error: 'User not found.' });
    const existing = existingRow.user;

    const {
      fullName,
      email,
      phone,
      department,
      designation,
      assignedProjectId,
      assignedSite,
      roleId,
      status,
      joiningDate,
      city,
    } = req.body as Record<string, string | undefined>;

    if (existing.id === actor.id && (status === 'Inactive' || status === 'Suspended' || status === 'Archived')) {
      return res.status(403).json({ error: 'You cannot deactivate your own active Super Admin account.' });
    }
    if (existing.id === actor.id && roleId && roleId.trim() !== existing.roleId) {
      return res.status(403).json({ error: 'Users cannot modify their own assigned role.' });
    }

    const nextRoleId = (roleId || existing.roleId).trim();
    const roleRows = await db
      .select({ id: roles.id, name: roles.name, isSuperAdmin: roles.isSuperAdmin })
      .from(roles)
      .where(eq(roles.id, nextRoleId))
      .limit(1);
    const role = roleRows[0];
    if (!role) return res.status(400).json({ error: 'Invalid role selected.' });

    const cleanEmail = (email || existing.email).trim().toLowerCase();
    const emailConflict = await db
      .select({ id: users.id })
      .from(users)
      .where(and(sql`LOWER(${users.email}) = LOWER(${cleanEmail})`, ne(users.id, userId)))
      .limit(1);
    if (emailConflict[0]) return res.status(409).json({ error: 'Email ID is already assigned to another user.' });

    const nextProjectId =
      assignedProjectId !== undefined ? assignedProjectId || null : existingRow.assignedProjectId;
    const projectRow = nextProjectId
      ? (
          await db
            .select({ id: projects.id, name: projects.name, siteName: projects.siteName })
            .from(projects)
            .where(eq(projects.id, nextProjectId))
            .limit(1)
        )[0]
      : undefined;

    const nextName = (fullName || existing.fullName).trim();
    const nextPhone = phone !== undefined ? phone.trim() : existing.phone;
    const nextDept = (department || existingRow.department || 'Engineering & Technical').trim();
    const nextDesig = (designation || existingRow.empDesignation || existing.designation || role.name).trim();
    const nextProjectName = projectRow?.name || 'All Portfolio Sites';
    const nextSite =
      assignedSite !== undefined
        ? assignedSite.trim()
        : projectRow?.siteName || existingRow.assignedSite || 'Mumbai HQ';
    const nextStatus =
      status && ['Active', 'Inactive', 'Suspended', 'Archived'].includes(status)
        ? status
        : existing.status;
    const nextJoining = (joiningDate || existingRow.joiningDate || existing.createdAt.slice(0, 10)).trim();
    const nextCity = (city || existing.city || 'Mumbai').trim();
    const now = new Date().toISOString();

    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({
          fullName: nextName,
          email: cleanEmail,
          phone: nextPhone,
          roleId: role.id,
          roleName: role.name,
          designation: nextDesig,
          isSuperAdmin: role.isSuperAdmin,
          status: nextStatus,
          city: nextCity,
          updatedAt: now,
        })
        .where(eq(users.id, userId));

      await tx
        .insert(employees)
        .values({
          id: `EMPREC-${userId}`,
          userId,
          employeeId: existingRow.employeeId || existing.empCode || `EMP-${userId.slice(-4)}`,
          fullName: nextName,
          email: cleanEmail,
          phone: nextPhone,
          department: nextDept,
          designation: nextDesig,
          assignedProjectId: projectRow?.id || null,
          assignedProjectName: nextProjectName,
          assignedSite: nextSite,
          roleId: role.id,
          status: nextStatus,
          joiningDate: nextJoining,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: employees.userId,
          set: {
            fullName: nextName,
            email: cleanEmail,
            phone: nextPhone,
            department: nextDept,
            designation: nextDesig,
            assignedProjectId: projectRow?.id || null,
            assignedProjectName: nextProjectName,
            assignedSite: nextSite,
            roleId: role.id,
            status: nextStatus,
            joiningDate: nextJoining,
            updatedAt: now,
          },
        });

      if (role.isSuperAdmin === 1 || role.id === 'ROLE-ADMIN') {
        await tx
          .insert(adminAccounts)
          .values({
            id: `ADM-${userId}`,
            userId,
            employeeId: existingRow.employeeId || existing.empCode,
            department: nextDept,
            designation: nextDesig,
            adminLevel: role.isSuperAdmin === 1 ? 'Super Admin' : 'Admin',
            status: nextStatus === 'Active' ? 'Active' : 'Inactive',
            createdByUserId: actor.id,
            createdAt: now,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: adminAccounts.userId,
            set: {
              department: nextDept,
              designation: nextDesig,
              adminLevel: role.isSuperAdmin === 1 ? 'Super Admin' : 'Admin',
              status: nextStatus === 'Active' ? 'Active' : 'Inactive',
              updatedAt: now,
            },
          });
      }

      if (nextStatus !== 'Active') {
        await tx
          .update(userSessions)
          .set({ status: 'Revoked', logoutAt: now })
          .where(and(eq(userSessions.userId, userId), eq(userSessions.status, 'Active')));
      }
    });

    await recordUserActivity({
      userId: actor.id,
      username: actor.username,
      userName: actor.full_name,
      employeeId: actor.emp_code,
      moduleKey: 'super_admin',
      moduleName: 'User & Employee Management',
      actionType: 'UPDATE',
      description: `Updated employee ${nextName} (${role.name}, ${nextDept}, ${nextStatus})`,
      projectId: projectRow?.id || null,
      projectName: nextProjectName,
      recordId: userId,
      ipAddress: ip,
    });

    await recordAuditLog({
      actorUserId: actor.id,
      actorUsername: actor.username,
      action: 'UPDATE_EMPLOYEE_USER',
      module: 'User Management',
      recordId: userId,
      previousValue: {
        fullName: existing.fullName,
        roleId: existing.roleId,
        department: existingRow.department,
        designation: existingRow.empDesignation,
        assignedProjectId: existingRow.assignedProjectId,
        assignedSite: existingRow.assignedSite,
        status: existing.status,
      },
      updatedValue: {
        fullName: nextName,
        roleId: role.id,
        department: nextDept,
        designation: nextDesig,
        assignedProjectId: projectRow?.id || null,
        assignedSite: nextSite,
        status: nextStatus,
      },
      result: 'Success',
      ipAddress: ip,
    });

    return res.json({ ok: true });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed updating user.' });
  }
});

superAdminRouter.post('/users/:id/reset-password', requireSuperAdmin, async (req, res) => {
  try {
    const actor = req.auth!.user;
    const ip = getClientIp(req);
    const userId = String(req.params.id || '');
    const { newPassword } = req.body as { newPassword?: string };

    const targets = await db
      .select({
        id: users.id,
        username: users.username,
        fullName: users.fullName,
        roleId: users.roleId,
        isSuperAdmin: users.isSuperAdmin,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    const target = targets[0];
    if (!target) return res.status(404).json({ error: 'User not found.' });

    const minPwdLen =
      target.isSuperAdmin === 1 || target.roleId === 'ROLE-SUPER-ADMIN' || target.roleId === 'ROLE-ADMIN'
        ? 8
        : 6;
    if (!newPassword || newPassword.length < minPwdLen) {
      return res.status(400).json({ error: `New password must be at least ${minPwdLen} characters.` });
    }

    const { salt, hash } = hashPassword(newPassword);
    const now = new Date().toISOString();

    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ passwordSalt: salt, passwordHash: hash, updatedAt: now })
        .where(eq(users.id, userId));

      await tx
        .update(passwordResetTokens)
        .set({ status: 'Used', usedAt: now })
        .where(and(eq(passwordResetTokens.userId, userId), eq(passwordResetTokens.status, 'Pending')));

      await tx
        .update(userSessions)
        .set({ status: 'Revoked', logoutAt: now })
        .where(and(eq(userSessions.userId, userId), eq(userSessions.status, 'Active')));
    });

    await recordUserActivity({
      userId: actor.id,
      username: actor.username,
      userName: actor.full_name,
      employeeId: actor.emp_code,
      moduleKey: 'super_admin',
      moduleName: 'Security & Password Reset',
      actionType: 'ADMIN_ACTION',
      description: `Reset password for ${target.fullName} (@${target.username})`,
      recordId: userId,
      ipAddress: ip,
    });

    await recordAuditLog({
      actorUserId: actor.id,
      actorUsername: actor.username,
      action: 'RESET_USER_PASSWORD',
      module: 'User Management',
      recordId: userId,
      updatedValue: { targetUsername: target.username, sessionsRevoked: true },
      result: 'Success',
      ipAddress: ip,
    });

    return res.json({ ok: true });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed resetting password.' });
  }
});

superAdminRouter.delete('/users/:id', requireSuperAdmin, async (req, res) => {
  try {
    const actor = req.auth!.user;
    const ip = getClientIp(req);
    const userId = String(req.params.id || '');

    if (userId === actor.id) {
      return res.status(400).json({ error: 'Cannot delete or archive your own active Super Admin account.' });
    }

    const targets = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    const target = targets[0];
    if (!target) return res.status(404).json({ error: 'User not found.' });

    if (target.isSuperAdmin === 1 && (await getSuperAdminCount()) <= 1) {
      return res.status(400).json({ error: 'Cannot archive the last active Super Admin account.' });
    }

    const now = new Date().toISOString();
    await db.transaction(async (tx) => {
      await tx.update(users).set({ status: 'Archived', updatedAt: now }).where(eq(users.id, userId));
      await tx.update(employees).set({ status: 'Archived', updatedAt: now }).where(eq(employees.userId, userId));
      await tx.update(adminAccounts).set({ status: 'Inactive', updatedAt: now }).where(eq(adminAccounts.userId, userId));
      await tx
        .update(userSessions)
        .set({ status: 'Revoked', logoutAt: now })
        .where(and(eq(userSessions.userId, userId), eq(userSessions.status, 'Active')));
    });

    await recordUserActivity({
      userId: actor.id,
      username: actor.username,
      userName: actor.full_name,
      employeeId: actor.emp_code,
      moduleKey: 'super_admin',
      moduleName: 'User & Employee Management',
      actionType: 'DELETE',
      description: `Archived account for ${target.fullName} (@${target.username})`,
      recordId: userId,
      ipAddress: ip,
    });

    await recordAuditLog({
      actorUserId: actor.id,
      actorUsername: actor.username,
      action: 'ARCHIVE_USER_ACCOUNT',
      module: 'User Management',
      recordId: userId,
      previousValue: { status: target.status, role: target.roleName },
      updatedValue: { status: 'Archived' },
      result: 'Success',
      ipAddress: ip,
    });

    return res.json({ ok: true });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed archiving user.' });
  }
});

// ---------------------------------------------------------------------------
// 5. MODULES, ROLES & PERMISSION MANAGEMENT
// ---------------------------------------------------------------------------
superAdminRouter.get('/modules', requireSuperAdmin, async (_req, res) => {
  try {
    const [moduleRows, permRows] = await Promise.all([
      db
        .select({
          id: modules.id,
          moduleKey: modules.moduleKey,
          name: modules.name,
          category: modules.category,
          description: modules.description,
          displayOrder: modules.displayOrder,
          isActive: modules.isActive,
          usageCount: sql<number>`COUNT(${userActivityLogs.id})::int`,
        })
        .from(modules)
        .leftJoin(userActivityLogs, eq(userActivityLogs.moduleKey, modules.moduleKey))
        .groupBy(modules.id)
        .orderBy(asc(modules.displayOrder)),
      db
        .select({
          id: permissions.id,
          actionKey: permissions.actionKey,
          label: permissions.label,
          description: permissions.description,
        })
        .from(permissions),
    ]);

    return res.json({ modules: moduleRows, permissions: permRows });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed loading modules.' });
  }
});

superAdminRouter.patch('/modules/:id', requireSuperAdmin, async (req, res) => {
  try {
    const actor = req.auth!.user;
    const ip = getClientIp(req);
    const modId = String(req.params.id || '');
    const { isActive } = req.body as { isActive?: boolean };

    const existingRows = await db
      .select()
      .from(modules)
      .where(or(eq(modules.id, modId), eq(modules.moduleKey, modId)))
      .limit(1);
    const existing = existingRows[0];
    if (!existing) return res.status(404).json({ error: 'Module not found.' });

    const nextActive = isActive ? 1 : 0;
    await db.update(modules).set({ isActive: nextActive }).where(eq(modules.id, existing.id));

    await recordAuditLog({
      actorUserId: actor.id,
      actorUsername: actor.username,
      action: 'TOGGLE_MODULE_ACCESSIBILITY',
      module: 'Module Access Management',
      recordId: existing.moduleKey,
      previousValue: { isActive: existing.isActive === 1 },
      updatedValue: { isActive: nextActive === 1 },
      result: 'Success',
      ipAddress: ip,
    });

    return res.json({ ok: true });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed toggling module.' });
  }
});

superAdminRouter.get('/roles', requireSuperAdmin, async (_req, res) => {
  try {
    const [roleRows, rpRows] = await Promise.all([
      db
        .select({
          id: roles.id,
          name: roles.name,
          slug: roles.slug,
          description: roles.description,
          isSystem: roles.isSystem,
          isSuperAdmin: roles.isSuperAdmin,
          createdAt: roles.createdAt,
          updatedAt: roles.updatedAt,
          userCount: sql<number>`(SELECT COUNT(*)::int FROM users u WHERE u.role_id = ${roles.id} AND u.status != 'Archived')`,
        })
        .from(roles)
        .orderBy(desc(roles.isSuperAdmin), desc(roles.isSystem), asc(roles.name)),
      db
        .select({
          roleId: rolePermissions.roleId,
          moduleKey: modules.moduleKey,
          actionKey: permissions.actionKey,
          allowed: rolePermissions.allowed,
        })
        .from(rolePermissions)
        .innerJoin(modules, eq(modules.id, rolePermissions.moduleId))
        .innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId)),
    ]);

    const matrixByRole: Record<string, Record<string, Record<string, boolean>>> = {};
    for (const r of roleRows) {
      matrixByRole[r.id] = {};
      for (const m of ERP_MODULES_SEED) {
        matrixByRole[r.id][m.moduleKey] = {};
        for (const a of PERMISSION_ACTIONS) {
          matrixByRole[r.id][m.moduleKey][a.actionKey] = r.isSuperAdmin === 1;
        }
      }
    }

    for (const row of rpRows) {
      if (matrixByRole[row.roleId]?.[row.moduleKey]) {
        matrixByRole[row.roleId][row.moduleKey][row.actionKey] = row.allowed === 1;
      }
    }

    return res.json({
      roles: roleRows.map((r) => ({
        ...r,
        isSystem: r.isSystem === 1,
        isSuperAdmin: r.isSuperAdmin === 1,
        permissions: matrixByRole[r.id],
      })),
    });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed loading roles.' });
  }
});

superAdminRouter.post('/roles', requireSuperAdmin, async (req, res) => {
  try {
    const actor = req.auth!.user;
    const ip = getClientIp(req);
    const { name, description, permissions: permPayload } = req.body as {
      name?: string;
      description?: string;
      permissions?: Record<string, Record<string, boolean>>;
    };

    const cleanName = (name || '').trim();
    if (cleanName.length < 2) {
      return res.status(400).json({ error: 'Role name must be at least 2 characters.' });
    }
    const slug = cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    const conflicts = await db
      .select({ id: roles.id })
      .from(roles)
      .where(or(sql`LOWER(${roles.name}) = LOWER(${cleanName})`, eq(roles.slug, slug)))
      .limit(1);
    if (conflicts[0]) {
      return res.status(409).json({ error: 'A role with this name already exists.' });
    }

    const now = new Date().toISOString();
    const roleId = `ROLE-CUSTOM-${Date.now().toString().slice(-6)}`;
    const [moduleRows, permRows] = await Promise.all([
      db.select({ id: modules.id, moduleKey: modules.moduleKey }).from(modules),
      db.select({ id: permissions.id, actionKey: permissions.actionKey }).from(permissions),
    ]);

    await db.transaction(async (tx) => {
      await tx.insert(roles).values({
        id: roleId,
        name: cleanName,
        slug,
        description: (description || '').trim(),
        isSystem: 0,
        isSuperAdmin: 0,
        createdAt: now,
        updatedAt: now,
      });

      const rpInserts = [];
      for (const m of moduleRows) {
        for (const p of permRows) {
          const allowed = permPayload?.[m.moduleKey]?.[p.actionKey] ? 1 : 0;
          rpInserts.push({
            id: `RP-${roleId}-${m.moduleKey}-${p.actionKey}`,
            roleId,
            moduleId: m.id,
            permissionId: p.id,
            allowed,
            updatedAt: now,
          });
        }
      }
      if (rpInserts.length > 0) {
        await tx.insert(rolePermissions).values(rpInserts);
      }
    });

    await recordAuditLog({
      actorUserId: actor.id,
      actorUsername: actor.username,
      action: 'CREATE_CUSTOM_ROLE',
      module: 'RBAC Roles',
      recordId: roleId,
      updatedValue: { name: cleanName, description },
      result: 'Success',
      ipAddress: ip,
    });

    return res.status(201).json({ ok: true, roleId });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed creating role.' });
  }
});

superAdminRouter.put('/roles/:id/permissions', requireSuperAdmin, async (req, res) => {
  try {
    const actor = req.auth!.user;
    const ip = getClientIp(req);
    const roleId = String(req.params.id || '');
    const { permissions: permPayload } = req.body as {
      permissions?: Record<string, Record<string, boolean>>;
    };

    const roleRows = await db.select().from(roles).where(eq(roles.id, roleId)).limit(1);
    const role = roleRows[0];
    if (!role) return res.status(404).json({ error: 'Role not found.' });
    if (role.isSuperAdmin === 1) {
      return res.status(400).json({
        error: 'Super Admin automatically holds full permissions across all modules and cannot be restricted.',
      });
    }
    if (roleId === actor.role_id) {
      return res.status(403).json({
        error: 'Users cannot modify permissions of their own currently assigned role.',
      });
    }

    const [moduleRows, permRows] = await Promise.all([
      db.select({ id: modules.id, moduleKey: modules.moduleKey }).from(modules),
      db.select({ id: permissions.id, actionKey: permissions.actionKey }).from(permissions),
    ]);
    const now = new Date().toISOString();

    await db.transaction(async (tx) => {
      for (const m of moduleRows) {
        for (const p of permRows) {
          const allowed = permPayload?.[m.moduleKey]?.[p.actionKey] ? 1 : 0;
          await tx
            .insert(rolePermissions)
            .values({
              id: `RP-${roleId}-${m.moduleKey}-${p.actionKey}`,
              roleId,
              moduleId: m.id,
              permissionId: p.id,
              allowed,
              updatedAt: now,
            })
            .onConflictDoUpdate({
              target: [rolePermissions.roleId, rolePermissions.moduleId, rolePermissions.permissionId],
              set: { allowed, updatedAt: now },
            });
        }
      }
      await tx.update(roles).set({ updatedAt: now }).where(eq(roles.id, roleId));
    });

    await recordUserActivity({
      userId: actor.id,
      username: actor.username,
      userName: actor.full_name,
      employeeId: actor.emp_code,
      moduleKey: 'super_admin',
      moduleName: 'RBAC Permission Matrix',
      actionType: 'UPDATE',
      description: `Updated module permission matrix for role "${role.name}"`,
      recordId: roleId,
      ipAddress: ip,
    });

    await recordAuditLog({
      actorUserId: actor.id,
      actorUsername: actor.username,
      action: 'UPDATE_ROLE_PERMISSIONS',
      module: 'RBAC Roles',
      recordId: roleId,
      updatedValue: { roleName: role.name, matrixUpdated: true },
      result: 'Success',
      ipAddress: ip,
    });

    return res.json({ ok: true });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed saving role permissions.' });
  }
});

superAdminRouter.delete('/roles/:id', requireSuperAdmin, async (req, res) => {
  try {
    const actor = req.auth!.user;
    const ip = getClientIp(req);
    const roleId = String(req.params.id || '');
    const roleRows = await db.select().from(roles).where(eq(roles.id, roleId)).limit(1);
    const role = roleRows[0];

    if (!role) return res.status(404).json({ error: 'Role not found.' });
    if (role.isSystem === 1) {
      return res.status(400).json({ error: 'Built-in system roles cannot be deleted.' });
    }

    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ roleId: 'ROLE-EMPLOYEE', roleName: 'Employee' })
        .where(eq(users.roleId, roleId));
      await tx
        .update(employees)
        .set({ roleId: 'ROLE-EMPLOYEE' })
        .where(eq(employees.roleId, roleId));
      await tx.delete(roles).where(eq(roles.id, roleId));
    });

    await recordAuditLog({
      actorUserId: actor.id,
      actorUsername: actor.username,
      action: 'DELETE_CUSTOM_ROLE',
      module: 'RBAC Roles',
      recordId: roleId,
      previousValue: { name: role.name },
      result: 'Success',
      ipAddress: ip,
    });

    return res.json({ ok: true });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed deleting role.' });
  }
});

superAdminRouter.get('/users/:id/permissions', requireSuperAdmin, async (req, res) => {
  try {
    const userId = String(req.params.id || '');
    const effective = await getUserEffectivePermissions(userId);
    return res.json(effective);
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed loading permissions.' });
  }
});

superAdminRouter.put('/users/:id/permissions', requireSuperAdmin, async (req, res) => {
  try {
    const actor = req.auth!.user;
    const ip = getClientIp(req);
    const userId = String(req.params.id || '');
    const { permissions: permPayload } = req.body as {
      permissions?: Record<string, Record<string, boolean>>;
    };

    const targets = await db
      .select({
        id: users.id,
        username: users.username,
        fullName: users.fullName,
        isSuperAdmin: users.isSuperAdmin,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    const target = targets[0];
    if (!target) return res.status(404).json({ error: 'User not found.' });
    if (target.id === actor.id) {
      return res.status(403).json({ error: 'Users cannot modify their own permissions.' });
    }
    if (target.isSuperAdmin === 1) {
      return res.status(400).json({ error: 'Super Admin accounts automatically retain full permissions.' });
    }

    const [moduleRows, permRows] = await Promise.all([
      db.select({ id: modules.id, moduleKey: modules.moduleKey }).from(modules),
      db.select({ id: permissions.id, actionKey: permissions.actionKey }).from(permissions),
    ]);
    const now = new Date().toISOString();

    await db.transaction(async (tx) => {
      await tx.delete(userPermissions).where(eq(userPermissions.userId, userId));
      const inserts = [];
      for (const m of moduleRows) {
        for (const p of permRows) {
          const val = permPayload?.[m.moduleKey]?.[p.actionKey];
          if (typeof val === 'boolean') {
            inserts.push({
              id: `UP-${userId}-${m.moduleKey}-${p.actionKey}`,
              userId,
              moduleId: m.id,
              permissionId: p.id,
              allowed: val ? 1 : 0,
              grantedByUserId: actor.id,
              updatedAt: now,
            });
          }
        }
      }
      if (inserts.length > 0) {
        await tx.insert(userPermissions).values(inserts);
      }
    });

    await recordUserActivity({
      userId: actor.id,
      username: actor.username,
      userName: actor.full_name,
      employeeId: actor.emp_code,
      moduleKey: 'super_admin',
      moduleName: 'User Permissions',
      actionType: 'UPDATE',
      description: `Assigned custom module permissions for ${target.fullName} (@${target.username})`,
      recordId: userId,
      ipAddress: ip,
    });

    await recordAuditLog({
      actorUserId: actor.id,
      actorUsername: actor.username,
      action: 'UPDATE_USER_PERMISSIONS',
      module: 'Module Access Management',
      recordId: userId,
      updatedValue: { targetUsername: target.username },
      result: 'Success',
      ipAddress: ip,
    });

    return res.json({ ok: true });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed saving user permissions.' });
  }
});

// ---------------------------------------------------------------------------
// 6. SYSTEM ENTITIES (PROJECTS, SITES, DEPARTMENTS, SESSIONS, LOGIN ATTEMPTS)
// ---------------------------------------------------------------------------
superAdminRouter.get('/system-entities', requireSuperAdmin, async (_req, res) => {
  try {
    const [projRows, deptRows, sessionRows, attemptRows] = await Promise.all([
      db
        .select({
          id: projects.id,
          code: projects.code,
          name: projects.name,
          city: projects.city,
          location: projects.location,
          site_name: projects.siteName,
          status: projects.status,
          progress: projects.progress,
          workforce_count: projects.workforceCount,
          pending_approvals_count: projects.pendingApprovalsCount,
          is_custom: projects.isCustom,
          updated_at: projects.updatedAt,
          assignedEmployees: sql<number>`COUNT(${employees.id})::int`,
        })
        .from(projects)
        .leftJoin(
          employees,
          and(eq(employees.assignedProjectId, projects.id), ne(employees.status, 'Archived'))
        )
        .groupBy(projects.id)
        .orderBy(asc(projects.code)),
      db
        .select({
          id: departments.id,
          name: departments.name,
          code: departments.code,
          head_name: departments.headName,
          description: departments.description,
          created_at: departments.createdAt,
          memberCount: sql<number>`COUNT(${employees.id})::int`,
        })
        .from(departments)
        .leftJoin(
          employees,
          and(eq(employees.department, departments.name), ne(employees.status, 'Archived'))
        )
        .groupBy(departments.id)
        .orderBy(asc(departments.name)),
      db
        .select({
          id: userSessions.id,
          userId: userSessions.userId,
          portal: userSessions.portal,
          ipAddress: userSessions.ipAddress,
          userAgent: userSessions.userAgent,
          status: userSessions.status,
          loginAt: userSessions.loginAt,
          lastActiveAt: userSessions.lastActiveAt,
          logoutAt: userSessions.logoutAt,
          expiresAt: userSessions.expiresAt,
          username: users.username,
          fullName: users.fullName,
          roleName: users.roleName,
        })
        .from(userSessions)
        .innerJoin(users, eq(users.id, userSessions.userId))
        .orderBy(desc(userSessions.loginAt))
        .limit(60),
      db
        .select({
          id: loginAttempts.id,
          loginIdentifier: loginAttempts.loginIdentifier,
          portal: loginAttempts.portal,
          ipAddress: loginAttempts.ipAddress,
          success: loginAttempts.success,
          failureReason: loginAttempts.failureReason,
          attemptedAt: loginAttempts.attemptedAt,
        })
        .from(loginAttempts)
        .orderBy(desc(loginAttempts.attemptedAt))
        .limit(60),
    ]);

    return res.json({
      projects: projRows,
      departments: deptRows,
      sessions: sessionRows,
      loginAttempts: attemptRows,
    });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed loading entities.' });
  }
});

superAdminRouter.post('/projects', requireSuperAdmin, async (req, res) => {
  try {
    const actor = req.auth!.user;
    const ip = getClientIp(req);
    const { code, name, city, location, siteName, status, progress, workforceCount, pendingApprovalsCount } =
      req.body as Record<string, any>;

    const cleanCode = String(code || '').trim().toUpperCase();
    const cleanName = String(name || '').trim();
    const cleanCity = String(city || 'Mumbai').trim();
    const cleanLoc = String(location || cleanCity).trim();
    const cleanSite = String(siteName || `${cleanName} Site`).trim();

    if (!cleanCode || !cleanName) {
      return res.status(400).json({ error: 'Project Code and Project Name are required.' });
    }

    const conflict = await db
      .select({ id: projects.id })
      .from(projects)
      .where(sql`UPPER(${projects.code}) = ${cleanCode}`)
      .limit(1);
    if (conflict[0]) return res.status(409).json({ error: 'Project Code already exists.' });

    const id = `PRJ-${cleanCode.replace(/[^A-Z0-9-]/g, '')}-${Date.now().toString().slice(-3)}`;
    const now = new Date().toISOString();

    await db.insert(projects).values({
      id,
      code: cleanCode,
      name: cleanName,
      city: cleanCity,
      location: cleanLoc,
      siteName: cleanSite,
      status: String(status || 'On Track'),
      progress: Number(progress || 0),
      workforceCount: Number(workforceCount || 0),
      pendingApprovalsCount: Number(pendingApprovalsCount || 0),
      isCustom: 1,
      createdByUserId: actor.id,
      createdAt: now,
      updatedAt: now,
    });

    await recordAuditLog({
      actorUserId: actor.id,
      actorUsername: actor.username,
      action: 'CREATE_PROJECT_SITE',
      module: 'System Administration',
      recordId: id,
      updatedValue: { code: cleanCode, name: cleanName, city: cleanCity, siteName: cleanSite },
      result: 'Success',
      ipAddress: ip,
    });

    return res.status(201).json({ ok: true, id });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed creating project.' });
  }
});

superAdminRouter.patch('/projects/:id', requireSuperAdmin, async (req, res) => {
  try {
    const actor = req.auth!.user;
    const ip = getClientIp(req);
    const id = String(req.params.id || '');
    const existingRows = await db.select().from(projects).where(eq(projects.id, id)).limit(1);
    const existing = existingRows[0];
    if (!existing) return res.status(404).json({ error: 'Project not found.' });

    const { name, city, location, siteName, status, progress, workforceCount, pendingApprovalsCount } =
      req.body as Record<string, any>;

    const nextName = String(name ?? existing.name).trim();
    const nextCity = String(city ?? existing.city).trim();
    const nextLoc = String(location ?? existing.location).trim();
    const nextSite = String(siteName ?? existing.siteName).trim();
    const nextStatus = String(status ?? existing.status).trim();
    const nextProgress = Number(progress ?? existing.progress);
    const nextWorkforce = Number(workforceCount ?? existing.workforceCount);
    const nextPending = Number(pendingApprovalsCount ?? existing.pendingApprovalsCount);
    const now = new Date().toISOString();

    await db.transaction(async (tx) => {
      await tx
        .update(projects)
        .set({
          name: nextName,
          city: nextCity,
          location: nextLoc,
          siteName: nextSite,
          status: nextStatus,
          progress: nextProgress,
          workforceCount: nextWorkforce,
          pendingApprovalsCount: nextPending,
          updatedAt: now,
        })
        .where(eq(projects.id, id));

      await tx
        .update(employees)
        .set({ assignedProjectName: nextName })
        .where(eq(employees.assignedProjectId, id));
    });

    await recordAuditLog({
      actorUserId: actor.id,
      actorUsername: actor.username,
      action: 'UPDATE_PROJECT_SITE',
      module: 'System Administration',
      recordId: id,
      previousValue: { name: existing.name, siteName: existing.siteName, status: existing.status },
      updatedValue: { name: nextName, siteName: nextSite, status: nextStatus },
      result: 'Success',
      ipAddress: ip,
    });

    return res.json({ ok: true });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed updating project.' });
  }
});

superAdminRouter.post('/departments', requireSuperAdmin, async (req, res) => {
  try {
    const actor = req.auth!.user;
    const ip = getClientIp(req);
    const { name, code, headName, description } = req.body as Record<string, string | undefined>;
    const cleanName = (name || '').trim();
    const cleanCode = (code || '').trim().toUpperCase();

    if (!cleanName || !cleanCode) {
      return res.status(400).json({ error: 'Department Name and Code are required.' });
    }
    const conflict = await db
      .select({ id: departments.id })
      .from(departments)
      .where(
        or(
          sql`LOWER(${departments.name}) = LOWER(${cleanName})`,
          sql`UPPER(${departments.code}) = UPPER(${cleanCode})`
        )
      )
      .limit(1);
    if (conflict[0]) return res.status(409).json({ error: 'Department Name or Code already exists.' });

    const id = `DEPT-${cleanCode}-${Date.now().toString().slice(-3)}`;
    await db.insert(departments).values({
      id,
      name: cleanName,
      code: cleanCode,
      headName: (headName || '').trim(),
      description: (description || '').trim(),
      createdAt: new Date().toISOString(),
    });

    await recordAuditLog({
      actorUserId: actor.id,
      actorUsername: actor.username,
      action: 'CREATE_DEPARTMENT',
      module: 'System Administration',
      recordId: id,
      updatedValue: { name: cleanName, code: cleanCode, headName },
      result: 'Success',
      ipAddress: ip,
    });

    return res.status(201).json({ ok: true, id });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed creating department.' });
  }
});

superAdminRouter.post('/sessions/:id/revoke', requireSuperAdmin, async (req, res) => {
  try {
    const actor = req.auth!.user;
    const ip = getClientIp(req);
    const sessionId = String(req.params.id || '');
    if (sessionId === req.auth!.sessionId) {
      return res.status(400).json({ error: 'Use Logout to end your own current session.' });
    }
    const now = new Date().toISOString();
    await db
      .update(userSessions)
      .set({ status: 'Revoked', logoutAt: now })
      .where(eq(userSessions.id, sessionId));

    await recordAuditLog({
      actorUserId: actor.id,
      actorUsername: actor.username,
      action: 'REVOKE_USER_SESSION',
      module: 'Session Security',
      recordId: sessionId,
      result: 'Success',
      ipAddress: ip,
    });

    return res.json({ ok: true });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed revoking session.' });
  }
});

// ---------------------------------------------------------------------------
// 7. USER ACTIVITY HISTORY & IMMUTABLE AUDIT LOGS
// ---------------------------------------------------------------------------
superAdminRouter.get('/activities', requireSuperAdmin, async (req, res) => {
  try {
    const search = String(req.query.search || '').trim().toLowerCase();
    const moduleKey = String(req.query.moduleKey || '').trim();
    const actionType = String(req.query.actionType || '').trim();
    const projectId = String(req.query.projectId || '').trim();
    const userId = String(req.query.userId || '').trim();
    const startDate = String(req.query.startDate || '').trim();
    const endDate = String(req.query.endDate || '').trim();
    const limit = Math.min(500, Math.max(10, Number(req.query.limit || 200)));

    const rows = await db
      .select({
        id: userActivityLogs.id,
        userId: userActivityLogs.userId,
        username: userActivityLogs.username,
        userName: userActivityLogs.userName,
        employeeId: userActivityLogs.employeeId,
        moduleKey: userActivityLogs.moduleKey,
        moduleName: userActivityLogs.moduleName,
        actionType: userActivityLogs.actionType,
        description: userActivityLogs.description,
        projectId: userActivityLogs.projectId,
        projectName: userActivityLogs.projectName,
        siteName: userActivityLogs.siteName,
        recordId: userActivityLogs.recordId,
        ipAddress: userActivityLogs.ipAddress,
        createdAt: userActivityLogs.createdAt,
      })
      .from(userActivityLogs)
      .orderBy(desc(userActivityLogs.createdAt))
      .limit(limit);

    const filtered = rows.filter((r) => {
      if (userId && r.userId !== userId) return false;
      if (moduleKey && moduleKey !== 'All' && r.moduleKey !== moduleKey) return false;
      if (actionType && actionType !== 'All' && r.actionType !== actionType) return false;
      if (projectId && projectId !== 'All' && r.projectId !== projectId) return false;
      const day = String(r.createdAt || '').slice(0, 10);
      if (startDate && day < startDate) return false;
      if (endDate && day > endDate) return false;
      if (search) {
        const hay = `${r.userName} ${r.username} ${r.employeeId} ${r.description} ${r.moduleName} ${r.projectName || ''}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    return res.json({ activities: filtered });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed loading activities.' });
  }
});

superAdminRouter.get('/audit-logs', requireSuperAdmin, async (req, res) => {
  try {
    const search = String(req.query.search || '').trim().toLowerCase();
    const moduleFilter = String(req.query.module || '').trim();
    const resultFilter = String(req.query.result || '').trim();
    const startDate = String(req.query.startDate || '').trim();
    const endDate = String(req.query.endDate || '').trim();
    const limit = Math.min(500, Math.max(10, Number(req.query.limit || 200)));

    const rows = await db
      .select({
        id: auditLogs.id,
        actorUserId: auditLogs.actorUserId,
        actorUsername: auditLogs.actorUsername,
        action: auditLogs.action,
        module: auditLogs.module,
        recordId: auditLogs.recordId,
        previousValue: auditLogs.previousValue,
        updatedValue: auditLogs.updatedValue,
        result: auditLogs.result,
        ipAddress: auditLogs.ipAddress,
        createdAt: auditLogs.createdAt,
      })
      .from(auditLogs)
      .orderBy(desc(auditLogs.createdAt))
      .limit(limit);

    const filtered = rows.filter((r) => {
      if (moduleFilter && moduleFilter !== 'All' && r.module !== moduleFilter) return false;
      if (resultFilter && resultFilter !== 'All' && r.result !== resultFilter) return false;
      const day = String(r.createdAt || '').slice(0, 10);
      if (startDate && day < startDate) return false;
      if (endDate && day > endDate) return false;
      if (search) {
        const hay = `${r.actorUsername} ${r.action} ${r.module} ${r.recordId || ''} ${r.previousValue || ''} ${r.updatedValue || ''}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    return res.json({ auditLogs: filtered });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed loading audit logs.' });
  }
});

// ---------------------------------------------------------------------------
// 8. REGULAR ERP AUTHENTICATED PERMISSION & ACTIVITY ENDPOINTS
// ---------------------------------------------------------------------------
erpRbacRouter.get('/my-permissions', requireAuth, async (req, res) => {
  try {
    const user = req.auth!.user;
    const effective = await getUserEffectivePermissions(user.id);
    return res.json({
      ok: true,
      user: await sanitizeUserRow(user),
      ...effective,
    });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed loading permissions.' });
  }
});

const ACTION_TO_REQUIRED_PERMISSION: Record<string, PermissionActionKey> = {
  MODULE_ACCESS: 'view',
  CREATE: 'create',
  UPDATE: 'edit',
  DELETE: 'delete',
  APPROVAL_SUBMIT: 'create',
  APPROVAL_COMPLETE: 'approve',
  UPLOAD: 'create',
  EXPORT: 'export',
  PROJECT_ACTIVITY: 'edit',
};

erpRbacRouter.post('/activity', requireAuth, async (req, res) => {
  try {
    const { user } = req.auth!;
    const ip = getClientIp(req);
    const {
      moduleKey,
      moduleName,
      actionType,
      description,
      projectId,
      projectName,
      siteName,
      recordId,
    } = req.body as Record<string, string | undefined>;

    const cleanModuleKey = normalizeModuleKey((moduleKey || 'pmo').trim());
    const cleanActionType = (actionType || 'MODULE_ACCESS').trim().toUpperCase();
    const cleanDesc = (description || 'Accessed ERP workspace').trim();

    const requiredPerm = ACTION_TO_REQUIRED_PERMISSION[cleanActionType] || 'view';
    const effective = await getUserEffectivePermissions(user.id);

    if (!effective.isSuperAdmin && effective.permissions[cleanModuleKey]) {
      if (!effective.permissions[cleanModuleKey][requiredPerm]) {
        await recordAuditLog({
          actorUserId: user.id,
          actorUsername: user.username,
          action: `ERP_ACTION_DENIED_${cleanActionType}`,
          module: moduleName || cleanModuleKey,
          recordId: recordId || null,
          result: 'Denied',
          ipAddress: ip,
        });
        return res.status(403).json({
          error: `Your role does not permit "${requiredPerm}" in ${moduleName || cleanModuleKey}.`,
        });
      }
    }

    await recordUserActivity({
      userId: user.id,
      username: user.username,
      userName: user.full_name,
      employeeId: user.emp_code,
      moduleKey: cleanModuleKey,
      moduleName: moduleName || cleanModuleKey,
      actionType: cleanActionType,
      description: cleanDesc,
      projectId: projectId || null,
      projectName: projectName || null,
      siteName: siteName || null,
      recordId: recordId || null,
      ipAddress: ip,
    });

    if (['CREATE', 'UPDATE', 'DELETE', 'APPROVAL_COMPLETE', 'UPLOAD'].includes(cleanActionType)) {
      await recordAuditLog({
        actorUserId: user.id,
        actorUsername: user.username,
        action: `ERP_${cleanActionType}`,
        module: moduleName || cleanModuleKey,
        recordId: recordId || null,
        updatedValue: { description: cleanDesc, projectId, projectName },
        result: 'Success',
        ipAddress: ip,
      });
    }

    return res.json({ ok: true });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed logging activity.' });
  }
});
