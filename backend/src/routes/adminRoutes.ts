import express from 'express';
import crypto from 'crypto';
import { and, asc, desc, eq, ne, or, sql } from 'drizzle-orm';
import { db } from '../config/database.ts';
import {
  adminAccounts,
  departments,
  employees,
  passwordResetTokens,
  projects,
  roles,
  userSessions,
  users,
} from '../../../src/db/schema.ts';
import { requireAdminOrSuperAdmin } from '../middleware/authMiddleware.ts';
import { recordAuditLog, recordUserActivity } from '../utils/activityLogger.ts';
import { getClientIp, hashPassword } from '../utils/crypto.ts';

export const adminRouter = express.Router();

adminRouter.use(requireAdminOrSuperAdmin);

adminRouter.get('/users', async (req, res) => {
  try {
    const actorIsSuper = Boolean(req.auth?.isSuperAdmin);
    const nowIso = new Date().toISOString();

    const [userRows, roleRows, deptRows, projRows, pendingResetRows] = await Promise.all([
      db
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
        .where(ne(users.status, 'Archived'))
        .orderBy(desc(users.createdAt)),
      db
        .select({
          id: roles.id,
          name: roles.name,
          slug: roles.slug,
          description: roles.description,
          isSuperAdmin: roles.isSuperAdmin,
        })
        .from(roles)
        .orderBy(desc(roles.isSystem), asc(roles.name)),
      db
        .select({
          id: departments.id,
          name: departments.name,
          code: departments.code,
        })
        .from(departments)
        .orderBy(asc(departments.name)),
      db
        .select({
          id: projects.id,
          code: projects.code,
          name: projects.name,
          site_name: projects.siteName,
        })
        .from(projects)
        .orderBy(asc(projects.name)),
      db
        .select({
          userId: passwordResetTokens.userId,
          createdAt: passwordResetTokens.createdAt,
          expiresAt: passwordResetTokens.expiresAt,
        })
        .from(passwordResetTokens)
        .where(eq(passwordResetTokens.status, 'Pending'))
        .orderBy(desc(passwordResetTokens.createdAt)),
    ]);

    const pendingMap = new Map<string, string>();
    for (const pr of pendingResetRows) {
      if (pr.expiresAt >= nowIso && !pendingMap.has(pr.userId)) {
        pendingMap.set(pr.userId, pr.createdAt);
      }
    }

    const filteredUsers = userRows
      .filter((u) => actorIsSuper || (u.isSuperAdmin !== 1 && u.roleId !== 'ROLE-SUPER-ADMIN'))
      .map((u) => ({
        ...u,
        pendingPasswordReset: pendingMap.has(u.id),
        passwordResetRequestedAt: pendingMap.get(u.id) || null,
        canManagePassword:
          actorIsSuper || (u.isSuperAdmin !== 1 && u.roleId !== 'ROLE-SUPER-ADMIN' && u.roleId !== 'ROLE-ADMIN'),
      }));

    const assignableRoles = roleRows.filter((r) =>
      actorIsSuper ? r.isSuperAdmin !== 1 : r.isSuperAdmin !== 1 && r.id !== 'ROLE-ADMIN'
    );

    return res.json({
      users: filteredUsers,
      roles: assignableRoles,
      departments: deptRows,
      projects: projRows,
    });
  } catch (err: unknown) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed loading employee accounts.',
    });
  }
});

adminRouter.post('/users', async (req, res) => {
  try {
    const actor = req.auth!.user;
    const actorIsSuper = Boolean(req.auth?.isSuperAdmin);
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
      return res.status(400).json({ error: 'Valid Email ID is required.' });
    }

    const roleRows = await db
      .select({ id: roles.id, name: roles.name, isSuperAdmin: roles.isSuperAdmin })
      .from(roles)
      .where(eq(roles.id, targetRoleId))
      .limit(1);
    const role = roleRows[0];
    if (!role) return res.status(400).json({ error: 'Invalid role selected.' });

    if (role.isSuperAdmin === 1) {
      return res.status(403).json({
        error: 'Super Admin accounts can only be created via the Super Admin Governance Portal.',
      });
    }
    if (!actorIsSuper && role.id === 'ROLE-ADMIN') {
      return res.status(403).json({
        error: 'Only Super Administrators can assign the Admin role.',
      });
    }

    const minPwdLen = role.id === 'ROLE-ADMIN' ? 8 : 6;
    if (!password || password.length < minPwdLen) {
      return res.status(400).json({ error: `Password must be at least ${minPwdLen} characters.` });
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
      return res.status(409).json({ error: 'Email ID, Username, or Employee ID already exists.' });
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
    const userId = `USR-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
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
        designation: (designation || role.name).trim(),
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

      if (role.id === 'ROLE-ADMIN' && actorIsSuper) {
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
      moduleKey: 'pmo',
      moduleName: 'Admin Employee & Password Management',
      actionType: 'CREATE',
      description: `Created ERP employee ID ${cleanEmpId} for ${cleanName} (${role.name})`,
      projectId: projectRow?.id || null,
      projectName: projectRow?.name || null,
      recordId: userId,
      ipAddress: ip,
    });

    await recordAuditLog({
      actorUserId: actor.id,
      actorUsername: actor.username,
      action: 'ADMIN_CREATE_EMPLOYEE_USER',
      module: 'Admin Employee Management',
      recordId: userId,
      updatedValue: {
        fullName: cleanName,
        employeeId: cleanEmpId,
        email: cleanEmail,
        role: role.name,
        status: cleanStatus,
      },
      result: 'Success',
      ipAddress: ip,
    });

    return res.status(201).json({ ok: true, userId, employeeId: cleanEmpId });
  } catch (err: unknown) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed creating employee account.',
    });
  }
});

adminRouter.patch('/users/:id', async (req, res) => {
  try {
    const actor = req.auth!.user;
    const actorIsSuper = Boolean(req.auth?.isSuperAdmin);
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
    if (!existingRow) return res.status(404).json({ error: 'Employee account not found.' });
    const existing = existingRow.user;

    if (
      !actorIsSuper &&
      (existing.isSuperAdmin === 1 ||
        existing.roleId === 'ROLE-SUPER-ADMIN' ||
        (existing.roleId === 'ROLE-ADMIN' && existing.id !== actor.id))
    ) {
      return res.status(403).json({
        error: 'Admins cannot modify Super Admin or other Admin accounts.',
      });
    }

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
      return res.status(403).json({ error: 'You cannot deactivate your own active account.' });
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

    if (!actorIsSuper && (role.isSuperAdmin === 1 || (role.id === 'ROLE-ADMIN' && existing.roleId !== 'ROLE-ADMIN'))) {
      return res.status(403).json({
        error: 'Only Super Administrators can assign Admin or Super Admin roles.',
      });
    }

    const cleanEmail = (email || existing.email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Valid Email ID is required.' });
    }

    const emailConflict = await db
      .select({ id: users.id })
      .from(users)
      .where(and(sql`LOWER(${users.email}) = LOWER(${cleanEmail})`, ne(users.id, userId)))
      .limit(1);
    if (emailConflict[0]) {
      return res.status(409).json({ error: 'Email ID is already linked to another user.' });
    }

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
      status && ['Active', 'Inactive', 'Suspended'].includes(status) ? status : existing.status;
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
      moduleKey: 'pmo',
      moduleName: 'Admin Employee & Password Management',
      actionType: 'UPDATE',
      description: `Updated employee ${nextName} (${role.name}, ${nextStatus})`,
      projectId: projectRow?.id || null,
      projectName: nextProjectName,
      recordId: userId,
      ipAddress: ip,
    });

    await recordAuditLog({
      actorUserId: actor.id,
      actorUsername: actor.username,
      action: 'ADMIN_UPDATE_EMPLOYEE_USER',
      module: 'Admin Employee Management',
      recordId: userId,
      updatedValue: { fullName: nextName, email: cleanEmail, roleId: role.id, status: nextStatus },
      result: 'Success',
      ipAddress: ip,
    });

    return res.json({ ok: true });
  } catch (err: unknown) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed updating employee account.',
    });
  }
});

adminRouter.post('/users/:id/reset-password', async (req, res) => {
  try {
    const actor = req.auth!.user;
    const actorIsSuper = Boolean(req.auth?.isSuperAdmin);
    const ip = getClientIp(req);
    const userId = String(req.params.id || '');
    const { newPassword } = req.body as { newPassword?: string };

    const targets = await db
      .select({
        id: users.id,
        username: users.username,
        fullName: users.fullName,
        empCode: users.empCode,
        roleId: users.roleId,
        isSuperAdmin: users.isSuperAdmin,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    const target = targets[0];
    if (!target) return res.status(404).json({ error: 'Employee account not found.' });

    if (
      !actorIsSuper &&
      (target.isSuperAdmin === 1 ||
        target.roleId === 'ROLE-SUPER-ADMIN' ||
        (target.roleId === 'ROLE-ADMIN' && target.id !== actor.id))
    ) {
      await recordAuditLog({
        actorUserId: actor.id,
        actorUsername: actor.username,
        action: 'DENIED_ADMIN_PASSWORD_RESET',
        module: 'Admin Employee Management',
        recordId: userId,
        result: 'Denied',
        ipAddress: ip,
      });
      return res.status(403).json({
        error: 'Admins cannot reset passwords for Super Admin or other Admin accounts.',
      });
    }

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
      moduleKey: 'pmo',
      moduleName: 'Admin Employee & Password Management',
      actionType: 'ADMIN_ACTION',
      description: `Changed password for employee ${target.fullName} (${target.empCode || target.username})`,
      recordId: userId,
      ipAddress: ip,
    });

    await recordAuditLog({
      actorUserId: actor.id,
      actorUsername: actor.username,
      action: 'ADMIN_RESET_EMPLOYEE_PASSWORD',
      module: 'Admin Employee Management',
      recordId: userId,
      updatedValue: { targetUsername: target.username, sessionsRevoked: true },
      result: 'Success',
      ipAddress: ip,
    });

    return res.json({ ok: true });
  } catch (err: unknown) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed changing employee password.',
    });
  }
});
