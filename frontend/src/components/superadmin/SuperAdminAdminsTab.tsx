import React, { useState } from 'react';
import {
  ShieldPlus,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  X,
  Power,
  KeyRound,
  Eye,
  EyeOff,
  Wand2,
} from 'lucide-react';
import { AdminAccountItem, DepartmentItem } from '../../types/superAdmin';

interface SuperAdminAdminsTabProps {
  admins: AdminAccountItem[];
  departments: DepartmentItem[];
  currentUserId: string;
  onCreateAdmin: (payload: {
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
  }) => Promise<void>;
  onUpdateAdmin: (
    adminId: string,
    updates: {
      status?: 'Active' | 'Inactive';
      department?: string;
      designation?: string;
      adminLevel?: 'Super Admin' | 'Admin';
    }
  ) => Promise<void>;
  onResetPassword: (userId: string, newPassword: string) => Promise<void>;
}

export const SuperAdminAdminsTab: React.FC<SuperAdminAdminsTabProps> = ({
  admins,
  departments,
  currentUserId,
  onCreateAdmin,
  onUpdateAdmin,
  onResetPassword,
}) => {
  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<AdminAccountItem | null>(null);
  const [resetTarget, setResetTarget] = useState<AdminAccountItem | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showResetPwd, setShowResetPwd] = useState(false);

  const generateStrongPwd = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789@#$%&*!';
    let out = '';
    for (let i = 0; i < 12; i++) {
      out += chars[Math.floor(Math.random() * chars.length)];
    }
    return out;
  };

  const [form, setForm] = useState({
    fullName: '',
    employeeId: `ADM-${Math.floor(100 + Math.random() * 899)}`,
    username: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    department: departments[0]?.name || 'IT & Administration',
    designation: 'ERP Administrator',
    status: 'Active' as 'Active' | 'Inactive',
    adminLevel: 'Admin' as 'Super Admin' | 'Admin',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (form.fullName.trim().length < 2) {
      setError('Full Name is required.');
      return;
    }
    if (!form.employeeId.trim()) {
      setError('Employee ID is required.');
      return;
    }
    if (!form.username.trim() || /\s/.test(form.username.trim())) {
      setError('Username must be at least 3 characters without spaces.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setError('Valid Official Email is required.');
      return;
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError('Password and Confirm Password do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await onCreateAdmin(form);
      setSuccessMsg(`${form.adminLevel} account created for ${form.fullName}.`);
      setCreateOpen(false);
      setForm({
        fullName: '',
        employeeId: `ADM-${Math.floor(100 + Math.random() * 899)}`,
        username: '',
        email: '',
        phone: '',
        password: '',
        confirmPassword: '',
        department: departments[0]?.name || 'IT & Administration',
        designation: 'ERP Administrator',
        status: 'Active',
        adminLevel: 'Admin',
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed creating admin account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (admin: AdminAccountItem) => {
    setError(null);
    setSuccessMsg(null);
    const nextStatus = admin.status === 'Active' ? 'Inactive' : 'Active';
    try {
      await onUpdateAdmin(admin.adminId, { status: nextStatus });
      setSuccessMsg(`${admin.fullName} set to ${nextStatus}.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed updating admin account.');
    } finally {
      setConfirmTarget(null);
    }
  };

  const handleResetAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setError(null);
    setSuccessMsg(null);
    if (newPassword.length < 8) {
      setError('Admin & Super Admin passwords must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('New Password and Confirm Password do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await onResetPassword(resetTarget.userId, newPassword);
      setSuccessMsg(
        `Password updated for ${resetTarget.fullName}; active login sessions revoked.`
      );
      setResetTarget(null);
      setNewPassword('');
      setConfirmNewPassword('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed updating admin password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-[#26352F] dark:text-[#F0ECE3]">
            Admin Account Management
          </h2>
          <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
            Only authorized Super Admins may provision or modify Admin and Super Admin accounts.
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
          <ShieldPlus className="w-4 h-4" />
          <span>Create Admin Account</span>
        </button>
      </div>

      {successMsg && (
        <div className="p-3 rounded-lg bg-[#27865A]/10 border border-[#27865A]/35 text-xs text-[#15803D] dark:text-[#4ADE80] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {error && !createOpen && !resetTarget && (
        <div className="p-3 rounded-lg bg-[#DC5555]/10 border border-[#DC5555]/40 text-xs text-[#9E3F33] dark:text-[#DC5555] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Admin Directory Table */}
      <div className="rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8F5EF] dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[#718078] dark:text-[#9BB1A7]">
              <tr>
                <th className="px-4 py-3 font-semibold">Administrator</th>
                <th className="px-4 py-3 font-semibold">Employee ID</th>
                <th className="px-4 py-3 font-semibold">Authority Level</th>
                <th className="px-4 py-3 font-semibold">Department &amp; Designation</th>
                <th className="px-4 py-3 font-semibold">Account Status</th>
                <th className="px-4 py-3 font-semibold">Last Login</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
              {admins.map((adm) => {
                const isSelf = adm.userId === currentUserId;
                return (
                  <tr
                    key={adm.adminId}
                    className="hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]/60 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                        {adm.fullName} {isSelf ? '(You)' : ''}
                      </div>
                      <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                        @{adm.username} · {adm.email}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums">{adm.employeeId}</td>
                    <td className="px-4 py-3 font-semibold">
                      <span className="inline-flex items-center gap-1.5 text-[#062B23] dark:text-[#E8C58C]">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>{adm.adminLevel}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-[#26352F] dark:text-[#F0ECE3]">{adm.department}</div>
                      <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                        {adm.designation}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`font-semibold ${
                            adm.status === 'Active'
                              ? 'text-[#16A34A] dark:text-[#4ADE80]'
                              : 'text-[#DC5555] dark:text-[#DC5555]'
                          }`}
                        >
                          {adm.status}
                        </span>
                        {adm.pendingPasswordReset && (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#D69A28]/15 border border-[#D69A28]/40 text-[10px] font-semibold text-[#9A6B11] dark:text-[#FBBF24]">
                            Reset Requested
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                      {adm.lastLoginAt
                        ? new Date(adm.lastLoginAt).toLocaleString('en-IN', { hour12: false })
                        : 'Never'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setError(null);
                            setNewPassword('');
                            setConfirmNewPassword('');
                            setShowResetPwd(false);
                            setResetTarget(adm);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#D69A28] text-[11px] font-semibold text-[#062B23] dark:text-[#E8C58C] cursor-pointer"
                        >
                          <KeyRound className="w-3 h-3" />
                          <span>Change Password</span>
                        </button>
                        {adm.adminLevel === 'Admin' && (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateAdmin(adm.adminId, { adminLevel: 'Super Admin' })
                            }
                            className="px-2.5 py-1 rounded border border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65] text-[11px] font-medium cursor-pointer"
                          >
                            Promote to Super Admin
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() => setConfirmTarget(adm)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#DC5555] text-[11px] font-medium disabled:opacity-40 cursor-pointer"
                        >
                          <Power className="w-3 h-3" />
                          <span>{adm.status === 'Active' ? 'Deactivate' : 'Activate'}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {admins.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#718078] dark:text-[#9BB1A7]">
                    No administrator accounts found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Admin Account Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
                  Create Admin Account
                </h3>
                <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                  Authorized Super Admin provisioning with secure scrypt credential hashing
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

            <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
              {error && (
                <div className="p-3 rounded-lg bg-[#DC5555]/10 border border-[#DC5555]/40 text-xs text-[#9E3F33] dark:text-[#DC5555] flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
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
                    value={form.employeeId}
                    onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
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
                    value={form.username}
                    onChange={(e) => setForm({ ...form, username: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                    Official Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+91 98200 12345"
                    className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                    Department *
                  </label>
                  <select
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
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
                    Designation *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.designation}
                    onChange={(e) => setForm({ ...form, designation: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                      Account Status
                    </label>
                    <select
                      value={form.status}
                      onChange={(e) =>
                        setForm({ ...form, status: e.target.value as 'Active' | 'Inactive' })
                      }
                      className="w-full h-10 px-2.5 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                    >
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                      Admin Level
                    </label>
                    <select
                      value={form.adminLevel}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          adminLevel: e.target.value as 'Super Admin' | 'Admin',
                        })
                      }
                      className="w-full h-10 px-2.5 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                    >
                      <option value="Admin">Admin</option>
                      <option value="Super Admin">Super Admin</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                    Password (min 8 chars) *
                  </label>
                  <input
                    type="password"
                    required
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#718078] dark:text-[#9BB1A7] mb-1">
                    Confirm Password *
                  </label>
                  <input
                    type="password"
                    required
                    value={form.confirmPassword}
                    onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                    className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-[#E8DFD2] dark:border-[#1C3D34]">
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
                  className="px-5 py-2 rounded-lg bg-[#062B23] hover:bg-[#0B382D] dark:bg-[#E8C58C] dark:text-[#061814] text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Creating Admin...' : 'Create Admin Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Dialog */}
      {confirmTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] p-5 space-y-4 shadow-xl">
            <h3 className="font-display text-base font-bold">
              Confirm Account {confirmTarget.status === 'Active' ? 'Deactivation' : 'Activation'}
            </h3>
            <p className="text-xs text-[#718078] dark:text-[#9BB1A7] leading-relaxed">
              {confirmTarget.status === 'Active'
                ? `Deactivating ${confirmTarget.fullName} (@${confirmTarget.username}) will immediately revoke their active sessions and block administrative login.`
                : `Activate ${confirmTarget.fullName} (@${confirmTarget.username}) to restore administrative access.`}
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmTarget(null)}
                className="px-3.5 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleToggleStatus(confirmTarget)}
                className="px-4 py-2 rounded-lg bg-[#DC5555] text-white text-xs font-semibold cursor-pointer"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Change Admin Password Modal */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] p-5 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
                  Change Admin Password
                </h3>
                <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-0.5">
                  {resetTarget.fullName} · {resetTarget.employeeId} · @{resetTarget.username}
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

            <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
              Setting a new password clears pending reset flags and immediately revokes active sessions for @{resetTarget.username}.
            </p>

            {error && (
              <div className="p-2.5 rounded bg-[#DC5555]/10 border border-[#DC5555]/40 text-xs text-[#DC5555]">
                {error}
              </div>
            )}

            <form onSubmit={handleResetAdminPassword} className="space-y-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium">New Password (min 8 chars)</label>
                  <button
                    type="button"
                    onClick={() => {
                      const pwd = generateStrongPwd();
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
                    placeholder="At least 8 characters"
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
                  placeholder="Re-enter password"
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
                  {submitting ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
