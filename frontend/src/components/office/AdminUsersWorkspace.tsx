import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  UserPlus,
  Search,
  Pencil,
  KeyRound,
  Power,
  X,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  RefreshCw,
  Copy,
  Check,
  ShieldAlert,
  Users,
  Wand2,
} from 'lucide-react';
import { apiFetch } from '../../services/api';
import { useERP } from '../../context/ERPContext';

interface AdminManagedEmployee {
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
  canManagePassword?: boolean;
}

interface AdminRoleOption {
  id: string;
  name: string;
  slug: string;
  description: string;
  isSuperAdmin: number;
}

interface AdminDepartmentOption {
  id: string;
  name: string;
  code: string;
}

interface AdminProjectOption {
  id: string;
  code: string;
  name: string;
  site_name: string;
}

function generateStrongPassword(length = 12): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '@#$%&*!';
  const all = upper + lower + digits + symbols;
  const pick = (pool: string) => pool[Math.floor(Math.random() * pool.length)];
  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  while (chars.length < length) {
    chars.push(pick(all));
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }
  return chars.join('');
}

export const AdminUsersWorkspace: React.FC = () => {
  const { authUser } = useERP();
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<AdminManagedEmployee[]>([]);
  const [roles, setRoles] = useState<AdminRoleOption[]>([]);
  const [departments, setDepartments] = useState<AdminDepartmentOption[]>([]);
  const [projects, setProjects] = useState<AdminProjectOption[]>([]);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [pendingResetOnly, setPendingResetOnly] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [showCreatePwd, setShowCreatePwd] = useState(false);
  const [copiedCreatePwd, setCopiedCreatePwd] = useState(false);
  const [createForm, setCreateForm] = useState({
    fullName: '',
    employeeId: `EMP-${Math.floor(100 + Math.random() * 899)}`,
    username: '',
    email: '',
    phone: '',
    password: '',
    department: 'Engineering & Technical',
    designation: 'Site Engineer',
    assignedProjectId: '',
    assignedSite: 'Mumbai HQ',
    roleId: 'ROLE-EMPLOYEE',
    status: 'Active',
    joiningDate: new Date().toISOString().slice(0, 10),
    city: 'Mumbai',
  });

  const [editTarget, setEditTarget] = useState<AdminManagedEmployee | null>(null);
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

  const [resetTarget, setResetTarget] = useState<AdminManagedEmployee | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showResetPwd, setShowResetPwd] = useState(false);
  const [copiedResetPwd, setCopiedResetPwd] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch('/api/admin/users');
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Failed to load ERP employee accounts.');
        return;
      }
      const nextUsers = (data.users || []) as AdminManagedEmployee[];
      const nextRoles = (data.roles || []) as AdminRoleOption[];
      const nextDepts = (data.departments || []) as AdminDepartmentOption[];
      const nextProjects = (data.projects || []) as AdminProjectOption[];

      setUsers(nextUsers);
      setRoles(nextRoles);
      setDepartments(nextDepts);
      setProjects(nextProjects);

      setCreateForm((prev) => ({
        ...prev,
        department: nextDepts[0]?.name || prev.department,
        assignedProjectId: prev.assignedProjectId || nextProjects[0]?.id || '',
        assignedSite: nextProjects[0]?.site_name || prev.assignedSite,
        roleId:
          nextRoles.find((r) => r.id === prev.roleId)?.id ||
          nextRoles.find((r) => r.id === 'ROLE-ENGINEER')?.id ||
          nextRoles[0]?.id ||
          'ROLE-EMPLOYEE',
      }));
    } catch {
      setError('Unable to reach server while loading employee accounts.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const pendingResetCount = useMemo(
    () => users.filter((u) => u.pendingPasswordReset).length,
    [users]
  );

  const activeCount = useMemo(
    () => users.filter((u) => u.status === 'Active').length,
    [users]
  );

  const activeSessionsTotal = useMemo(
    () => users.reduce((sum, u) => sum + Number(u.activeSessions || 0), 0),
    [users]
  );

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'All' && u.roleId !== roleFilter) return false;
      if (statusFilter !== 'All' && u.status !== statusFilter) return false;
      if (pendingResetOnly && !u.pendingPasswordReset) return false;
      if (q) {
        const hay = `${u.fullName} ${u.username} ${u.email} ${u.employeeId || u.empCode} ${u.department || ''} ${u.designation || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [users, search, roleFilter, statusFilter, pendingResetOnly]);

  const handleCopyText = async (value: string, target: 'create' | 'reset') => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      if (target === 'create') {
        setCopiedCreatePwd(true);
        window.setTimeout(() => setCopiedCreatePwd(false), 2000);
      } else {
        setCopiedResetPwd(true);
        window.setTimeout(() => setCopiedResetPwd(false), 2000);
      }
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (createForm.password.length < 6) {
      setError('Initial password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(createForm),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Failed creating employee ID.');
        return;
      }

      setSuccessMsg(
        `Created ERP Employee ID ${data.employeeId || createForm.employeeId} for ${createForm.fullName}.`
      );
      setCreateOpen(false);
      setCreateForm((prev) => ({
        ...prev,
        fullName: '',
        employeeId: `EMP-${Math.floor(100 + Math.random() * 899)}`,
        username: '',
        email: '',
        phone: '',
        password: '',
      }));
      await loadData();
    } catch {
      setError('Network error while creating employee ID.');
    } finally {
      setSubmitting(false);
    }
  };

  const openEdit = (u: AdminManagedEmployee) => {
    setError(null);
    setEditTarget(u);
    setEditForm({
      fullName: u.fullName,
      email: u.email,
      phone: u.phone || '',
      department: u.department || departments[0]?.name || 'Engineering & Technical',
      designation: u.designation || u.roleName,
      assignedProjectId: u.assignedProjectId || '',
      assignedSite: u.assignedSite || 'Mumbai HQ',
      roleId: u.roleId,
      status: u.status,
      joiningDate: u.joiningDate || u.createdAt.slice(0, 10),
      city: u.city || 'Mumbai',
    });
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      const res = await apiFetch(`/api/admin/users/${encodeURIComponent(editTarget.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Failed updating employee account.');
        return;
      }
      setSuccessMsg(`Updated employee details for ${editForm.fullName}.`);
      setEditTarget(null);
      await loadData();
    } catch {
      setError('Network error while updating employee details.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (u: AdminManagedEmployee) => {
    setError(null);
    setSuccessMsg(null);
    const nextStatus = u.status === 'Active' ? 'Inactive' : 'Active';
    try {
      const res = await apiFetch(`/api/admin/users/${encodeURIComponent(u.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Failed updating employee status.');
        return;
      }
      setSuccessMsg(`${u.fullName} account set to ${nextStatus}.`);
      await loadData();
    } catch {
      setError('Network error while toggling status.');
    }
  };

  const openResetModal = (u: AdminManagedEmployee) => {
    setError(null);
    setResetTarget(u);
    setNewPassword('');
    setConfirmNewPassword('');
    setShowResetPwd(false);
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setError(null);
    setSuccessMsg(null);

    const isPrivileged =
      resetTarget.isSuperAdmin === 1 ||
      resetTarget.roleId === 'ROLE-SUPER-ADMIN' ||
      resetTarget.roleId === 'ROLE-ADMIN';
    const minLen = isPrivileged ? 8 : 6;

    if (newPassword.length < minLen) {
      setError(`New password must be at least ${minLen} characters.`);
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('New Password and Confirm Password do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch(
        `/api/admin/users/${encodeURIComponent(resetTarget.id)}/reset-password`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ newPassword }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Failed changing employee password.');
        return;
      }

      setSuccessMsg(
        `Password updated for ${resetTarget.fullName} (${resetTarget.employeeId || resetTarget.empCode}). Active sessions revoked.`
      );
      setResetTarget(null);
      setNewPassword('');
      setConfirmNewPassword('');
      await loadData();
    } catch {
      setError('Network error while changing employee password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Primary Action */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[#062B23] dark:text-[#F0ECE3]">
            Employee IDs &amp; Password Control
          </h1>
          <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-0.5">
            Create ERP employee IDs, manage role assignments, and change or reset employee passwords directly.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-white dark:bg-[#0D2620] text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3] hover:border-[#B99A65] cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setError(null);
              setCreateOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#062B23] hover:bg-[#0B382D] dark:bg-[#E8C58C] dark:hover:bg-[#B99A65] text-white dark:text-[#061814] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Create Employee ID</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34]">
          <div className="flex items-center justify-between text-xs text-[#718078] dark:text-[#9BB1A7]">
            <span>Managed Employees</span>
            <Users className="w-4 h-4 text-[#B99A65]" />
          </div>
          <div className="font-mono text-2xl font-bold text-[#062B23] dark:text-[#F0ECE3] mt-1.5 tabular-nums">
            {users.length}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34]">
          <div className="flex items-center justify-between text-xs text-[#718078] dark:text-[#9BB1A7]">
            <span>Active ERP Accounts</span>
            <CheckCircle2 className="w-4 h-4 text-[#27865A]" />
          </div>
          <div className="font-mono text-2xl font-bold text-[#27865A] mt-1.5 tabular-nums">
            {activeCount}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setPendingResetOnly((v) => !v)}
          className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
            pendingResetOnly
              ? 'bg-[#D69A28]/15 border-[#D69A28]'
              : 'bg-white dark:bg-[#0D2620] border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#D69A28]/60'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-[#718078] dark:text-[#9BB1A7]">
            <span>Pending Reset Requests</span>
            <ShieldAlert
              className={`w-4 h-4 ${pendingResetCount > 0 ? 'text-[#D69A28]' : 'text-[#718078]'}`}
            />
          </div>
          <div
            className={`font-mono text-2xl font-bold mt-1.5 tabular-nums ${
              pendingResetCount > 0 ? 'text-[#D69A28]' : 'text-[#26352F] dark:text-[#F0ECE3]'
            }`}
          >
            {pendingResetCount}
          </div>
        </button>

        <div className="p-4 rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34]">
          <div className="flex items-center justify-between text-xs text-[#718078] dark:text-[#9BB1A7]">
            <span>Active Login Sessions</span>
            <KeyRound className="w-4 h-4 text-[#062B23] dark:text-[#E8C58C]" />
          </div>
          <div className="font-mono text-2xl font-bold text-[#062B23] dark:text-[#F0ECE3] mt-1.5 tabular-nums">
            {activeSessionsTotal}
          </div>
        </div>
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

      {error && !createOpen && !editTarget && !resetTarget && (
        <div className="p-3 rounded-lg bg-[#DC5555]/10 border border-[#DC5555]/40 text-xs text-[#9E3F33] dark:text-[#DC5555] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Search & Filters */}
      <div className="p-3.5 rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-center">
        <div className="relative lg:col-span-2">
          <Search className="w-3.5 h-3.5 text-[#B99A65] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Employee ID, name, email, username..."
            className="w-full h-9 pl-8 pr-3 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
          />
        </div>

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
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 px-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
        >
          <option value="All">All Status</option>
          <option value="Active">Active</option>
          <option value="Inactive">Inactive</option>
          <option value="Suspended">Suspended</option>
        </select>

        <label className="inline-flex items-center justify-end gap-2 text-xs text-[#718078] dark:text-[#9BB1A7] cursor-pointer select-none px-1">
          <input
            type="checkbox"
            checked={pendingResetOnly}
            onChange={(e) => setPendingResetOnly(e.target.checked)}
            className="accent-[#D69A28]"
          />
          <span>Reset Requested ({pendingResetCount})</span>
        </label>
      </div>

      {/* Employee Directory Table */}
      <div className="rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8F5EF] dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[#718078] dark:text-[#9BB1A7]">
              <tr>
                <th className="px-4 py-3 font-semibold">Employee</th>
                <th className="px-4 py-3 font-semibold">Employee ID</th>
                <th className="px-4 py-3 font-semibold">Department &amp; Designation</th>
                <th className="px-4 py-3 font-semibold">Project &amp; Site</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Status &amp; Reset Flag</th>
                <th className="px-4 py-3 font-semibold">Last Login</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
              {loading && users.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-[#718078] dark:text-[#9BB1A7]">
                    Loading ERP employee directory...
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const isSelf = u.id === authUser?.id;
                  const canManage = u.canManagePassword !== false;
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
                      <td className="px-4 py-3 font-mono tabular-nums font-medium text-[#062B23] dark:text-[#E8C58C]">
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
                        <div className="text-[#26352F] dark:text-[#F0ECE3] truncate max-w-[175px]">
                          {u.assignedProjectName || 'All Portfolio Sites'}
                        </div>
                        <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] truncate max-w-[175px]">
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
                                  ? 'text-[#D69A28]'
                                  : 'text-[#DC5555]'
                            }`}
                          >
                            {u.status}
                          </span>
                          {u.pendingPasswordReset && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#D69A28]/15 border border-[#D69A28]/40 text-[10px] font-semibold text-[#9A6B11] dark:text-[#FBBF24]">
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
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={!canManage}
                            onClick={() => openResetModal(u)}
                            title={
                              canManage
                                ? 'Change or Reset Employee Password'
                                : 'Managed by Super Admin'
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#F8F5EF] dark:bg-[#133A2F] hover:border-[#D69A28] text-[11px] font-semibold text-[#062B23] dark:text-[#E8C58C] disabled:opacity-40 cursor-pointer"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>Change Password</span>
                          </button>
                          <button
                            type="button"
                            disabled={!canManage}
                            onClick={() => openEdit(u)}
                            title={canManage ? 'Edit Employee Details' : 'Managed by Super Admin'}
                            className="p-1.5 rounded-md border border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65] disabled:opacity-40 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isSelf || !canManage}
                            onClick={() => handleToggleStatus(u)}
                            title={
                              isSelf
                                ? 'Cannot deactivate your own account'
                                : u.status === 'Active'
                                  ? 'Deactivate Account'
                                  : 'Activate Account'
                            }
                            className="p-1.5 rounded-md border border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#27865A] disabled:opacity-40 cursor-pointer"
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
              {!loading && filteredUsers.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-[#718078] dark:text-[#9BB1A7]">
                    No employee accounts match the current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Employee ID Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
                  Create ERP Employee ID &amp; Credentials
                </h3>
                <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                  Provision a new employee ID with email login and initial password.
                </p>
              </div>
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
                    placeholder="e.g. Rohan Deshmukh"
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
                    placeholder="rohan.deshmukh"
                    className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                    Email ID *
                  </label>
                  <input
                    type="email"
                    required
                    value={createForm.email}
                    onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                    placeholder="rohan@company.in"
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
                    placeholder="+91 98200 12345"
                    className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7]">
                      Initial Password (min 6 chars) *
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCreateForm({ ...createForm, password: generateStrongPassword() });
                          setShowCreatePwd(true);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#062B23] dark:text-[#E8C58C] hover:underline cursor-pointer"
                      >
                        <Wand2 className="w-3 h-3" />
                        <span>Generate</span>
                      </button>
                      {createForm.password && (
                        <button
                          type="button"
                          onClick={() => handleCopyText(createForm.password, 'create')}
                          className="inline-flex items-center gap-1 text-[11px] text-[#718078] dark:text-[#9BB1A7] hover:text-[#062B23] dark:hover:text-white cursor-pointer"
                        >
                          {copiedCreatePwd ? (
                            <Check className="w-3 h-3 text-[#27865A]" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>{copiedCreatePwd ? 'Copied' : 'Copy'}</span>
                        </button>
                      )}
                    </div>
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
                    ERP Role
                  </label>
                  <select
                    value={createForm.roleId}
                    onChange={(e) => setCreateForm({ ...createForm, roleId: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                  >
                    {roles.map((r) => (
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
                      onChange={(e) => setCreateForm({ ...createForm, joiningDate: e.target.value })}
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
                  {submitting ? 'Creating Employee...' : 'Create Employee ID'}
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
                    Email ID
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
                    disabled={editTarget.id === authUser?.id}
                    onChange={(e) => setEditForm({ ...editForm, roleId: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm disabled:opacity-60"
                  >
                    {roles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                    {!roles.some((r) => r.id === editForm.roleId) && (
                      <option value={editForm.roleId}>{editTarget.roleName}</option>
                    )}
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
                    disabled={editTarget.id === authUser?.id}
                    onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm disabled:opacity-60"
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

      {/* Change / Reset Employee Password Modal */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] p-5 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
                  Change Employee Password
                </h3>
                <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-0.5">
                  {resetTarget.fullName} ·{' '}
                  <span className="font-mono text-[#062B23] dark:text-[#E8C58C]">
                    {resetTarget.employeeId || resetTarget.empCode}
                  </span>{' '}
                  · {resetTarget.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="p-1 rounded-lg hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {resetTarget.pendingPasswordReset && (
              <div className="p-2.5 rounded-lg bg-[#D69A28]/15 border border-[#D69A28]/40 text-[11px] text-[#8F600D] dark:text-[#FBBF24]">
                This employee submitted a password reset request from the login page.
              </div>
            )}

            <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
              Updating the password clears pending reset flags and immediately revokes all active login sessions for @{resetTarget.username}.
            </p>

            {error && (
              <div className="p-2.5 rounded-lg bg-[#DC5555]/10 border border-[#DC5555]/40 text-xs text-[#DC5555]">
                {error}
              </div>
            )}

            <form onSubmit={handleResetPasswordSubmit} className="space-y-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7]">
                    New Password (
                    {resetTarget.isSuperAdmin === 1 ||
                    resetTarget.roleId === 'ROLE-SUPER-ADMIN' ||
                    resetTarget.roleId === 'ROLE-ADMIN'
                      ? 'min 8 chars'
                      : 'min 6 chars'}
                    )
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const pwd = generateStrongPassword();
                        setNewPassword(pwd);
                        setConfirmNewPassword(pwd);
                        setShowResetPwd(true);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#062B23] dark:text-[#E8C58C] hover:underline cursor-pointer"
                    >
                      <Wand2 className="w-3 h-3" />
                      <span>Generate</span>
                    </button>
                    {newPassword && (
                      <button
                        type="button"
                        onClick={() => handleCopyText(newPassword, 'reset')}
                        className="inline-flex items-center gap-1 text-[11px] text-[#718078] dark:text-[#9BB1A7] hover:text-[#062B23] dark:hover:text-white cursor-pointer"
                      >
                        {copiedResetPwd ? (
                          <Check className="w-3 h-3 text-[#27865A]" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{copiedResetPwd ? 'Copied' : 'Copy'}</span>
                      </button>
                    )}
                  </div>
                </div>
                <div className="relative">
                  <input
                    type={showResetPwd ? 'text' : 'password'}
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password"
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
                <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                  Confirm New Password
                </label>
                <input
                  type={showResetPwd ? 'text' : 'password'}
                  required
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Re-enter new password"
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
                  className="px-4 py-2 rounded-lg bg-[#062B23] hover:bg-[#0B382D] dark:bg-[#E8C58C] dark:text-[#061814] text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Updating...' : 'Update Employee Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
