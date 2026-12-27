import React, { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard,
  Users,
  ShieldPlus,
  SlidersHorizontal,
  Activity,
  FileWarning,
  ServerCog,
  RefreshCw,
  LogOut,
  ArrowLeft,
  Sun,
  Moon,
  ShieldCheck,
  Menu,
  X,
  AlertCircle,
} from 'lucide-react';
import { AuthUser } from '../../types/auth';
import { apiFetch as rawApiFetch } from '../../services/api';
import {
  ActivityLogItem,
  AdminAccountItem,
  AuditLogItem,
  DepartmentItem,
  EffectivePermissionsMap,
  EmployeeDetailResponse,
  LoginAttemptItem,
  LoginSessionItem,
  ManagedUserItem,
  ModuleItem,
  PermissionActionItem,
  ProjectRegistryItem,
  RoleItem,
  SuperAdminDashboardData,
} from '../../types/superAdmin';
import { SUPER_ADMIN_TAB_KEY, navigateToPath } from '../../utils/navigation';
import { useERP } from '../../context/ERPContext';
import { SamsBrandLogo } from '../auth/SamsBrandLogo';
import { SuperAdminAuthScreen } from './SuperAdminAuthScreen';
import { SuperAdminDashboardTab } from './SuperAdminDashboardTab';
import { SuperAdminUsersTab } from './SuperAdminUsersTab';
import { SuperAdminAdminsTab } from './SuperAdminAdminsTab';
import { SuperAdminRolesModulesTab } from './SuperAdminRolesModulesTab';
import { SuperAdminActivitiesTab } from './SuperAdminActivitiesTab';
import { SuperAdminAuditSystemTab } from './SuperAdminAuditSystemTab';

type SuperAdminTabId =
  | 'dashboard'
  | 'users'
  | 'admins'
  | 'roles'
  | 'activities'
  | 'audit'
  | 'system';

interface SuperAdminPortalProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

const TAB_CONFIG: Array<{
  id: SuperAdminTabId;
  label: string;
  subtitle: string;
  icon: React.ReactNode;
}> = [
  {
    id: 'dashboard',
    label: 'Dashboard Overview',
    subtitle: 'Enterprise KPIs, 5 live analytics charts & system pulse',
    icon: <LayoutDashboard className="w-4 h-4" />,
  },
  {
    id: 'users',
    label: 'Employee & User Management',
    subtitle: 'Accounts, designations, site assignments, password resets & overrides',
    icon: <Users className="w-4 h-4" />,
  },
  {
    id: 'admins',
    label: 'Admin Accounts',
    subtitle: 'Authorized Super Admin & Admin provisioning directory',
    icon: <ShieldPlus className="w-4 h-4" />,
  },
  {
    id: 'roles',
    label: 'Modules & RBAC Roles',
    subtitle: '15 ERP modules × 7 permissions & custom role builder',
    icon: <SlidersHorizontal className="w-4 h-4" />,
  },
  {
    id: 'activities',
    label: 'User Activity History',
    subtitle: 'Chronological per-user ERP telemetry, logins, approvals & exports',
    icon: <Activity className="w-4 h-4" />,
  },
  {
    id: 'audit',
    label: 'Audit Logs',
    subtitle: 'Immutable append-only security & administrative audit ledger',
    icon: <FileWarning className="w-4 h-4" />,
  },
  {
    id: 'system',
    label: 'System & Security',
    subtitle: 'Projects, sites, departments, active JWT sessions & login attempts',
    icon: <ServerCog className="w-4 h-4" />,
  },
];

export const SuperAdminPortal: React.FC<SuperAdminPortalProps> = ({
  theme,
  onToggleTheme,
}) => {
  const {
    authToken: erpAuthToken,
    authUser: erpAuthUser,
    loginSession,
    logoutSession,
  } = useERP();

  const isErpSuperAdmin = Boolean(
    erpAuthUser &&
      (erpAuthUser.isSuperAdmin || erpAuthUser.canonicalRole === 'SUPER_ADMIN')
  );

  const [token, setToken] = useState<string | null>(() =>
    isErpSuperAdmin ? erpAuthToken : null
  );
  const [adminUser, setAdminUser] = useState<AuthUser | null>(() =>
    isErpSuperAdmin ? erpAuthUser : null
  );

  useEffect(() => {
    if (isErpSuperAdmin && erpAuthUser) {
      setToken(erpAuthToken);
      setAdminUser(erpAuthUser);
    } else if (!erpAuthUser) {
      setToken(null);
      setAdminUser(null);
    }
  }, [isErpSuperAdmin, erpAuthToken, erpAuthUser]);

  const [statusLoading, setStatusLoading] = useState(true);
  const [portalStatus, setPortalStatus] = useState<{
    initialized: boolean;
    requiresSetupCode: boolean;
  }>({ initialized: true, requiresSetupCode: false });

  const [activeTab, setActiveTab] = useState<SuperAdminTabId>(() => {
    try {
      const raw = localStorage.getItem(SUPER_ADMIN_TAB_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { userId?: string; tab?: SuperAdminTabId };
        if (parsed.tab && (!erpAuthUser?.id || parsed.userId === erpAuthUser.id)) {
          return parsed.tab;
        }
      }
    } catch {
      // ignore
    }
    return 'dashboard';
  });

  const reconciledTabUserRef = React.useRef<string | null>(null);

  useEffect(() => {
    if (!adminUser?.id) {
      reconciledTabUserRef.current = null;
      return;
    }
    if (reconciledTabUserRef.current !== adminUser.id) {
      reconciledTabUserRef.current = adminUser.id;
      try {
        const raw = localStorage.getItem(SUPER_ADMIN_TAB_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as { userId?: string; tab?: SuperAdminTabId };
          if (parsed.userId && parsed.userId !== adminUser.id) {
            setActiveTab('dashboard');
            return;
          }
          if (parsed.tab && parsed.userId === adminUser.id) {
            setActiveTab(parsed.tab);
            return;
          }
        }
      } catch {
        // ignore
      }
    }
    try {
      localStorage.setItem(
        SUPER_ADMIN_TAB_KEY,
        JSON.stringify({ userId: adminUser.id, tab: activeTab })
      );
    } catch {
      // ignore
    }
  }, [adminUser?.id, activeTab]);

  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [dataLoading, setDataLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [dashboard, setDashboard] = useState<SuperAdminDashboardData | null>(null);
  const [admins, setAdmins] = useState<AdminAccountItem[]>([]);
  const [users, setUsers] = useState<ManagedUserItem[]>([]);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [modules, setModules] = useState<ModuleItem[]>([]);
  const [permissionActions, setPermissionActions] = useState<PermissionActionItem[]>([]);
  const [projects, setProjects] = useState<ProjectRegistryItem[]>([]);
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [sessions, setSessions] = useState<LoginSessionItem[]>([]);
  const [loginAttempts, setLoginAttempts] = useState<LoginAttemptItem[]>([]);
  const [activities, setActivities] = useState<ActivityLogItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);

  const loadPortalStatus = useCallback(async () => {
    setStatusLoading(true);
    try {
      const res = await rawApiFetch('/api/super-admin/status');
      const data = await res.json();
      if (res.ok) {
        setPortalStatus({
          initialized: Boolean(data.initialized),
          requiresSetupCode: Boolean(data.requiresSetupCode),
        });
      }
    } catch {
      // keep safe default
    } finally {
      setStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPortalStatus();
  }, [loadPortalStatus]);

  const apiFetch = useCallback(
    async <T = any>(url: string, init?: RequestInit): Promise<T> => {
      if (!adminUser) {
        throw new Error('Super Admin session is not active.');
      }
      const res = await rawApiFetch(url, {
        ...init,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(init?.headers || {}),
        },
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401 || res.status === 403) {
        if (res.status === 401) {
          setToken(null);
          setAdminUser(null);
          logoutSession();
        }
        throw new Error(data.error || 'Super Admin authorization required.');
      }
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      return data as T;
    },
    [adminUser, token, logoutSession]
  );

  const refreshAllData = useCallback(async () => {
    if (!adminUser) return;
    setDataLoading(true);
    setLoadError(null);
    try {
      const [
        dashData,
        adminsData,
        usersData,
        rolesData,
        modulesData,
        sysData,
        actData,
        auditData,
      ] = await Promise.all([
        apiFetch<SuperAdminDashboardData>('/api/super-admin/dashboard'),
        apiFetch<{ admins: AdminAccountItem[] }>('/api/super-admin/admins'),
        apiFetch<{ users: ManagedUserItem[] }>('/api/super-admin/users?includeArchived=true'),
        apiFetch<{ roles: RoleItem[] }>('/api/super-admin/roles'),
        apiFetch<{ modules: ModuleItem[]; permissions: PermissionActionItem[] }>(
          '/api/super-admin/modules'
        ),
        apiFetch<{
          projects: ProjectRegistryItem[];
          departments: DepartmentItem[];
          sessions: LoginSessionItem[];
          loginAttempts: LoginAttemptItem[];
        }>('/api/super-admin/system-entities'),
        apiFetch<{ activities: ActivityLogItem[] }>('/api/super-admin/activities?limit=300'),
        apiFetch<{ auditLogs: AuditLogItem[] }>('/api/super-admin/audit-logs?limit=300'),
      ]);

      setDashboard(dashData);
      setAdmins(adminsData.admins || []);
      setUsers(usersData.users || []);
      setRoles(rolesData.roles || []);
      setModules(modulesData.modules || []);
      setPermissionActions(modulesData.permissions || []);
      setProjects(sysData.projects || []);
      setDepartments(sysData.departments || []);
      setSessions(sysData.sessions || []);
      setLoginAttempts(sysData.loginAttempts || []);
      setActivities(actData.activities || []);
      setAuditLogs(auditData.auditLogs || []);
    } catch (err: unknown) {
      setLoadError(
        err instanceof Error ? err.message : 'Failed to synchronize Super Admin telemetry.'
      );
    } finally {
      setDataLoading(false);
    }
  }, [adminUser, apiFetch]);

  useEffect(() => {
    if (adminUser) {
      refreshAllData();
    }
  }, [adminUser, refreshAllData]);

  const handleAuthenticated = (
    nextToken: string,
    user: AuthUser,
    permissions?: EffectivePermissionsMap,
    redirectTo?: string
  ) => {
    setToken(nextToken);
    setAdminUser(user);
    setPortalStatus((prev) => ({ ...prev, initialized: true }));
    loginSession(nextToken, user, permissions, redirectTo || '/super-admin');
  };

  const handleLogout = async () => {
    if (adminUser) {
      try {
        await rawApiFetch('/api/super-admin/logout', {
          method: 'POST',
          ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
        });
      } catch {
        // ignore network error on logout
      }
    }
    setToken(null);
    setAdminUser(null);
    setDashboard(null);
    setActiveTab('dashboard');
    try {
      localStorage.removeItem(SUPER_ADMIN_TAB_KEY);
    } catch {
      // ignore
    }
    logoutSession();
    navigateToPath('/');
  };

  // --- Mutation Handlers ---
  const handleCreateAdmin = async (payload: {
    fullName: string;
    employeeId: string;
    username: string;
    email: string;
    phone: string;
    password: string;
    confirmPassword: string;
    department: string;
    designation: string;
    status: 'Active' | 'Inactive';
    adminLevel: 'Super Admin' | 'Admin';
  }) => {
    await apiFetch('/api/super-admin/admins', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await refreshAllData();
  };

  const handleUpdateAdmin = async (
    adminId: string,
    updates: {
      status?: 'Active' | 'Inactive';
      department?: string;
      designation?: string;
      adminLevel?: 'Super Admin' | 'Admin';
    }
  ) => {
    await apiFetch(`/api/super-admin/admins/${encodeURIComponent(adminId)}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    await refreshAllData();
  };

  const handleCreateUser = async (payload: Record<string, string>) => {
    await apiFetch('/api/super-admin/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await refreshAllData();
  };

  const handleUpdateUser = async (userId: string, payload: Record<string, string>) => {
    await apiFetch(`/api/super-admin/users/${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    await refreshAllData();
  };

  const handleResetPassword = async (userId: string, newPassword: string) => {
    await apiFetch(`/api/super-admin/users/${encodeURIComponent(userId)}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ newPassword }),
    });
    await refreshAllData();
  };

  const handleArchiveUser = async (userId: string) => {
    await apiFetch(`/api/super-admin/users/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
    });
    await refreshAllData();
  };

  const handleFetchUserDetail = async (userId: string): Promise<EmployeeDetailResponse> => {
    return apiFetch<EmployeeDetailResponse>(`/api/super-admin/users/${encodeURIComponent(userId)}`);
  };

  const handleSaveUserPermissions = async (
    userId: string,
    permissions: EffectivePermissionsMap
  ) => {
    await apiFetch(`/api/super-admin/users/${encodeURIComponent(userId)}/permissions`, {
      method: 'PUT',
      body: JSON.stringify({ permissions }),
    });
    await refreshAllData();
  };

  const handleToggleModuleActive = async (moduleId: string, isActive: boolean) => {
    await apiFetch(`/api/super-admin/modules/${encodeURIComponent(moduleId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    });
    await refreshAllData();
  };

  const handleSaveRolePermissions = async (
    roleId: string,
    permissions: EffectivePermissionsMap
  ) => {
    await apiFetch(`/api/super-admin/roles/${encodeURIComponent(roleId)}/permissions`, {
      method: 'PUT',
      body: JSON.stringify({ permissions }),
    });
    await refreshAllData();
  };

  const handleCreateRole = async (payload: {
    name: string;
    description: string;
    permissions: EffectivePermissionsMap;
  }) => {
    await apiFetch('/api/super-admin/roles', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await refreshAllData();
  };

  const handleDeleteRole = async (roleId: string) => {
    await apiFetch(`/api/super-admin/roles/${encodeURIComponent(roleId)}`, {
      method: 'DELETE',
    });
    await refreshAllData();
  };

  const handleCreateProject = async (payload: Record<string, any>) => {
    await apiFetch('/api/super-admin/projects', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await refreshAllData();
  };

  const handleUpdateProject = async (id: string, payload: Record<string, any>) => {
    await apiFetch(`/api/super-admin/projects/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    await refreshAllData();
  };

  const handleCreateDepartment = async (payload: Record<string, string>) => {
    await apiFetch('/api/super-admin/departments', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await refreshAllData();
  };

  const handleRevokeSession = async (sessionId: string) => {
    await apiFetch(`/api/super-admin/sessions/${encodeURIComponent(sessionId)}/revoke`, {
      method: 'POST',
    });
    await refreshAllData();
  };

  if (statusLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4EEE4] dark:bg-[#061814] text-[#26352F] dark:text-[#F0ECE3] text-sm font-medium">
        Initializing SAM&apos;S Super Admin Security Gateway...
      </div>
    );
  }

  if (!adminUser) {
    return (
      <SuperAdminAuthScreen
        initialized={portalStatus.initialized}
        requiresSetupCode={portalStatus.requiresSetupCode}
        theme={theme}
        onToggleTheme={onToggleTheme}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  const currentTabMeta = TAB_CONFIG.find((t) => t.id === activeTab) || TAB_CONFIG[0];

  const renderSidebarNav = () => (
    <div className="flex flex-col h-full text-[#EAE3D5]">
      <div className="px-4 pt-4 pb-3.5 border-b border-white/10">
        <div className="rounded-xl bg-[#061814] border border-[#2C4B42] px-3 py-2.5">
          <SamsBrandLogo className="w-full max-w-[195px]" />
          <div className="mt-2 pt-2 border-t border-white/10 flex items-center justify-between text-[10px] uppercase tracking-wider font-semibold text-[#E8C58C]">
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[#E8C58C]" />
              Super Admin Portal
            </span>
            <span className="font-mono text-[#9BB1A7]">RBAC</span>
          </div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {TAB_CONFIG.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[13px] transition-colors text-left cursor-pointer border ${
                isActive
                  ? 'bg-[#0B382D] text-white font-semibold border-[#B99A65]/55'
                  : 'text-[#C4D2CB] hover:text-white hover:bg-white/[0.06] border-transparent'
              }`}
            >
              <span className={isActive ? 'text-[#E8C58C]' : 'text-[#9BB1A7]'}>{item.icon}</span>
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-white/10 space-y-2">
        <div className="px-2.5 py-2 rounded-lg bg-white/[0.04] border border-white/10">
          <div className="text-xs font-semibold text-white truncate">{adminUser.fullName}</div>
          <div className="text-[11px] text-[#9BB1A7] truncate">
            @{adminUser.username} · {adminUser.empCode}
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigateToPath('/')}
          className="w-full h-9 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-[#EAE3D5] flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Return to ERP</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F4EEE4] dark:bg-[#061814] text-[#26352F] dark:text-[#F0ECE3]">
      {/* Desktop Isolated Super Admin Sidebar */}
      <aside
        className="hidden lg:flex w-[272px] shrink-0 h-screen sticky top-0 flex-col border-r border-[#1C3D34] select-none"
        style={{
          background: 'linear-gradient(180deg, #062B23 0%, #041A15 65%, #041A15 100%)',
        }}
      >
        {renderSidebarNav()}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside
            className="relative z-10 w-[272px] h-full flex flex-col border-r border-[#1C3D34]"
            style={{
              background: 'linear-gradient(180deg, #062B23 0%, #041A15 65%, #041A15 100%)',
            }}
          >
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="absolute top-3 right-3 p-1.5 rounded-md text-[#C4D2CB] hover:text-white"
              aria-label="Close navigation"
            >
              <X className="w-4 h-4" />
            </button>
            {renderSidebarNav()}
          </aside>
        </div>
      )}

      {/* Main Super Admin Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 px-4 lg:px-6 bg-white/95 dark:bg-[#0D2620]/95 backdrop-blur border-b border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-[#26352F] dark:text-[#F0ECE3]"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#B99A65] dark:text-[#E8C58C]">
                  SAM&apos;S Control Plane
                </span>
                <span className="text-[#718078]">/</span>
                <h1 className="font-display text-sm sm:text-base font-bold text-[#26352F] dark:text-[#F0ECE3] truncate">
                  {currentTabMeta.label}
                </h1>
              </div>
              <p className="hidden sm:block text-[11px] text-[#718078] dark:text-[#9BB1A7] truncate">
                {currentTabMeta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={refreshAllData}
              disabled={dataLoading}
              className="h-9 px-3 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#F8F5EF] dark:bg-[#061814] text-xs font-medium text-[#26352F] dark:text-[#F0ECE3] hover:border-[#B99A65] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${dataLoading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle color theme"
              className="h-9 w-9 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#F8F5EF] dark:bg-[#061814] flex items-center justify-center text-[#26352F] dark:text-[#F0ECE3] hover:border-[#B99A65] cursor-pointer"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="h-9 px-3 rounded-lg bg-[#DC5555]/10 hover:bg-[#DC5555]/20 border border-[#DC5555]/35 text-[#DC5555] dark:text-[#DC5555] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto space-y-4">
          {loadError && (
            <div className="p-3 rounded-lg bg-[#DC5555]/10 border border-[#DC5555]/40 text-xs text-[#9E3F33] dark:text-[#DC5555] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{loadError}</span>
              </div>
              <button
                type="button"
                onClick={refreshAllData}
                className="underline font-semibold cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {activeTab === 'dashboard' && (
            <SuperAdminDashboardTab
              data={dashboard}
              loading={dataLoading}
              theme={theme}
              onOpenActivities={() => setActiveTab('activities')}
            />
          )}

          {activeTab === 'users' && (
            <SuperAdminUsersTab
              users={users}
              roles={roles}
              modules={modules}
              permissionActions={permissionActions}
              projects={projects}
              departments={departments}
              currentUserId={adminUser.id}
              onCreateUser={handleCreateUser}
              onUpdateUser={handleUpdateUser}
              onResetPassword={handleResetPassword}
              onArchiveUser={handleArchiveUser}
              onFetchUserDetail={handleFetchUserDetail}
              onSaveUserPermissions={handleSaveUserPermissions}
            />
          )}

          {activeTab === 'admins' && (
            <SuperAdminAdminsTab
              admins={admins}
              departments={departments}
              currentUserId={adminUser.id}
              onCreateAdmin={handleCreateAdmin}
              onUpdateAdmin={handleUpdateAdmin}
              onResetPassword={handleResetPassword}
            />
          )}

          {activeTab === 'roles' && (
            <SuperAdminRolesModulesTab
              roles={roles}
              modules={modules}
              permissionActions={permissionActions}
              onToggleModuleActive={handleToggleModuleActive}
              onSaveRolePermissions={handleSaveRolePermissions}
              onCreateRole={handleCreateRole}
              onDeleteRole={handleDeleteRole}
            />
          )}

          {activeTab === 'activities' && (
            <SuperAdminActivitiesTab
              activities={activities}
              modules={modules}
              projects={projects}
            />
          )}

          {activeTab === 'audit' && (
            <SuperAdminAuditSystemTab
              mode="audit"
              auditLogs={auditLogs}
              projects={projects}
              departments={departments}
              sessions={sessions}
              loginAttempts={loginAttempts}
              currentUserId={adminUser.id}
              onCreateProject={handleCreateProject}
              onUpdateProject={handleUpdateProject}
              onCreateDepartment={handleCreateDepartment}
              onRevokeSession={handleRevokeSession}
            />
          )}

          {activeTab === 'system' && (
            <SuperAdminAuditSystemTab
              mode="system"
              auditLogs={auditLogs}
              projects={projects}
              departments={departments}
              sessions={sessions}
              loginAttempts={loginAttempts}
              currentUserId={adminUser.id}
              onCreateProject={handleCreateProject}
              onUpdateProject={handleUpdateProject}
              onCreateDepartment={handleCreateDepartment}
              onRevokeSession={handleRevokeSession}
            />
          )}
        </main>
      </div>
    </div>
  );
};
