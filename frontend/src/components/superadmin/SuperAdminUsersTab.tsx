import React, { useState, useMemo } from 'react';
import {
  UserPlus,
  Search,
  Eye,
  Pencil,
  KeyRound,
  Archive,
  Power,
  X,
  AlertCircle,
  CheckCircle2,
  Shield,
  EyeOff,
  Wand2,
} from 'lucide-react';
import {
  DepartmentItem,
  EffectivePermissionsMap,
  EmployeeDetailResponse,
  ManagedUserItem,
  ModuleItem,
  PermissionActionItem,
  PermissionActionKey,
  ProjectRegistryItem,
  RoleItem,
} from '../../types/superAdmin';

interface SuperAdminUsersTabProps {
  users: ManagedUserItem[];
  roles: RoleItem[];
  modules: ModuleItem[];
  permissionActions: PermissionActionItem[];
  projects: ProjectRegistryItem[];
  departments: DepartmentItem[];
  currentUserId: string;
  onCreateUser: (payload: Record<string, string>) => Promise<void>;
  onUpdateUser: (userId: string, payload: Record<string, string>) => Promise<void>;
  onResetPassword: (userId: string, newPassword: string) => Promise<void>;
  onArchiveUser: (userId: string) => Promise<void>;
  onFetchUserDetail: (userId: string) => Promise<EmployeeDetailResponse>;
  onSaveUserPermissions: (
    userId: string,
    permissions: EffectivePermissionsMap
  ) => Promise<void>;
}

export const SuperAdminUsersTab: React.FC<SuperAdminUsersTabProps> = ({
  users,
  roles,
  modules,
  permissionActions,
  projects,
  departments,
  currentUserId,
  onCreateUser,
  onUpdateUser,
  onResetPassword,
  onArchiveUser,
  onFetchUserDetail,
  onSaveUserPermissions,
}) => {
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [roleFilter, setRoleFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [projectFilter, setProjectFilter] = useState('All');
  const [showArchived, setShowArchived] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<ManagedUserItem | null>(null);
  const [resetTarget, setResetTarget] = useState<ManagedUserItem | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<ManagedUserItem | null>(null);
  const [detailData, setDetailData] = useState<EmployeeDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [permDraft, setPermDraft] = useState<EffectivePermissionsMap | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showCreatePwd, setShowCreatePwd] = useState(false);
  const [showResetPwd, setShowResetPwd] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const generatePassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789@#$%&*!';
    let out = '';
    for (let i = 0; i < 12; i++) {
      out += chars[Math.floor(Math.random() * chars.length)];
    }
    return out;
  };

  const assignableRoles = useMemo(
    () => roles.filter((r) => !r.isSuperAdmin),
    [roles]
  );

  const [createForm, setCreateForm] = useState({
    fullName: '',
    employeeId: `EMP-${Math.floor(100 + Math.random() * 899)}`,
    username: '',
    email: '',
    phone: '',
    password: '',
    department: departments[0]?.name || 'Engineering & Technical',
    designation: 'Site Engineer',
    assignedProjectId: projects[0]?.id || '',
    assignedSite: projects[0]?.site_name || 'Mumbai HQ',
    roleId: assignableRoles.find((r) => r.id === 'ROLE-ENGINEER')?.id || 'ROLE-EMPLOYEE',
    status: 'Active',
    joiningDate: new Date().toISOString().slice(0, 10),
    city: 'Mumbai',
  });

  const [editForm, setEditForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    department: '',
    designation: '',
    assignedProjectId: '',
    assignedSite: '',
    roleId: '',
    status: 'Active',
    joiningDate: '',
    city: 'Mumbai',
  });

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (!showArchived && u.status === 'Archived') return false;
      if (deptFilter !== 'All' && u.department !== deptFilter) return false;
      if (roleFilter !== 'All' && u.roleId !== roleFilter) return false;
      if (statusFilter !== 'All' && u.status !== statusFilter) return false;
      if (projectFilter !== 'All' && u.assignedProjectId !== projectFilter) return false;
      if (q) {
        const hay = `${u.fullName} ${u.username} ${u.email} ${u.employeeId || u.empCode} ${u.department || ''} ${u.designation || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [users, search, deptFilter, roleFilter, statusFilter, projectFilter, showArchived]);

  const openEdit = (u: ManagedUserItem) => {
    setError(null);
    setEditTarget(u);
    setEditForm({
      fullName: u.fullName,
      email: u.email,
      phone: u.phone || '',
      department: u.department || 'Engineering & Technical',
      designation: u.designation || u.roleName,
      assignedProjectId: u.assignedProjectId || '',
      assignedSite: u.assignedSite || 'Mumbai HQ',
      roleId: u.roleId,
      status: u.status,
      joiningDate: u.joiningDate || u.createdAt.slice(0, 10),
      city: u.city || 'Mumbai',
    });
  };

  const openDetail = async (userId: string) => {
    setError(null);
    setDetailLoading(true);
    try {
      const resp = await onFetchUserDetail(userId);
      setDetailData(resp);
      setPermDraft(JSON.parse(JSON.stringify(resp.effectivePermissions)));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load employee profile.');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      await onCreateUser(createForm);
      setSuccessMsg(`Created employee account for ${createForm.fullName}.`);
      setCreateOpen(false);
      setCreateForm({
        ...createForm,
        fullName: '',
        employeeId: `EMP-${Math.floor(100 + Math.random() * 899)}`,
        username: '',
        email: '',
        phone: '',
        password: '',
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed creating employee.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      await onUpdateUser(editTarget.id, editForm);
      setSuccessMsg(`Updated profile for ${editForm.fullName}.`);
      setEditTarget(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed updating employee.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setError(null);
    const minLen =
      resetTarget.isSuperAdmin === 1 ||
      resetTarget.roleId === 'ROLE-SUPER-ADMIN' ||
      resetTarget.roleId === 'ROLE-ADMIN'
        ? 8
        : 6;
    if (newPassword.length < minLen) {
      setError(`Password must be at least ${minLen} characters.`);
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await onResetPassword(resetTarget.id, newPassword);
      setSuccessMsg(`Password reset for ${resetTarget.fullName}; active sessions revoked.`);
      setResetTarget(null);
      setNewPassword('');
      setConfirmNewPassword('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Password reset failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleArchiveConfirm = async () => {
    if (!archiveTarget) return;
    setError(null);
    setSubmitting(true);
    try {
      await onArchiveUser(archiveTarget.id);
      setSuccessMsg(`Archived user account for ${archiveTarget.fullName}.`);
      setArchiveTarget(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed archiving user.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveUserPerms = async () => {
    if (!detailData || !permDraft) return;
    setSubmitting(true);
    setError(null);
    try {
      await onSaveUserPermissions(detailData.profile.id, permDraft);
      setSuccessMsg(`Saved module permission overrides for ${detailData.profile.fullName}.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed saving permissions.');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleUserPerm = (moduleKey: string, actionKey: PermissionActionKey) => {
    setPermDraft((prev) => {
      if (!prev) return prev;
      const modMap = prev[moduleKey] || {
        view: false,
        create: false,
        edit: false,
        delete: false,
        approve: false,
        export: false,
        manage: false,
      };
      return {
        ...prev,
        [moduleKey]: {
          ...modMap,
          [actionKey]: !modMap[actionKey],
        },
      };
    });
  };

  return (
    <div className="space-y-5">
      {/* Header & CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-[#26352F] dark:text-[#F0ECE3]">
            Employee &amp; User Management
          </h2>
          <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
            Create accounts, assign roles/projects/sites, manage module permissions, and control access status.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setError(null);
            setCreateOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#062B23] hover:bg-[#0B382D] dark:bg-[#E8C58C] dark:hover:bg-[#B99A65] text-white dark:text-[#061814] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          <span>Create Employee Account</span>
        </button>
      </div>

      {successMsg && (
        <div className="p-3 rounded-lg bg-[#27865A]/10 border border-[#27865A]/35 text-xs text-[#15803D] dark:text-[#4ADE80] flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </span>
          <button type="button" onClick={() => setSuccessMsg(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {error && !createOpen && !editTarget && !resetTarget && !archiveTarget && (
        <div className="p-3 rounded-lg bg-[#DC5555]/10 border border-[#DC5555]/40 text-xs text-[#9E3F33] dark:text-[#DC5555] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Filter Bar */}
      <div className="p-3.5 rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-center">
        <div className="relative lg:col-span-2">
          <Search className="w-3.5 h-3.5 text-[#B99A65] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, ID, email, username..."
            className="w-full h-9 pl-8 pr-3 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
          />
        </div>

        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="h-9 px-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
        >
          <option value="All">All Departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.name}>
              {d.name}
            </option>
          ))}
        </select>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="h-9 px-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
        >
          <option value="All">All Roles</option>
          {roles.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>

        <select
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="h-9 px-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
        >
          <option value="All">All Projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        <div className="flex items-center justify-between gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 flex-1 px-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
          >
            <option value="All">All Status</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
            <option value="Suspended">Suspended</option>
            {showArchived && <option value="Archived">Archived</option>}
          </select>
          <label className="inline-flex items-center gap-1.5 text-[11px] text-[#718078] dark:text-[#9BB1A7] whitespace-nowrap cursor-pointer">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
              className="accent-[#062B23] dark:accent-[#E8C58C]"
            />
            <span>Archived</span>
          </label>
        </div>
      </div>

      {/* Users Table */}
      <div className="rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8F5EF] dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[#718078] dark:text-[#9BB1A7]">
              <tr>
                <th className="px-4 py-3 font-semibold">Employee / User</th>
                <th className="px-4 py-3 font-semibold">Employee ID</th>
                <th className="px-4 py-3 font-semibold">Department &amp; Designation</th>
                <th className="px-4 py-3 font-semibold">Project &amp; Site</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Last Login</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
              {filteredUsers.map((u) => {
                const isSelf = u.id === currentUserId;
                return (
                  <tr
                    key={u.id}
                    className="hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]/60 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                        {u.fullName} {isSelf ? '(You)' : ''}
                      </div>
                      <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                        @{u.username} · {u.email}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums">
                      {u.employeeId || u.empCode}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-[#26352F] dark:text-[#F0ECE3]">
                        {u.department || 'Unassigned'}
                      </div>
                      <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                        {u.designation || u.roleName}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-[#26352F] dark:text-[#F0ECE3] truncate max-w-[180px]">
                        {u.assignedProjectName || 'All Portfolio Sites'}
                      </div>
                      <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] truncate max-w-[180px]">
                        {u.assignedSite || 'Mumbai HQ'}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-medium text-[#062B23] dark:text-[#E8C58C]">
                      {u.roleName}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`font-semibold ${
                            u.status === 'Active'
                              ? 'text-[#16A34A] dark:text-[#4ADE80]'
                              : u.status === 'Inactive' || u.status === 'Suspended'
                                ? 'text-[#D69A28] dark:text-[#D69A28]'
                                : 'text-[#DC5555] dark:text-[#DC5555]'
                          }`}
                        >
                          {u.status}
                        </span>
                        {u.pendingPasswordReset && (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#D69A28]/15 border border-[#D69A28]/40 text-[10px] font-semibold text-[#9A6B11] dark:text-[#FBBF24]">
                            Reset Requested
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                      {u.lastLoginAt
                        ? new Date(u.lastLoginAt).toLocaleString('en-IN', { hour12: false })
                        : 'Never'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openDetail(u.id)}
                          title="View Employee Profile & Permissions"
                          className="p-1.5 rounded border border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#062B23] dark:hover:border-[#E8C58C] cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(u)}
                          title="Edit Employee Details & Role"
                          className="p-1.5 rounded border border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setError(null);
                            setResetTarget(u);
                          }}
                          title="Reset Password"
                          className="p-1.5 rounded border border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#D69A28] cursor-pointer"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() =>
                            onUpdateUser(u.id, {
                              status: u.status === 'Active' ? 'Inactive' : 'Active',
                            })
                          }
                          title={u.status === 'Active' ? 'Deactivate Account' : 'Activate Account'}
                          className="p-1.5 rounded border border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#27865A] disabled:opacity-40 cursor-pointer"
                        >
                          <Power className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={isSelf || u.status === 'Archived'}
                          onClick={() => {
                            setError(null);
                            setArchiveTarget(u);
                          }}
                          title="Archive User Account"
                          className="p-1.5 rounded border border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#DC5555] text-[#DC5555] disabled:opacity-40 cursor-pointer"
                        >
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredUsers.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-[#718078] dark:text-[#9BB1A7]">
                    No employees or registered users match the active filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Employee Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-between">
              <h3 className="font-display text-base font-bold">Create Employee Account</h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateSubmit} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
              {error && (
                <div className="p-3 rounded-lg bg-[#DC5555]/10 border border-[#DC5555]/40 text-xs text-[#9E3F33] dark:text-[#DC5555]">
                  {error}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                    Employee Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={createForm.fullName}
                    onChange={(e) => setCreateForm({ ...createForm, fullName: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                    Employee ID *
                  </label>
                  <input
                    type="text"
                    required
                    value={createForm.employeeId}
                    onChange={(e) => setCreateForm({ ...createForm, employeeId: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                    Username *
                  </label>
                  <input
                    type="text"
                    required
                    value={createForm.username}
                    onChange={(e) => setCreateForm({ ...createForm, username: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                    Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={createForm.email}
                    onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                    Phone
                  </label>
                  <input
                    type="tel"
                    value={createForm.phone}
                    onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7]">
                      Initial Password (min 6 chars) *
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setCreateForm({ ...createForm, password: generatePassword() });
                        setShowCreatePwd(true);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#062B23] dark:text-[#E8C58C] hover:underline cursor-pointer"
                    >
                      <Wand2 className="w-3 h-3" />
                      <span>Generate</span>
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showCreatePwd ? 'text' : 'password'}
                      required
                      value={createForm.password}
                      onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                      className="w-full h-10 pl-3 pr-9 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCreatePwd((v) => !v)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#718078] cursor-pointer"
                    >
                      {showCreatePwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                    Department
                  </label>
                  <select
                    value={createForm.department}
                    onChange={(e) => setCreateForm({ ...createForm, department: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                    Designation
                  </label>
                  <input
                    type="text"
                    value={createForm.designation}
                    onChange={(e) => setCreateForm({ ...createForm, designation: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                    Assigned Project
                  </label>
                  <select
                    value={createForm.assignedProjectId}
                    onChange={(e) => {
                      const prj = projects.find((p) => p.id === e.target.value);
                      setCreateForm({
                        ...createForm,
                        assignedProjectId: e.target.value,
                        assignedSite: prj?.site_name || createForm.assignedSite,
                      });
                    }}
                    className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                  >
                    <option value="">All Portfolio Sites</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                    Assigned Site
                  </label>
                  <input
                    type="text"
                    value={createForm.assignedSite}
                    onChange={(e) => setCreateForm({ ...createForm, assignedSite: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                    Role
                  </label>
                  <select
                    value={createForm.roleId}
                    onChange={(e) => setCreateForm({ ...createForm, roleId: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                  >
                    {assignableRoles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                      Account Status
                    </label>
                    <select
                      value={createForm.status}
                      onChange={(e) => setCreateForm({ ...createForm, status: e.target.value })}
                      className="w-full h-10 px-2.5 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                    >
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                      Joining Date
                    </label>
                    <input
                      type="date"
                      value={createForm.joiningDate}
                      onChange={(e) =>
                        setCreateForm({ ...createForm, joiningDate: e.target.value })
                      }
                      className="w-full h-10 px-2 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                    />
                  </div>
                </div>
              </div>
              <div className="pt-2 flex justify-end gap-2.5 border-t border-[#E8DFD2] dark:border-[#1C3D34]">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-lg bg-[#062B23] dark:bg-[#E8C58C] text-white dark:text-[#061814] text-xs font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Creating...' : 'Create Employee'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Employee Modal */}
      {editTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-between">
              <h3 className="font-display text-base font-bold">
                Edit Employee — {editTarget.fullName} ({editTarget.employeeId || editTarget.empCode})
              </h3>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="p-1.5 rounded-lg hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleEditSubmit} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
              {error && (
                <div className="p-3 rounded-lg bg-[#DC5555]/10 border border-[#DC5555]/40 text-xs text-[#9E3F33] dark:text-[#DC5555]">
                  {error}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.fullName}
                    onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    required
                    value={editForm.email}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                    Phone
                  </label>
                  <input
                    type="tel"
                    value={editForm.phone}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                    Department
                  </label>
                  <select
                    value={editForm.department}
                    onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                    Designation
                  </label>
                  <input
                    type="text"
                    value={editForm.designation}
                    onChange={(e) => setEditForm({ ...editForm, designation: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                    Assigned Role
                  </label>
                  <select
                    value={editForm.roleId}
                    onChange={(e) => setEditForm({ ...editForm, roleId: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                  >
                    {roles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                    Assigned Project
                  </label>
                  <select
                    value={editForm.assignedProjectId}
                    onChange={(e) => {
                      const prj = projects.find((p) => p.id === e.target.value);
                      setEditForm({
                        ...editForm,
                        assignedProjectId: e.target.value,
                        assignedSite: prj?.site_name || editForm.assignedSite,
                      });
                    }}
                    className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                  >
                    <option value="">All Portfolio Sites</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                    Assigned Site
                  </label>
                  <input
                    type="text"
                    value={editForm.assignedSite}
                    onChange={(e) => setEditForm({ ...editForm, assignedSite: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                    Account Status
                  </label>
                  <select
                    value={editForm.status}
                    onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                    <option value="Suspended">Suspended</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                    Joining Date
                  </label>
                  <input
                    type="date"
                    value={editForm.joiningDate}
                    onChange={(e) => setEditForm({ ...editForm, joiningDate: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm font-mono"
                  />
                </div>
              </div>
              <div className="pt-2 flex justify-end gap-2.5 border-t border-[#E8DFD2] dark:border-[#1C3D34]">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="px-4 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-lg bg-[#062B23] dark:bg-[#E8C58C] text-white dark:text-[#061814] text-xs font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detailed Employee Profile & Module Permissions Modal */}
      {(detailData || detailLoading) && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-5xl rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-5 py-4 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-bold">
                  {detailLoading
                    ? 'Loading Employee Profile...'
                    : `${detailData!.profile.fullName} · ${detailData!.profile.employeeId || detailData!.profile.empCode}`}
                </h3>
                {detailData && (
                  <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                    @{detailData.profile.username} · {detailData.profile.roleName} ·{' '}
                    {detailData.profile.status}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setDetailData(null);
                  setPermDraft(null);
                }}
                className="p-1.5 rounded-lg hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {detailData && (
              <div className="p-5 overflow-y-auto space-y-6">
                {/* All 12 Mandatory Employee Profile Fields */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 text-xs">
                  {[
                    { label: 'Employee ID', value: detailData.profile.employeeId || detailData.profile.empCode },
                    { label: 'Employee Name', value: detailData.profile.fullName },
                    { label: 'Email', value: detailData.profile.email },
                    { label: 'Phone', value: detailData.profile.phone || 'Not provided' },
                    { label: 'Department', value: detailData.profile.department || 'Unassigned' },
                    { label: 'Designation', value: detailData.profile.designation || detailData.profile.roleName },
                    { label: 'Assigned Project', value: detailData.profile.assignedProjectName || 'All Portfolio Sites' },
                    { label: 'Assigned Site', value: detailData.profile.assignedSite || 'Mumbai HQ' },
                    { label: 'Role', value: detailData.profile.roleName },
                    { label: 'Account Status', value: detailData.profile.status },
                    { label: 'Joining Date', value: detailData.profile.joiningDate || detailData.profile.createdAt.slice(0, 10) },
                    {
                      label: 'Last Login',
                      value: detailData.profile.lastLoginAt
                        ? new Date(detailData.profile.lastLoginAt).toLocaleString('en-IN', { hour12: false })
                        : 'Never',
                    },
                  ].map((field) => (
                    <div
                      key={field.label}
                      className="p-3 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]"
                    >
                      <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                        {field.label}
                      </div>
                      <div className="mt-1 font-semibold text-[#26352F] dark:text-[#F0ECE3] truncate">
                        {field.value}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Per-User Module Permission Overrides */}
                {permDraft && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="font-display text-sm font-bold flex items-center gap-1.5">
                          <Shield className="w-4 h-4 text-[#062B23] dark:text-[#E8C58C]" />
                          <span>Assigned Module Permissions</span>
                        </h4>
                        <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                          {detailData.profile.isSuperAdmin === 1
                            ? 'Super Admin automatically retains complete permissions across all modules.'
                            : 'Customize individual module permissions overriding the default role matrix.'}
                        </p>
                      </div>
                      {detailData.profile.isSuperAdmin !== 1 && (
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={handleSaveUserPerms}
                          className="px-4 py-1.5 rounded-lg bg-[#062B23] dark:bg-[#E8C58C] text-white dark:text-[#061814] text-xs font-semibold cursor-pointer"
                        >
                          {submitting ? 'Saving...' : 'Save User Permissions'}
                        </button>
                      )}
                    </div>

                    <div className="rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#F8F5EF] dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34]">
                          <tr>
                            <th className="px-3 py-2 font-semibold">Module</th>
                            <th className="px-3 py-2 font-semibold">Category</th>
                            {permissionActions.map((act) => (
                              <th key={act.actionKey} className="px-2 py-2 font-semibold text-center">
                                {act.label}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                          {modules.map((m) => (
                            <tr key={m.id}>
                              <td className="px-3 py-2 font-medium">{m.name}</td>
                              <td className="px-3 py-2 text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                                {m.category}
                              </td>
                              {permissionActions.map((act) => {
                                const checked = Boolean(permDraft[m.moduleKey]?.[act.actionKey]);
                                return (
                                  <td key={act.actionKey} className="px-2 py-2 text-center">
                                    <input
                                      type="checkbox"
                                      disabled={detailData.profile.isSuperAdmin === 1}
                                      checked={checked}
                                      onChange={() => toggleUserPerm(m.moduleKey, act.actionKey)}
                                      className="w-4 h-4 accent-[#062B23] dark:accent-[#E8C58C] cursor-pointer"
                                    />
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Recent Employee Activity */}
                <div className="space-y-2">
                  <h4 className="font-display text-sm font-bold">Recent Employee Activity</h4>
                  <div className="rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] divide-y divide-[#E8DFD2] dark:divide-[#1C3D34] max-h-48 overflow-y-auto">
                    {detailData.activities.length === 0 ? (
                      <div className="p-4 text-center text-xs text-[#718078] dark:text-[#9BB1A7]">
                        No activity recorded for this employee yet.
                      </div>
                    ) : (
                      detailData.activities.map((a) => (
                        <div key={a.id} className="px-3.5 py-2 text-xs flex items-center justify-between gap-2">
                          <div>
                            <span className="font-semibold">{a.moduleName}</span> · {a.actionType} —{' '}
                            <span className="text-[#718078] dark:text-[#9BB1A7]">{a.description}</span>
                          </div>
                          <span className="font-mono text-[11px] text-[#718078] dark:text-[#9BB1A7] shrink-0">
                            {new Date(a.createdAt).toLocaleString('en-IN', { hour12: false })}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">
                Reset Password — {resetTarget.fullName}
              </h3>
              <button type="button" onClick={() => setResetTarget(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
              Setting a new password immediately revokes all active login sessions for @{resetTarget.username}.
            </p>
            {error && (
              <div className="p-2.5 rounded bg-[#DC5555]/10 border border-[#DC5555]/40 text-xs text-[#DC5555]">
                {error}
              </div>
            )}
            <form onSubmit={handleResetSubmit} className="space-y-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium">
                    New Password (
                    {resetTarget.isSuperAdmin === 1 ||
                    resetTarget.roleId === 'ROLE-SUPER-ADMIN' ||
                    resetTarget.roleId === 'ROLE-ADMIN'
                      ? 'min 8 chars'
                      : 'min 6 chars'}
                    )
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      const pwd = generatePassword();
                      setNewPassword(pwd);
                      setConfirmNewPassword(pwd);
                      setShowResetPwd(true);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#062B23] dark:text-[#E8C58C] hover:underline cursor-pointer"
                  >
                    <Wand2 className="w-3 h-3" />
                    <span>Generate</span>
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showResetPwd ? 'text' : 'password'}
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full h-10 pl-3 pr-9 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPwd((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#718078] cursor-pointer"
                  >
                    {showResetPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Confirm New Password</label>
                <input
                  type={showResetPwd ? 'text' : 'password'}
                  required
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="px-3.5 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-[#062B23] dark:bg-[#E8C58C] text-white dark:text-[#061814] text-xs font-semibold cursor-pointer"
                >
                  {submitting ? 'Resetting...' : 'Reset Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Controlled Archive / Soft Delete Confirmation */}
      {archiveTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] p-5 space-y-4 shadow-xl">
            <h3 className="font-display text-base font-bold text-[#DC5555]">
              Confirm Controlled Account Archival
            </h3>
            <p className="text-xs text-[#718078] dark:text-[#9BB1A7] leading-relaxed">
              Archive <span className="font-semibold text-[#26352F] dark:text-[#F0ECE3]">{archiveTarget.fullName}</span> (@{archiveTarget.username})? Their sessions will be revoked immediately while historical audit and activity trails remain preserved for compliance.
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setArchiveTarget(null)}
                className="px-3.5 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleArchiveConfirm}
                className="px-4 py-2 rounded-lg bg-[#DC5555] text-white text-xs font-semibold cursor-pointer"
              >
                {submitting ? 'Archiving...' : 'Archive Account'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
