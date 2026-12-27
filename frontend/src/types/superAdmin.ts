export type PermissionActionKey =
  | 'view'
  | 'create'
  | 'edit'
  | 'delete'
  | 'approve'
  | 'export'
  | 'manage';

export type EffectivePermissionsMap = Record<string, Record<PermissionActionKey, boolean>>;

export interface PermissionActionItem {
  id: string;
  actionKey: PermissionActionKey;
  label: string;
  description: string;
}

export interface ModuleItem {
  id: string;
  moduleKey: string;
  name: string;
  category: 'OFFICE MANAGEMENT' | 'SITE MANAGEMENT' | 'CRM' | 'AI TOOLS';
  description: string;
  displayOrder: number;
  isActive: number;
  usageCount?: number;
}

export interface RoleItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  isSystem: boolean;
  isSuperAdmin: boolean;
  userCount: number;
  createdAt: string;
  updatedAt: string;
  permissions: EffectivePermissionsMap;
}

export interface AdminAccountItem {
  adminId: string;
  userId: string;
  employeeId: string;
  department: string;
  designation: string;
  adminLevel: 'Super Admin' | 'Admin';
  status: 'Active' | 'Inactive';
  createdByUserId: string | null;
  createdByUsername: string | null;
  createdAt: string;
  updatedAt: string;
  username: string;
  email: string;
  fullName: string;
  phone: string;
  lastLoginAt: string | null;
  lastActiveAt: string | null;
  pendingPasswordReset?: boolean;
  passwordResetRequestedAt?: string | null;
}

export interface ManagedUserItem {
  id: string;
  username: string;
  email: string;
  fullName: string;
  roleId: string;
  roleName: string;
  organization: string;
  city: string;
  phone: string;
  empCode: string;
  status: 'Active' | 'Inactive' | 'Suspended' | 'Archived';
  isSuperAdmin: number;
  lastLoginAt: string | null;
  lastActiveAt: string | null;
  createdAt: string;
  employeeId: string | null;
  department: string | null;
  designation: string | null;
  assignedProjectId: string | null;
  assignedProjectName: string | null;
  assignedSite: string | null;
  joiningDate: string | null;
  activeSessions: number;
  activityCount: number;
  pendingPasswordReset?: boolean;
  passwordResetRequestedAt?: string | null;
}

export interface EmployeeDetailResponse {
  profile: ManagedUserItem;
  effectivePermissions: EffectivePermissionsMap;
  userOverrides: Array<{
    moduleKey: string;
    actionKey: PermissionActionKey;
    allowed: number;
  }>;
  sessions: Array<{
    id: string;
    portal: string;
    ipAddress: string;
    status: string;
    loginAt: string;
    lastActiveAt: string;
    logoutAt: string | null;
  }>;
  activities: ActivityLogItem[];
}

export interface ActivityLogItem {
  id: string;
  userId: string;
  username: string;
  userName: string;
  employeeId: string;
  moduleKey: string;
  moduleName: string;
  actionType: string;
  description: string;
  projectId: string | null;
  projectName: string | null;
  siteName?: string | null;
  recordId?: string | null;
  ipAddress: string;
  createdAt: string;
}

export interface AuditLogItem {
  id: string;
  actorUserId: string | null;
  actorUsername: string;
  action: string;
  module: string;
  recordId: string | null;
  previousValue: string | null;
  updatedValue: string | null;
  result: 'Success' | 'Denied' | 'Failed';
  ipAddress: string;
  createdAt: string;
}

export interface ProjectRegistryItem {
  id: string;
  code: string;
  name: string;
  city: string;
  location: string;
  site_name: string;
  status: string;
  progress: number;
  workforce_count: number;
  pending_approvals_count: number;
  is_custom: number;
  updated_at: string;
  assignedEmployees?: number;
}

export interface DepartmentItem {
  id: string;
  name: string;
  code: string;
  head_name: string;
  description: string;
  created_at: string;
  memberCount?: number;
}

export interface LoginSessionItem {
  id: string;
  userId: string;
  portal: 'erp' | 'super_admin';
  ipAddress: string;
  userAgent: string;
  status: string;
  loginAt: string;
  lastActiveAt: string;
  logoutAt: string | null;
  expiresAt: string;
  username: string;
  fullName: string;
  roleName: string;
}

export interface LoginAttemptItem {
  id: string;
  loginIdentifier: string;
  portal: 'erp' | 'super_admin';
  ipAddress: string;
  success: number;
  failureReason: string | null;
  attemptedAt: string;
}

export interface SuperAdminDashboardData {
  kpis: {
    totalEmployees: number;
    totalRegisteredUsers: number;
    activeUsers: number;
    inactiveUsers: number;
    totalAdministrators: number;
    totalProjects: number;
    activeSites: number;
    pendingApprovals: number;
    recentSystemActivitiesCount: number;
    activeSessionsCount: number;
  };
  charts: {
    userActivityStats: Array<{ label: string; count: number }>;
    departmentDistribution: Array<{ label: string; count: number }>;
    moduleUsageStats: Array<{ label: string; moduleKey: string; count: number }>;
    projectActivityOverview: Array<{
      id: string;
      code: string;
      name: string;
      progress: number;
      status: string;
      workforceCount: number;
      assignedEmployees: number;
      activityCount: number;
    }>;
    loginActivityTrends: Array<{ day: string; successCount: number; failedCount: number }>;
  };
  recentActivities: ActivityLogItem[];
}
