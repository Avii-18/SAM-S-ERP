import { asc, eq } from 'drizzle-orm';
import { db } from '../config/database.ts';
import {
  employees,
  modules,
  permissions,
  rolePermissions,
  roles,
  userPermissions,
  users,
} from '../../../src/db/schema.ts';
import { DbUserRow, EffectivePermissionsMap, PermissionActionKey } from '../models/types.ts';

export function normalizeModuleKey(moduleKey: string): string {
  if (moduleKey === 'site_ops') return 'site_operations';
  if (moduleKey === 'approvals') return 'pmo';
  return moduleKey;
}

export function mapPgUserToDbUserRow(u: typeof users.$inferSelect): DbUserRow {
  return {
    id: u.id,
    username: u.username,
    email: u.email,
    full_name: u.fullName,
    password_salt: u.passwordSalt,
    password_hash: u.passwordHash,
    role_id: u.roleId,
    role_name: u.roleName,
    organization: u.organization,
    city: u.city,
    phone: u.phone,
    emp_code: u.empCode,
    designation: u.designation,
    rera_signatory_id: u.reraSignatoryId,
    bio: u.bio,
    status: u.status,
    account_completed: u.accountCompleted,
    is_super_admin: u.isSuperAdmin,
    last_login_at: u.lastLoginAt,
    last_active_at: u.lastActiveAt,
    created_at: u.createdAt,
    updated_at: u.updatedAt,
  };
}

export function resolveCanonicalRole(u: Pick<DbUserRow, 'role_id' | 'role_name' | 'is_super_admin'>): string {
  if (
    u.is_super_admin === 1 ||
    u.role_id === 'ROLE-SUPER-ADMIN' ||
    u.role_name?.trim().toUpperCase().replace(/\s+/g, '_') === 'SUPER_ADMIN'
  ) {
    return 'SUPER_ADMIN';
  }
  if (u.role_id === 'ROLE-ADMIN') {
    return 'ADMIN';
  }
  return u.role_name;
}

export async function sanitizeUserRow(u: DbUserRow) {
  const canonicalRole = resolveCanonicalRole(u);
  const empRows = await db
    .select({ designation: employees.designation })
    .from(employees)
    .where(eq(employees.userId, u.id))
    .limit(1);
  const resolvedDesignation =
    (u.designation || '').trim() || (empRows[0]?.designation || '').trim() || u.role_name;
  return {
    id: u.id,
    username: u.username,
    email: u.email,
    fullName: u.full_name,
    role: u.role_name,
    designation: resolvedDesignation,
    canonicalRole,
    roleId: u.role_id,
    organization: u.organization,
    city: u.city,
    phone: u.phone,
    empCode: u.emp_code,
    reraSignatoryId: u.rera_signatory_id || '',
    bio: u.bio || '',
    status: u.status,
    isSuperAdmin: canonicalRole === 'SUPER_ADMIN',
    accountCompleted: u.account_completed === 1,
    lastLoginAt: u.last_login_at,
    lastActiveAt: u.last_active_at,
    createdAt: u.created_at,
  };
}

export async function getUserEffectivePermissions(userId: string): Promise<{
  isSuperAdmin: boolean;
  roleId: string;
  roleName: string;
  disabledModules: string[];
  permissions: EffectivePermissionsMap;
}> {
  const userRows = await db
    .select({
      id: users.id,
      roleId: users.roleId,
      isSuperAdmin: users.isSuperAdmin,
      resolvedRoleName: roles.name,
      roleIsSuper: roles.isSuperAdmin,
    })
    .from(users)
    .innerJoin(roles, eq(roles.id, users.roleId))
    .where(eq(users.id, userId))
    .limit(1);

  const user = userRows[0];

  const moduleRows = await db
    .select({
      id: modules.id,
      moduleKey: modules.moduleKey,
      isActive: modules.isActive,
    })
    .from(modules)
    .orderBy(asc(modules.displayOrder));

  const disabledModules = moduleRows.filter((m) => m.isActive === 0).map((m) => m.moduleKey);
  const permissionsMap: EffectivePermissionsMap = {};

  const isSuper = Boolean(user && (user.isSuperAdmin === 1 || user.roleIsSuper === 1));

  if (!user) {
    return {
      isSuperAdmin: false,
      roleId: '',
      roleName: '',
      disabledModules,
      permissions: permissionsMap,
    };
  }

  for (const m of moduleRows) {
    permissionsMap[m.moduleKey] = {
      view: isSuper,
      create: isSuper,
      edit: isSuper,
      delete: isSuper,
      approve: isSuper,
      export: isSuper,
      manage: isSuper,
    };
  }

  if (isSuper) {
    return {
      isSuperAdmin: true,
      roleId: user.roleId,
      roleName: user.resolvedRoleName,
      disabledModules: [],
      permissions: permissionsMap,
    };
  }

  const rolePermRows = await db
    .select({
      moduleKey: modules.moduleKey,
      isActive: modules.isActive,
      actionKey: permissions.actionKey,
      allowed: rolePermissions.allowed,
    })
    .from(rolePermissions)
    .innerJoin(modules, eq(modules.id, rolePermissions.moduleId))
    .innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId))
    .where(eq(rolePermissions.roleId, user.roleId));

  for (const row of rolePermRows) {
    const action = row.actionKey as PermissionActionKey;
    if (permissionsMap[row.moduleKey]) {
      permissionsMap[row.moduleKey][action] = row.isActive === 1 && row.allowed === 1;
    }
  }

  const userPermRows = await db
    .select({
      moduleKey: modules.moduleKey,
      isActive: modules.isActive,
      actionKey: permissions.actionKey,
      allowed: userPermissions.allowed,
    })
    .from(userPermissions)
    .innerJoin(modules, eq(modules.id, userPermissions.moduleId))
    .innerJoin(permissions, eq(permissions.id, userPermissions.permissionId))
    .where(eq(userPermissions.userId, user.id));

  for (const row of userPermRows) {
    const action = row.actionKey as PermissionActionKey;
    if (permissionsMap[row.moduleKey]) {
      permissionsMap[row.moduleKey][action] = row.isActive === 1 && row.allowed === 1;
    }
  }

  return {
    isSuperAdmin: false,
    roleId: user.roleId,
    roleName: user.resolvedRoleName,
    disabledModules,
    permissions: permissionsMap,
  };
}
