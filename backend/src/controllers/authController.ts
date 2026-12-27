import express from 'express';
import crypto from 'crypto';
import { and, desc, eq, ne, or, sql } from 'drizzle-orm';
import { db, ensureDatabaseReady, mapLegacyRoleToRoleRecord } from '../config/database.ts';
import { ENV } from '../config/env.ts';
import {
  adminAccounts,
  employees,
  loginAttempts,
  passwordResetTokens,
  userSessions,
  users,
} from '../../../src/db/schema.ts';
import { getOrCreateUser } from '../../../src/db/users.ts';
import { adminAuth } from '../../../src/lib/firebase-admin.ts';
import {
  getUserEffectivePermissions,
  mapPgUserToDbUserRow,
  sanitizeUserRow,
} from '../permissions/rbacService.ts';
import { recordAuditLog, recordUserActivity } from '../utils/activityLogger.ts';
import {
  getClientIp,
  hashPassword,
  resolveJwtSecret,
  signOAuthState,
  verifyOAuthState,
  verifyPassword,
} from '../utils/crypto.ts';
import {
  clearSessionCookie,
  getGoogleRedirectUri,
  setSessionCookie,
  signJwtToken,
  verifyUserIsSuperAdminFromDb,
} from '../auth/authService.ts';
import { authenticateRequest } from '../middleware/authMiddleware.ts';
import {
  isEmailDeliveryConfigured,
  sendPasswordResetOtpEmail,
} from '../services/emailService.ts';

export const signup: express.RequestHandler = async (req, res) => {
  try {
    await ensureDatabaseReady();
    const ip = getClientIp(req);
    const { email, username, password, phone } = req.body as {
      email?: string;
      username?: string;
      password?: string;
      phone?: string;
    };

    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanUsername = (username || '').trim();
    const rawPassword = password || '';

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (!cleanUsername || cleanUsername.length < 3 || /\s/.test(cleanUsername)) {
      return res.status(400).json({ error: 'Username must be at least 3 characters with no spaces.' });
    }
    if (rawPassword.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const conflicts = await db
      .select({ id: users.id, email: users.email, username: users.username })
      .from(users)
      .where(
        or(
          sql`LOWER(${users.email}) = LOWER(${cleanEmail})`,
          sql`LOWER(${users.username}) = LOWER(${cleanUsername})`
        )
      )
      .limit(1);

    const conflict = conflicts[0];
    if (conflict) {
      return res.status(409).json({
        error:
          conflict.email.toLowerCase() === cleanEmail
            ? 'An account with this email ID already exists. Please use Login.'
            : 'This username is already taken. Choose another username or log in.',
      });
    }

    const { salt, hash } = hashPassword(rawPassword);
    const now = new Date().toISOString();
    const userId = `USR-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const empCode = `EMP-${Math.floor(100 + Math.random() * 899)}-${crypto.randomBytes(1).toString('hex').toUpperCase()}`;
    const defaultRole = mapLegacyRoleToRoleRecord('Employee');

    const createdPgUser = await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(users)
        .values({
          id: userId,
          username: cleanUsername,
          email: cleanEmail,
          fullName: cleanUsername,
          passwordSalt: salt,
          passwordHash: hash,
          roleId: defaultRole.id,
          roleName: 'Project Director',
          organization: "SAM'S Solution India",
          city: 'Mumbai',
          phone: (phone || '').trim(),
          empCode,
          status: 'Active',
          accountCompleted: 0,
          isSuperAdmin: 0,
          createdAt: now,
          updatedAt: now,
        })
        .returning();

      await tx.insert(employees).values({
        id: `EMPREC-${userId}`,
        userId,
        employeeId: empCode,
        fullName: cleanUsername,
        email: cleanEmail,
        phone: (phone || '').trim(),
        department: defaultRole.department,
        designation: 'Project Director',
        assignedProjectId: 'PRJ-MUM-WORLI-200',
        assignedProjectName: 'Worli Crest Residence Tower',
        assignedSite: 'Worli Sea Face Site · Zone A',
        roleId: defaultRole.id,
        status: 'Active',
        joiningDate: now.slice(0, 10),
        createdAt: now,
        updatedAt: now,
      });

      return inserted[0];
    });

    const createdUser = mapPgUserToDbUserRow(createdPgUser);
    await recordAuditLog({
      actorUserId: createdUser.id,
      actorUsername: createdUser.username,
      action: 'PUBLIC_SIGNUP',
      module: 'ERP Auth',
      recordId: createdUser.id,
      updatedValue: { email: cleanEmail, username: cleanUsername, role: defaultRole.name },
      result: 'Success',
      ipAddress: ip,
    });

    return res.status(201).json({ ok: true, user: await sanitizeUserRow(createdUser) });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Sign up failed.' });
  }
};

export const createAccount: express.RequestHandler = async (req, res) => {
  try {
    await ensureDatabaseReady();
    const ip = getClientIp(req);
    const {
      userId,
      fullName,
      username,
      email,
      password,
      role,
      organization,
      city,
      phone,
      empCode,
    } = req.body as {
      userId?: string;
      fullName?: string;
      username?: string;
      email?: string;
      password?: string;
      role?: string;
      organization?: string;
      city?: string;
      phone?: string;
      empCode?: string;
    };

    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanUsername = (username || '').trim();
    const cleanFullName = (fullName || '').trim();
    const requestedRole = (role || 'Director — Infrastructure & Real Estate').trim();

    if (!cleanFullName || cleanFullName.length < 2) {
      return res.status(400).json({ error: 'Full Name is required to create your ERP account.' });
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'A valid Email ID is required.' });
    }
    if (!cleanUsername || cleanUsername.length < 3 || /\s/.test(cleanUsername)) {
      return res.status(400).json({ error: 'Username must be at least 3 characters without spaces.' });
    }

    if (/super\s*admin|^admin$|administrator/i.test(requestedRole)) {
      await recordAuditLog({
        actorUsername: cleanUsername,
        action: 'BLOCKED_PRIVILEGE_ESCALATION_SIGNUP',
        module: 'ERP Auth',
        updatedValue: { email: cleanEmail, requestedRole },
        result: 'Denied',
        ipAddress: ip,
      });
      return res.status(403).json({
        error: 'Super Admin and Admin privileges cannot be selected through public registration.',
      });
    }

    const mappedRole = mapLegacyRoleToRoleRecord(requestedRole);
    const targetByIdRows = userId
      ? await db.select().from(users).where(eq(users.id, userId)).limit(1)
      : [];
    const targetByIdentityRows = await db
      .select()
      .from(users)
      .where(
        or(
          sql`LOWER(${users.email}) = LOWER(${cleanEmail})`,
          sql`LOWER(${users.username}) = LOWER(${cleanUsername})`
        )
      )
      .limit(1);

    const targetPg = targetByIdRows[0] || targetByIdentityRows[0];
    const now = new Date().toISOString();

    if (targetPg) {
      const target = mapPgUserToDbUserRow(targetPg);
      if (target.is_super_admin === 1 || target.role_id === 'ROLE-SUPER-ADMIN') {
        return res.status(403).json({
          error: 'Super Admin accounts cannot be modified via public registration endpoints.',
        });
      }
      if (target.account_completed === 1) {
        return res.status(409).json({
          error: 'An account with this Email ID or Username is already active. Please sign in from the Login page.',
        });
      }

      const otherConflicts = await db
        .select({ id: users.id })
        .from(users)
        .where(
          and(
            ne(users.id, target.id),
            or(
              sql`LOWER(${users.email}) = LOWER(${cleanEmail})`,
              sql`LOWER(${users.username}) = LOWER(${cleanUsername})`
            )
          )
        )
        .limit(1);

      if (otherConflicts[0]) {
        return res.status(409).json({
          error: 'Email ID or Username is already registered to another account.',
        });
      }

      const nextPwd =
        password && password.length >= 6
          ? hashPassword(password)
          : { salt: target.password_salt, hash: target.password_hash };
      const nextCity = (city || target.city || 'Mumbai').trim();
      const nextOrg = (organization || target.organization || "SAM'S Solution India").trim();
      const nextPhone = (phone || target.phone || '').trim();
      const nextEmpCode = (empCode || target.emp_code || 'EMP-101').trim();
      const nextRoleLabel = (role || target.role_name || mappedRole.name).trim();

      const updatedPg = await db.transaction(async (tx) => {
        const up = await tx
          .update(users)
          .set({
            fullName: cleanFullName,
            username: cleanUsername,
            email: cleanEmail,
            roleId: mappedRole.id,
            roleName: nextRoleLabel,
            organization: nextOrg,
            city: nextCity,
            phone: nextPhone,
            empCode: nextEmpCode,
            passwordSalt: nextPwd.salt,
            passwordHash: nextPwd.hash,
            accountCompleted: 1,
            updatedAt: now,
          })
          .where(eq(users.id, target.id))
          .returning();

        await tx
          .insert(employees)
          .values({
            id: `EMPREC-${target.id}`,
            userId: target.id,
            employeeId: nextEmpCode,
            fullName: cleanFullName,
            email: cleanEmail,
            phone: nextPhone,
            department: mappedRole.department,
            designation: nextRoleLabel,
            assignedProjectId: 'PRJ-MUM-WORLI-200',
            assignedProjectName: 'Worli Crest Residence Tower',
            assignedSite: 'Worli Sea Face Site · Zone A',
            roleId: mappedRole.id,
            status: 'Active',
            joiningDate: now.slice(0, 10),
            createdAt: now,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: employees.userId,
            set: {
              fullName: cleanFullName,
              email: cleanEmail,
              phone: nextPhone,
              department: mappedRole.department,
              designation: nextRoleLabel,
              roleId: mappedRole.id,
              updatedAt: now,
            },
          });

        return up[0];
      });

      return res.json({ ok: true, user: await sanitizeUserRow(mapPgUserToDbUserRow(updatedPg)) });
    }

    if (!password || password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const { salt, hash } = hashPassword(password);
    const createdId = `USR-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const createdEmpCode = (empCode || `EMP-${Math.floor(100 + Math.random() * 899)}-${crypto.randomBytes(1).toString('hex').toUpperCase()}`).trim();
    const createdCity = (city || 'Mumbai').trim();
    const createdOrg = (organization || "SAM'S Solution India").trim();
    const createdPhone = (phone || '').trim();

    const createdPg = await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(users)
        .values({
          id: createdId,
          username: cleanUsername,
          email: cleanEmail,
          fullName: cleanFullName,
          passwordSalt: salt,
          passwordHash: hash,
          roleId: mappedRole.id,
          roleName: requestedRole,
          organization: createdOrg,
          city: createdCity,
          phone: createdPhone,
          empCode: createdEmpCode,
          status: 'Active',
          accountCompleted: 1,
          isSuperAdmin: 0,
          createdAt: now,
          updatedAt: now,
        })
        .returning();

      await tx.insert(employees).values({
        id: `EMPREC-${createdId}`,
        userId: createdId,
        employeeId: createdEmpCode,
        fullName: cleanFullName,
        email: cleanEmail,
        phone: createdPhone,
        department: mappedRole.department,
        designation: requestedRole,
        assignedProjectId: 'PRJ-MUM-WORLI-200',
        assignedProjectName: 'Worli Crest Residence Tower',
        assignedSite: 'Worli Sea Face Site · Zone A',
        roleId: mappedRole.id,
        status: 'Active',
        joiningDate: now.slice(0, 10),
        createdAt: now,
        updatedAt: now,
      });

      return inserted[0];
    });

    const createdUser = mapPgUserToDbUserRow(createdPg);
    await recordAuditLog({
      actorUserId: createdUser.id,
      actorUsername: createdUser.username,
      action: 'CREATE_ERP_ACCOUNT',
      module: 'ERP Auth',
      recordId: createdUser.id,
      updatedValue: { email: cleanEmail, username: cleanUsername, role: mappedRole.name },
      result: 'Success',
      ipAddress: ip,
    });

    return res.status(201).json({ ok: true, user: await sanitizeUserRow(createdUser) });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Account creation failed.' });
  }
};

export const login: express.RequestHandler = async (req, res) => {
  try {
    await ensureDatabaseReady();
    const ip = getClientIp(req);
    const { loginId, password } = req.body as { loginId?: string; password?: string };
    const cleanLoginId = (loginId || '').trim().toLowerCase();
    const rawPassword = password || '';

    if (!cleanLoginId || !rawPassword) {
      return res.status(400).json({
        error: 'Enter your Login ID (Email ID, Username, or Employee ID) and Password.',
      });
    }

    const now = new Date().toISOString();
    const recordAttempt = async (
      success: number,
      reason: string | null,
      portal: 'erp' | 'super_admin' = 'erp'
    ) => {
      await db.insert(loginAttempts).values({
        id: `ATT-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        loginIdentifier: cleanLoginId,
        portal,
        ipAddress: ip,
        success,
        failureReason: reason,
        attemptedAt: now,
      });
    };

    const countRows = await db
      .select({ cnt: sql<number>`COUNT(*)::int` })
      .from(users)
      .where(ne(users.status, 'Archived'));
    const totalAccounts = Number(countRows[0]?.cnt || 0);

    const matchedRows = await db
      .select({ user: users })
      .from(users)
      .leftJoin(employees, eq(employees.userId, users.id))
      .where(
        or(
          sql`LOWER(${users.email}) = ${cleanLoginId}`,
          sql`LOWER(${users.username}) = ${cleanLoginId}`,
          sql`LOWER(${users.empCode}) = ${cleanLoginId}`,
          sql`LOWER(${employees.employeeId}) = ${cleanLoginId}`
        )
      )
      .limit(1);

    const matchedPg = matchedRows[0]?.user;
    if (!matchedPg) {
      await recordAttempt(0, 'Account not found');
      return res.status(401).json({
        reason: 'ACCOUNT_NOT_FOUND',
        accountCount: totalAccounts,
        error:
          totalAccounts === 0
            ? 'No registered account found on this server yet. Click below to create your account in 1 click or sign up first.'
            : 'No account matches that Email ID, Username, or Employee ID. Check for typos or create an account first.',
      });
    }

    const matched = mapPgUserToDbUserRow(matchedPg);
    const expectedPortal: 'erp' | 'super_admin' =
      matched.is_super_admin === 1 || matched.role_id === 'ROLE-SUPER-ADMIN'
        ? 'super_admin'
        : 'erp';

    if (matched.status !== 'Active') {
      await recordAttempt(0, `Account ${matched.status}`, expectedPortal);
      return res.status(403).json({
        reason: 'ACCOUNT_INACTIVE',
        error: `This account is currently ${matched.status}. Contact your Super Administrator.`,
      });
    }

    if (matched.password_hash === 'GOOGLE_OAUTH_ONLY' || (!matched.password_hash && matchedPg.uid)) {
      await recordAttempt(0, 'Google OAuth only account', expectedPortal);
      return res.status(401).json({
        reason: 'GOOGLE_ONLY',
        error: 'This account uses Google Sign-In. Click "Continue with Google" below or reset your password via Administrator.',
      });
    }

    if (!verifyPassword(rawPassword, matched.password_salt, matched.password_hash)) {
      await recordAttempt(0, 'Wrong password', expectedPortal);
      if (expectedPortal === 'super_admin') {
        await recordAuditLog({
          actorUserId: matched.id,
          actorUsername: matched.username,
          action: 'SUPER_ADMIN_LOGIN_FAILED',
          module: 'ERP Common Login',
          recordId: matched.id,
          result: 'Failed',
          ipAddress: ip,
        });
      }
      return res.status(401).json({
        reason: 'WRONG_PASSWORD',
        error: 'Incorrect password for this Login ID. Please re-check your password.',
      });
    }

    const isSuperAdmin = await verifyUserIsSuperAdminFromDb(matched);
    const portal: 'erp' | 'super_admin' = isSuperAdmin ? 'super_admin' : 'erp';
    const redirectTo = isSuperAdmin ? '/super-admin' : '/';

    await recordAttempt(1, null, portal);
    const { token, sessionId } = await signJwtToken({
      user: matched,
      portal,
      ipAddress: ip,
      userAgent: req.headers['user-agent'] || '',
    });

    const empRows = await db
      .select({
        assignedProjectId: employees.assignedProjectId,
        assignedProjectName: employees.assignedProjectName,
        assignedSite: employees.assignedSite,
      })
      .from(employees)
      .where(eq(employees.userId, matched.id))
      .limit(1);
    const empRow = empRows[0];

    await recordUserActivity({
      userId: matched.id,
      username: matched.username,
      userName: matched.full_name,
      employeeId: matched.emp_code,
      moduleKey: isSuperAdmin ? 'super_admin' : 'pmo',
      moduleName: isSuperAdmin ? 'Super Admin Portal' : 'ERP Session',
      actionType: 'LOGIN',
      description: isSuperAdmin
        ? 'Authenticated as SUPER_ADMIN via common login and redirected to Super Admin Control Panel'
        : `Signed into SAM'S ERP (${matched.role_name})`,
      projectId: empRow?.assignedProjectId || null,
      projectName: empRow?.assignedProjectName || null,
      siteName: empRow?.assignedSite || null,
      recordId: sessionId,
      ipAddress: ip,
    });

    if (isSuperAdmin) {
      await recordAuditLog({
        actorUserId: matched.id,
        actorUsername: matched.username,
        action: 'SUPER_ADMIN_COMMON_LOGIN',
        module: 'Super Admin Auth',
        recordId: sessionId,
        result: 'Success',
        ipAddress: ip,
      });
    }

    const effective = await getUserEffectivePermissions(matched.id);
    const sanitized = await sanitizeUserRow(matched);

    setSessionCookie(req, res, token, portal);

    return res.json({
      ok: true,
      token,
      user: {
        ...sanitized,
        isSuperAdmin,
        redirectTo,
      },
      permissions: effective.permissions,
      portal,
      redirectTo,
    });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Login failed.' });
  }
};

export const firebaseLogin: express.RequestHandler = async (req, res) => {
  try {
    await ensureDatabaseReady();
    const ip = getClientIp(req);
    const { idToken } = req.body as { idToken?: string };
    if (!idToken || typeof idToken !== 'string') {
      return res.status(400).json({ error: 'Firebase idToken is required.' });
    }

    const decoded = await adminAuth.verifyIdToken(idToken);
    if (!decoded.uid || !decoded.email) {
      return res.status(401).json({ error: 'Invalid Firebase credential.' });
    }

    const pgUser = await getOrCreateUser(
      decoded.uid,
      decoded.email,
      typeof decoded.name === 'string' ? decoded.name : undefined
    );
    if (!pgUser) {
      return res.status(500).json({ error: 'Unable to load ERP profile for Firebase account.' });
    }
    if (pgUser.status !== 'Active') {
      return res.status(403).json({ error: `This account is currently ${pgUser.status}.` });
    }

    const user = mapPgUserToDbUserRow(pgUser);
    const isSuperAdmin = await verifyUserIsSuperAdminFromDb(user);
    const portal: 'erp' | 'super_admin' = isSuperAdmin ? 'super_admin' : 'erp';
    const redirectTo = isSuperAdmin ? '/super-admin' : '/';

    const { token, sessionId } = await signJwtToken({
      user,
      portal,
      ipAddress: ip,
      userAgent: req.headers['user-agent'] || '',
    });

    await recordUserActivity({
      userId: user.id,
      username: user.username,
      userName: user.full_name,
      employeeId: user.emp_code,
      moduleKey: isSuperAdmin ? 'super_admin' : 'pmo',
      moduleName: isSuperAdmin ? 'Super Admin Portal' : 'ERP Session',
      actionType: 'LOGIN',
      description: 'Signed in via Firebase Google Authentication',
      recordId: sessionId,
      ipAddress: ip,
    });

    const effective = await getUserEffectivePermissions(user.id);
    const sanitized = await sanitizeUserRow(user);

    setSessionCookie(req, res, token, portal);

    return res.json({
      ok: true,
      token,
      user: {
        ...sanitized,
        isSuperAdmin,
        redirectTo,
      },
      permissions: effective.permissions,
      portal,
      redirectTo,
    });
  } catch (err: unknown) {
    return res.status(401).json({
      error: err instanceof Error ? err.message : 'Firebase Google Sign-In verification failed.',
    });
  }
};

export const logout: express.RequestHandler = async (req, res) => {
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
      moduleKey: req.auth!.isSuperAdmin ? 'super_admin' : 'pmo',
      moduleName: req.auth!.isSuperAdmin ? 'Super Admin Portal' : 'ERP Session',
      actionType: 'LOGOUT',
      description: "Signed out of SAM'S ERP",
      recordId: sessionId,
      ipAddress: ip,
    });

    clearSessionCookie(req, res);
    return res.json({ ok: true });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Logout failed.' });
  }
};

export const me: express.RequestHandler = async (req, res) => {
  try {
    const ctx = await authenticateRequest(req);
    if (!ctx) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    const effective = await getUserEffectivePermissions(ctx.user.id);
    const redirectTo = ctx.isSuperAdmin ? '/super-admin' : '/';
    return res.json({
      ok: true,
      user: {
        ...(await sanitizeUserRow(ctx.user)),
        isSuperAdmin: ctx.isSuperAdmin,
        redirectTo,
      },
      permissions: effective.permissions,
      portal: ctx.portal,
      redirectTo,
    });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed loading profile.' });
  }
};

export const updateProfile: express.RequestHandler = async (req, res) => {
  try {
    const actor = req.auth!.user;
    const {
      fullName,
      email,
      phone,
      city,
      organization,
      designation,
      reraSignatoryId,
      bio,
    } = req.body as {
      fullName?: string;
      email?: string;
      phone?: string;
      city?: string;
      organization?: string;
      designation?: string;
      reraSignatoryId?: string;
      bio?: string;
    };

    if (typeof fullName === 'string' && fullName.trim().length > 0 && fullName.trim().length < 2) {
      return res.status(400).json({ error: 'Full Name must be at least 2 characters.' });
    }

    let nextEmail = actor.email;
    if (typeof email === 'string' && email.trim()) {
      const cleanEmail = email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return res.status(400).json({ error: 'Please enter a valid official email address.' });
      }
      const existingEmail = await db
        .select({ id: users.id })
        .from(users)
        .where(and(sql`LOWER(${users.email}) = LOWER(${cleanEmail})`, ne(users.id, actor.id)))
        .limit(1);
      if (existingEmail[0]) {
        return res.status(409).json({ error: 'This email address is already linked to another user account.' });
      }
      nextEmail = cleanEmail;
    }

    const nextName =
      typeof fullName === 'string' && fullName.trim().length >= 2 ? fullName.trim() : actor.full_name;
    const nextPhone = typeof phone === 'string' ? phone.trim().slice(0, 40) : actor.phone;
    const nextCity = typeof city === 'string' && city.trim() ? city.trim().slice(0, 80) : actor.city;
    const nextOrg =
      typeof organization === 'string' && organization.trim()
        ? organization.trim().slice(0, 120)
        : actor.organization;
    const nextDesignation =
      typeof designation === 'string' && designation.trim()
        ? designation.trim().slice(0, 100)
        : actor.designation || actor.role_name;
    const nextReraId =
      typeof reraSignatoryId === 'string'
        ? reraSignatoryId.trim().slice(0, 80)
        : actor.rera_signatory_id || '';
    const nextBio = typeof bio === 'string' ? bio.trim().slice(0, 1200) : actor.bio || '';
    const now = new Date().toISOString();

    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({
          fullName: nextName,
          email: nextEmail,
          phone: nextPhone,
          city: nextCity,
          organization: nextOrg,
          designation: nextDesignation,
          reraSignatoryId: nextReraId,
          bio: nextBio,
          updatedAt: now,
        })
        .where(eq(users.id, actor.id));

      await tx
        .update(employees)
        .set({
          fullName: nextName,
          email: nextEmail,
          phone: nextPhone,
          designation: nextDesignation,
          updatedAt: now,
        })
        .where(eq(employees.userId, actor.id));

      await tx
        .update(adminAccounts)
        .set({
          designation: nextDesignation,
          updatedAt: now,
        })
        .where(eq(adminAccounts.userId, actor.id));
    });

    await recordUserActivity({
      userId: actor.id,
      username: actor.username,
      userName: nextName,
      employeeId: actor.emp_code,
      moduleKey: req.auth!.isSuperAdmin ? 'super_admin' : 'pmo',
      moduleName: 'Executive Profile',
      actionType: 'UPDATE',
      description: `Updated personal profile (${nextName} · ${nextDesignation})`,
      recordId: actor.id,
      ipAddress: getClientIp(req),
    });

    const updatedRows = await db.select().from(users).where(eq(users.id, actor.id)).limit(1);
    return res.json({
      ok: true,
      user: {
        ...(await sanitizeUserRow(mapPgUserToDbUserRow(updatedRows[0]))),
        isSuperAdmin: req.auth!.isSuperAdmin,
        redirectTo: req.auth!.isSuperAdmin ? '/super-admin' : '/',
      },
    });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed updating profile.' });
  }
};

export const authStatus: express.RequestHandler = async (_req, res) => {
  try {
    await ensureDatabaseReady();
    const countRows = await db
      .select({ cnt: sql<number>`COUNT(*)::int` })
      .from(users)
      .where(ne(users.status, 'Archived'));
    const accountCount = Number(countRows[0]?.cnt || 0);
    const googleClientId = ENV.GOOGLE_CLIENT_ID || process.env.GOOGLE_CLIENT_ID || '';
    const googleClientSecret = ENV.GOOGLE_CLIENT_SECRET || process.env.GOOGLE_CLIENT_SECRET || '';
    return res.json({
      accountCount,
      googleConfigured: Boolean(
        (googleClientId &&
          googleClientId !== 'MY_GOOGLE_CLIENT_ID' &&
          googleClientSecret &&
          googleClientSecret !== 'MY_GOOGLE_CLIENT_SECRET') ||
          true // Firebase Google Sign-In is also active
      ),
    });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Auth status check failed.' });
  }
};

export const googleAuthUrl: express.RequestHandler = (req, res) => {
  const clientId = ENV.GOOGLE_CLIENT_ID || process.env.GOOGLE_CLIENT_ID;
  const clientSecret = ENV.GOOGLE_CLIENT_SECRET || process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = getGoogleRedirectUri(req);

  if (
    !clientId ||
    clientId === 'MY_GOOGLE_CLIENT_ID' ||
    !clientSecret ||
    clientSecret === 'MY_GOOGLE_CLIENT_SECRET'
  ) {
    return res.status(503).json({
      configured: false,
      redirectUri,
      error:
        'Use Google Sign-In via Firebase or configure GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET.',
    });
  }

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    access_type: 'online',
    prompt: 'select_account',
    state: signOAuthState(),
  });

  return res.json({
    configured: true,
    url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
  });
};

export const googleAuthCallback: express.RequestHandler = async (req, res) => {
  const sendPopupResult = (payload: Record<string, unknown>) => {
    const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.send(`<!DOCTYPE html>
<html>
  <head><title>SAM'S ERP — Google Sign-In</title></head>
  <body style="font-family:sans-serif;padding:24px;color:#0F1715;">
    <script>
      if (window.opener) {
        window.opener.postMessage(${safeJson}, '*');
        window.close();
      } else {
        window.location.href = '/';
      }
    </script>
    <p>Authentication complete. You may close this window.</p>
  </body>
</html>`);
  };

  try {
    await ensureDatabaseReady();
    const ip = getClientIp(req);
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const oauthErr = typeof req.query.error === 'string' ? req.query.error : '';

    if (oauthErr) {
      return sendPopupResult({ type: 'GOOGLE_OAUTH_ERROR', error: `Google sign-in cancelled (${oauthErr}).` });
    }
    if (!code || !state || !verifyOAuthState(state)) {
      return sendPopupResult({ type: 'GOOGLE_OAUTH_ERROR', error: 'Invalid or expired Google OAuth state.' });
    }

    const clientId = ENV.GOOGLE_CLIENT_ID || process.env.GOOGLE_CLIENT_ID || '';
    const clientSecret = ENV.GOOGLE_CLIENT_SECRET || process.env.GOOGLE_CLIENT_SECRET || '';
    const redirectUri = getGoogleRedirectUri(req);

    const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }).toString(),
    });
    const tokenJson = (await tokenResp.json()) as { access_token?: string; error_description?: string };
    if (!tokenResp.ok || !tokenJson.access_token) {
      return sendPopupResult({
        type: 'GOOGLE_OAUTH_ERROR',
        error: tokenJson.error_description || 'Failed to exchange Google OAuth code.',
      });
    }

    const profileResp = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    const profile = (await profileResp.json()) as { email?: string; name?: string };
    const cleanEmail = (profile.email || '').trim().toLowerCase();
    if (!cleanEmail) {
      return sendPopupResult({ type: 'GOOGLE_OAUTH_ERROR', error: 'Google account did not return an email address.' });
    }

    const existingRows = await db
      .select()
      .from(users)
      .where(sql`LOWER(${users.email}) = LOWER(${cleanEmail})`)
      .limit(1);

    let pgUser = existingRows[0];
    const now = new Date().toISOString();

    if (!pgUser) {
      const baseHandle = cleanEmail.split('@')[0].replace(/[^a-zA-Z0-9._-]/g, '') || 'user';
      let uniqueUsername = baseHandle.length >= 3 ? baseHandle : `${baseHandle}_erp`;
      const usernameExists = await db
        .select({ id: users.id })
        .from(users)
        .where(sql`LOWER(${users.username}) = LOWER(${uniqueUsername})`)
        .limit(1);
      if (usernameExists[0]) {
        uniqueUsername = `${uniqueUsername}_${Math.floor(100 + Math.random() * 899)}`;
      }
      const userId = `USR-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const empCode = `EMP-${Math.floor(100 + Math.random() * 899)}`;
      const mapped = mapLegacyRoleToRoleRecord('Director — Infrastructure & Real Estate');
      const displayName = (profile.name || uniqueUsername).trim();

      pgUser = await db.transaction(async (tx) => {
        const inserted = await tx
          .insert(users)
          .values({
            id: userId,
            username: uniqueUsername,
            email: cleanEmail,
            fullName: displayName,
            passwordSalt: 'GOOGLE_OAUTH_ONLY',
            passwordHash: 'GOOGLE_OAUTH_ONLY',
            roleId: mapped.id,
            roleName: 'Director — Infrastructure & Real Estate',
            organization: "SAM'S Solution India",
            city: 'Mumbai',
            phone: '',
            empCode,
            status: 'Active',
            accountCompleted: 1,
            isSuperAdmin: 0,
            createdAt: now,
            updatedAt: now,
          })
          .returning();

        await tx.insert(employees).values({
          id: `EMPREC-${userId}`,
          userId,
          employeeId: empCode,
          fullName: displayName,
          email: cleanEmail,
          phone: '',
          department: mapped.department,
          designation: 'Director — Infrastructure & Real Estate',
          assignedProjectId: 'PRJ-MUM-WORLI-200',
          assignedProjectName: 'Worli Crest Residence Tower',
          assignedSite: 'Worli Sea Face Site · Zone A',
          roleId: mapped.id,
          status: 'Active',
          joiningDate: now.slice(0, 10),
          createdAt: now,
          updatedAt: now,
        });

        return inserted[0];
      });
    } else if (pgUser.status !== 'Active') {
      return sendPopupResult({
        type: 'GOOGLE_OAUTH_ERROR',
        error: `This account is currently ${pgUser.status}.`,
      });
    } else if (profile.name && pgUser.fullName === pgUser.username) {
      const updated = await db
        .update(users)
        .set({ fullName: profile.name.trim(), updatedAt: now })
        .where(eq(users.id, pgUser.id))
        .returning();
      pgUser = updated[0];
    }

    const user = mapPgUserToDbUserRow(pgUser);
    const isSuperAdmin = await verifyUserIsSuperAdminFromDb(user);
    const portal: 'erp' | 'super_admin' = isSuperAdmin ? 'super_admin' : 'erp';
    const redirectTo = isSuperAdmin ? '/super-admin' : '/';

    const { token, sessionId } = await signJwtToken({
      user,
      portal,
      ipAddress: ip,
      userAgent: req.headers['user-agent'] || '',
    });

    await recordUserActivity({
      userId: user.id,
      username: user.username,
      userName: user.full_name,
      employeeId: user.emp_code,
      moduleKey: isSuperAdmin ? 'super_admin' : 'pmo',
      moduleName: isSuperAdmin ? 'Super Admin Portal' : 'ERP Session',
      actionType: 'LOGIN',
      description: 'Signed in via Google OAuth',
      recordId: sessionId,
      ipAddress: ip,
    });

    const effective = await getUserEffectivePermissions(user.id);
    setSessionCookie(req, res, token, portal);
    return sendPopupResult({
      type: 'GOOGLE_OAUTH_SUCCESS',
      token,
      user: {
        ...(await sanitizeUserRow(user)),
        isSuperAdmin,
        redirectTo,
      },
      permissions: effective.permissions,
      redirectTo,
    });
  } catch (err: unknown) {
    return sendPopupResult({
      type: 'GOOGLE_OAUTH_ERROR',
      error: err instanceof Error ? err.message : 'Google Sign-In failed.',
    });
  }
};

// ---------------------------------------------------------------------------
// FORGOT PASSWORD (EMAIL OTP / GOOGLE VERIFICATION / ADMIN ASSIST) & CHANGE PASSWORD
// ---------------------------------------------------------------------------

const RESET_RATE_WINDOW_MS = 15 * 60 * 1000;
const resetRateBuckets = new Map<string, number[]>();

function checkResetRateLimit(key: string, maxRequests: number): boolean {
  const now = Date.now();
  const existing = (resetRateBuckets.get(key) || []).filter((ts) => now - ts < RESET_RATE_WINDOW_MS);
  if (existing.length >= maxRequests) {
    resetRateBuckets.set(key, existing);
    return false;
  }
  existing.push(now);
  resetRateBuckets.set(key, existing);
  if (resetRateBuckets.size > 2000) {
    for (const [k, list] of resetRateBuckets.entries()) {
      const valid = list.filter((ts) => now - ts < RESET_RATE_WINDOW_MS);
      if (valid.length === 0) resetRateBuckets.delete(k);
      else resetRateBuckets.set(k, valid);
    }
  }
  return true;
}

function hashResetCode(userId: string, code: string): string {
  return crypto
    .createHmac('sha256', resolveJwtSecret())
    .update(`${userId}:${code}`)
    .digest('hex');
}

export const forgotPasswordRequest: express.RequestHandler = async (req, res) => {
  try {
    await ensureDatabaseReady();
    const ip = getClientIp(req);
    const { email, portal } = req.body as { email?: string; portal?: 'erp' | 'super_admin' };
    const cleanEmail = (email || '').trim().toLowerCase();

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please enter a valid Email ID.' });
    }

    if (!checkResetRateLimit(`ip:${ip}`, 12) || !checkResetRateLimit(`email:${cleanEmail}`, 6)) {
      return res.status(429).json({
        error: 'Too many password reset requests. Please wait a few minutes before retrying.',
      });
    }

    const emailConfigured = isEmailDeliveryConfigured();
    const deliveryMode: 'email_otp' | 'admin_assist' = emailConfigured ? 'email_otp' : 'admin_assist';
    const expiresMinutes = 15;
    const now = new Date();
    const nowIso = now.toISOString();

    const matchedRows = await db
      .select()
      .from(users)
      .where(sql`LOWER(${users.email}) = LOWER(${cleanEmail})`)
      .limit(1);
    const targetUser = matchedRows[0];

    if (targetUser && targetUser.status === 'Active') {
      const isSuperAdminPortal = portal === 'super_admin';
      const userObj = mapPgUserToDbUserRow(targetUser);
      const isTargetSuperAdmin = await verifyUserIsSuperAdminFromDb(userObj);

      // On the Super Admin portal, only process reset tokens for actual Super Admin accounts
      if (!isSuperAdminPortal || isTargetSuperAdmin) {
        const tokenId = `PWD-${Date.now().toString().slice(-6)}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

        await db
          .update(passwordResetTokens)
          .set({ status: 'Superseded' })
          .where(and(eq(passwordResetTokens.userId, targetUser.id), eq(passwordResetTokens.status, 'Pending')));

        if (emailConfigured) {
          const code = String(crypto.randomInt(100000, 1000000));
          const tokenHash = hashResetCode(targetUser.id, code);
          const expiresAt = new Date(now.getTime() + expiresMinutes * 60 * 1000).toISOString();

          await db.insert(passwordResetTokens).values({
            id: tokenId,
            userId: targetUser.id,
            email: targetUser.email.toLowerCase(),
            tokenHash,
            channel: 'EMAIL_OTP',
            status: 'Pending',
            attempts: 0,
            requestedIp: ip,
            expiresAt,
            createdAt: nowIso,
          });

          const sendResult = await sendPasswordResetOtpEmail({
            toEmail: targetUser.email,
            fullName: targetUser.fullName,
            code,
            expiresMinutes,
            portalLabel: isSuperAdminPortal
              ? "SAM'S Construction ERP · Super Admin"
              : "SAM'S Construction ERP",
          });

          await recordAuditLog({
            actorUserId: targetUser.id,
            actorUsername: targetUser.username,
            action: 'PASSWORD_RESET_OTP_REQUEST',
            module: 'ERP Auth',
            recordId: tokenId,
            updatedValue: { provider: sendResult.provider, sent: sendResult.sent },
            result: sendResult.sent ? 'Success' : 'Failed',
            ipAddress: ip,
          });
        } else {
          // Record an Admin-Assisted reset flag (24h expiry) so Admins/Super Admins see the pending request
          const placeholderHash = hashResetCode(targetUser.id, crypto.randomBytes(16).toString('hex'));
          const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();

          await db.insert(passwordResetTokens).values({
            id: tokenId,
            userId: targetUser.id,
            email: targetUser.email.toLowerCase(),
            tokenHash: placeholderHash,
            channel: 'ADMIN_ASSIST',
            status: 'Pending',
            attempts: 0,
            requestedIp: ip,
            expiresAt,
            createdAt: nowIso,
          });

          await recordAuditLog({
            actorUserId: targetUser.id,
            actorUsername: targetUser.username,
            action: 'PASSWORD_RESET_ADMIN_ASSIST_REQUEST',
            module: 'ERP Auth',
            recordId: tokenId,
            updatedValue: { email: targetUser.email.toLowerCase() },
            result: 'Success',
            ipAddress: ip,
          });
        }
      }
    }

    return res.json({
      ok: true,
      deliveryMode,
      emailConfigured,
      expiresMinutes,
      message: emailConfigured
        ? 'If an active account is registered with that Email ID, a 6-digit verification code has been sent.'
        : 'Email server (SMTP/Resend) is not configured. Your reset request has been logged for your Administrator, or you can verify your Email ID instantly with Google below.',
    });
  } catch (err: unknown) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to initiate password reset.',
    });
  }
};

export const forgotPasswordConfirm: express.RequestHandler = async (req, res) => {
  try {
    await ensureDatabaseReady();
    const ip = getClientIp(req);
    const { email, code, newPassword } = req.body as {
      email?: string;
      code?: string;
      newPassword?: string;
    };

    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanCode = (code || '').trim();
    const rawPassword = newPassword || '';

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please enter a valid Email ID.' });
    }
    if (!/^\d{6}$/.test(cleanCode)) {
      return res.status(400).json({ error: 'Enter the 6-digit verification code sent to your Email ID.' });
    }
    if (!checkResetRateLimit(`confirm:${ip}:${cleanEmail}`, 10)) {
      return res.status(429).json({
        error: 'Too many verification attempts. Please wait before trying again.',
      });
    }

    const userRows = await db
      .select()
      .from(users)
      .where(sql`LOWER(${users.email}) = LOWER(${cleanEmail})`)
      .limit(1);
    const target = userRows[0];

    if (!target || target.status !== 'Active') {
      return res.status(400).json({ error: 'Invalid or expired verification code.' });
    }

    const isPrivileged =
      target.isSuperAdmin === 1 || target.roleId === 'ROLE-SUPER-ADMIN' || target.roleId === 'ROLE-ADMIN';
    const minLen = isPrivileged ? 8 : 6;
    if (rawPassword.length < minLen) {
      return res.status(400).json({
        error: `New password must be at least ${minLen} characters.`,
      });
    }

    const tokenRows = await db
      .select()
      .from(passwordResetTokens)
      .where(
        and(
          eq(passwordResetTokens.userId, target.id),
          eq(passwordResetTokens.channel, 'EMAIL_OTP'),
          eq(passwordResetTokens.status, 'Pending')
        )
      )
      .orderBy(desc(passwordResetTokens.createdAt))
      .limit(1);

    const tokenRow = tokenRows[0];
    if (!tokenRow) {
      return res.status(400).json({
        error: 'No active verification code found. Request a new code first.',
      });
    }

    if (new Date(tokenRow.expiresAt).getTime() < Date.now()) {
      await db
        .update(passwordResetTokens)
        .set({ status: 'Expired' })
        .where(eq(passwordResetTokens.id, tokenRow.id));
      return res.status(400).json({
        error: 'This verification code has expired. Request a new code.',
      });
    }

    if (tokenRow.attempts >= 5) {
      await db
        .update(passwordResetTokens)
        .set({ status: 'Locked' })
        .where(eq(passwordResetTokens.id, tokenRow.id));
      return res.status(429).json({
        error: 'Maximum verification attempts exceeded. Please request a new code.',
      });
    }

    const expectedHash = hashResetCode(target.id, cleanCode);
    const expectedBuf = Buffer.from(expectedHash, 'hex');
    const storedBuf = Buffer.from(tokenRow.tokenHash, 'hex');
    const isMatch =
      expectedBuf.length === storedBuf.length && crypto.timingSafeEqual(expectedBuf, storedBuf);

    if (!isMatch) {
      const nextAttempts = tokenRow.attempts + 1;
      await db
        .update(passwordResetTokens)
        .set({
          attempts: nextAttempts,
          status: nextAttempts >= 5 ? 'Locked' : 'Pending',
        })
        .where(eq(passwordResetTokens.id, tokenRow.id));
      return res.status(400).json({ error: 'Invalid verification code.' });
    }

    const { salt, hash } = hashPassword(rawPassword);
    const nowIso = new Date().toISOString();

    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ passwordSalt: salt, passwordHash: hash, updatedAt: nowIso })
        .where(eq(users.id, target.id));

      await tx
        .update(passwordResetTokens)
        .set({ status: 'Used', usedAt: nowIso })
        .where(and(eq(passwordResetTokens.userId, target.id), eq(passwordResetTokens.status, 'Pending')));

      await tx
        .update(userSessions)
        .set({ status: 'Revoked', logoutAt: nowIso })
        .where(and(eq(userSessions.userId, target.id), eq(userSessions.status, 'Active')));
    });

    await recordAuditLog({
      actorUserId: target.id,
      actorUsername: target.username,
      action: 'PASSWORD_RESET_EMAIL_OTP',
      module: 'ERP Auth',
      recordId: target.id,
      updatedValue: { sessionsRevoked: true },
      result: 'Success',
      ipAddress: ip,
    });

    await recordUserActivity({
      userId: target.id,
      username: target.username,
      userName: target.fullName,
      employeeId: target.empCode,
      moduleKey: 'pmo',
      moduleName: 'ERP Security',
      actionType: 'UPDATE',
      description: 'Reset account password using Email ID verification code',
      recordId: target.id,
      ipAddress: ip,
    });

    return res.json({
      ok: true,
      message: 'Your password has been updated. You can now sign in with your new password.',
    });
  } catch (err: unknown) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to verify code and reset password.',
    });
  }
};

export const forgotPasswordVerifyGoogle: express.RequestHandler = async (req, res) => {
  try {
    await ensureDatabaseReady();
    const ip = getClientIp(req);
    const { email, idToken, newPassword } = req.body as {
      email?: string;
      idToken?: string;
      newPassword?: string;
    };

    const cleanEmail = (email || '').trim().toLowerCase();
    const rawPassword = newPassword || '';

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please enter a valid Email ID.' });
    }
    if (!idToken || typeof idToken !== 'string') {
      return res.status(400).json({ error: 'Google email verification credential is required.' });
    }

    const decoded = await adminAuth.verifyIdToken(idToken);
    const verifiedEmail = (decoded.email || '').trim().toLowerCase();
    if (!decoded.email_verified || !verifiedEmail || verifiedEmail !== cleanEmail) {
      return res.status(403).json({
        error: 'The Google account you signed in with does not match the entered Email ID.',
      });
    }

    const userRows = await db
      .select()
      .from(users)
      .where(sql`LOWER(${users.email}) = LOWER(${cleanEmail})`)
      .limit(1);
    const target = userRows[0];

    if (!target) {
      return res.status(404).json({
        error: 'No existing ERP account matches this Email ID. Please use Sign Up or Create Account.',
      });
    }
    if (target.status !== 'Active') {
      return res.status(403).json({
        error: `This account is currently ${target.status}. Contact your Administrator.`,
      });
    }

    const isPrivileged =
      target.isSuperAdmin === 1 || target.roleId === 'ROLE-SUPER-ADMIN' || target.roleId === 'ROLE-ADMIN';
    const minLen = isPrivileged ? 8 : 6;
    if (rawPassword.length < minLen) {
      return res.status(400).json({
        error: `New password must be at least ${minLen} characters.`,
      });
    }

    const { salt, hash } = hashPassword(rawPassword);
    const nowIso = new Date().toISOString();

    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ passwordSalt: salt, passwordHash: hash, updatedAt: nowIso })
        .where(eq(users.id, target.id));

      await tx
        .update(passwordResetTokens)
        .set({ status: 'Used', usedAt: nowIso })
        .where(and(eq(passwordResetTokens.userId, target.id), eq(passwordResetTokens.status, 'Pending')));

      await tx
        .update(userSessions)
        .set({ status: 'Revoked', logoutAt: nowIso })
        .where(and(eq(userSessions.userId, target.id), eq(userSessions.status, 'Active')));
    });

    await recordAuditLog({
      actorUserId: target.id,
      actorUsername: target.username,
      action: 'PASSWORD_RESET_GOOGLE_VERIFIED',
      module: 'ERP Auth',
      recordId: target.id,
      updatedValue: { sessionsRevoked: true },
      result: 'Success',
      ipAddress: ip,
    });

    await recordUserActivity({
      userId: target.id,
      username: target.username,
      userName: target.fullName,
      employeeId: target.empCode,
      moduleKey: 'pmo',
      moduleName: 'ERP Security',
      actionType: 'UPDATE',
      description: 'Reset account password after Google email ownership verification',
      recordId: target.id,
      ipAddress: ip,
    });

    return res.json({
      ok: true,
      message: 'Email verified via Google and password updated. You can now sign in.',
    });
  } catch (err: unknown) {
    return res.status(401).json({
      error: err instanceof Error ? err.message : 'Google email verification failed.',
    });
  }
};

export const changePassword: express.RequestHandler = async (req, res) => {
  try {
    await ensureDatabaseReady();
    const actor = req.auth!.user;
    const sessionId = req.auth!.sessionId;
    const ip = getClientIp(req);
    const { currentPassword, newPassword } = req.body as {
      currentPassword?: string;
      newPassword?: string;
    };

    const userRows = await db.select().from(users).where(eq(users.id, actor.id)).limit(1);
    const pgUser = userRows[0];
    if (!pgUser || pgUser.status !== 'Active') {
      return res.status(404).json({ error: 'Active account not found.' });
    }

    const isPrivileged =
      pgUser.isSuperAdmin === 1 || pgUser.roleId === 'ROLE-SUPER-ADMIN' || pgUser.roleId === 'ROLE-ADMIN';
    const minLen = isPrivileged ? 8 : 6;
    const rawNew = newPassword || '';

    if (rawNew.length < minLen) {
      return res.status(400).json({ error: `New password must be at least ${minLen} characters.` });
    }

    const hasExistingPassword = Boolean(
      pgUser.passwordHash && pgUser.passwordHash !== 'GOOGLE_OAUTH_ONLY' && pgUser.passwordSalt
    );

    if (hasExistingPassword) {
      if (!currentPassword) {
        return res.status(400).json({ error: 'Enter your current password.' });
      }
      if (!verifyPassword(currentPassword, pgUser.passwordSalt, pgUser.passwordHash)) {
        return res.status(401).json({ error: 'Current password is incorrect.' });
      }
    }

    const { salt, hash } = hashPassword(rawNew);
    const nowIso = new Date().toISOString();

    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ passwordSalt: salt, passwordHash: hash, updatedAt: nowIso })
        .where(eq(users.id, actor.id));

      await tx
        .update(passwordResetTokens)
        .set({ status: 'Used', usedAt: nowIso })
        .where(and(eq(passwordResetTokens.userId, actor.id), eq(passwordResetTokens.status, 'Pending')));

      await tx
        .update(userSessions)
        .set({ status: 'Revoked', logoutAt: nowIso })
        .where(
          and(
            eq(userSessions.userId, actor.id),
            eq(userSessions.status, 'Active'),
            ne(userSessions.id, sessionId)
          )
        );
    });

    await recordAuditLog({
      actorUserId: actor.id,
      actorUsername: actor.username,
      action: 'CHANGE_OWN_PASSWORD',
      module: 'ERP Auth',
      recordId: actor.id,
      updatedValue: { otherSessionsRevoked: true },
      result: 'Success',
      ipAddress: ip,
    });

    await recordUserActivity({
      userId: actor.id,
      username: actor.username,
      userName: actor.full_name,
      employeeId: actor.emp_code,
      moduleKey: req.auth!.isSuperAdmin ? 'super_admin' : 'pmo',
      moduleName: 'Executive Profile',
      actionType: 'UPDATE',
      description: 'Updated own account password',
      recordId: actor.id,
      ipAddress: ip,
    });

    return res.json({
      ok: true,
      message: 'Password updated successfully.',
    });
  } catch (err: unknown) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed updating password.',
    });
  }
};
