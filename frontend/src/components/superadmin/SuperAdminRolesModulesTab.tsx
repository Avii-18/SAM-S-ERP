import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldCheck,
  Plus,
  Trash2,
  Save,
  CheckCircle2,
  AlertCircle,
  Lock,
  X,
} from 'lucide-react';
import {
  EffectivePermissionsMap,
  ModuleItem,
  PermissionActionItem,
  PermissionActionKey,
  RoleItem,
} from '../../types/superAdmin';

interface SuperAdminRolesModulesTabProps {
  roles: RoleItem[];
  modules: ModuleItem[];
  permissionActions: PermissionActionItem[];
  onToggleModuleActive: (moduleId: string, isActive: boolean) => Promise<void>;
  onSaveRolePermissions: (
    roleId: string,
    permissions: EffectivePermissionsMap
  ) => Promise<void>;
  onCreateRole: (payload: {
    name: string;
    description: string;
    permissions: EffectivePermissionsMap;
  }) => Promise<void>;
  onDeleteRole: (roleId: string) => Promise<void>;
}

const MODULE_CATEGORIES: ModuleItem['category'][] = [
  'OFFICE MANAGEMENT',
  'SITE MANAGEMENT',
  'CRM',
  'AI TOOLS',
];

export const SuperAdminRolesModulesTab: React.FC<SuperAdminRolesModulesTabProps> = ({
  roles,
  modules,
  permissionActions,
  onToggleModuleActive,
  onSaveRolePermissions,
  onCreateRole,
  onDeleteRole,
}) => {
  const [selectedRoleId, setSelectedRoleId] = useState<string>(
    () => roles.find((r) => r.id === 'ROLE-PROJECT-MGR')?.id || roles[0]?.id || ''
  );
  const [matrixDraft, setMatrixDraft] = useState<EffectivePermissionsMap>({});
  const [createRoleOpen, setCreateRoleOpen] = useState(false);
  const [deleteConfirmRole, setDeleteConfirmRole] = useState<RoleItem | null>(null);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleDesc, setNewRoleDesc] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const activeRole = useMemo(
    () => roles.find((r) => r.id === selectedRoleId) || roles[0],
    [roles, selectedRoleId]
  );

  useEffect(() => {
    if (activeRole) {
      setSelectedRoleId(activeRole.id);
      setMatrixDraft(JSON.parse(JSON.stringify(activeRole.permissions || {})));
    }
  }, [activeRole?.id, roles]);

  const toggleCell = (moduleKey: string, actionKey: PermissionActionKey) => {
    if (!activeRole || activeRole.isSuperAdmin) return;
    setMatrixDraft((prev) => {
      const mod = prev[moduleKey] || {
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
          ...mod,
          [actionKey]: !mod[actionKey],
        },
      };
    });
  };

  const toggleWholeModuleRow = (moduleKey: string) => {
    if (!activeRole || activeRole.isSuperAdmin) return;
    setMatrixDraft((prev) => {
      const mod = prev[moduleKey] || {};
      const allChecked = permissionActions.every((a) => Boolean(mod[a.actionKey]));
      const nextVal = !allChecked;
      const nextRow: Record<string, boolean> = {};
      for (const a of permissionActions) {
        nextRow[a.actionKey] = nextVal;
      }
      return {
        ...prev,
        [moduleKey]: nextRow as Record<PermissionActionKey, boolean>,
      };
    });
  };

  const handleSaveMatrix = async () => {
    if (!activeRole || activeRole.isSuperAdmin) return;
    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await onSaveRolePermissions(activeRole.id, matrixDraft);
      setSuccessMsg(`Saved RBAC permission matrix for role "${activeRole.name}".`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed saving role permissions.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateCustomRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (newRoleName.trim().length < 2) {
      setError('Role name must be at least 2 characters.');
      return;
    }
    setSaving(true);
    try {
      // Seed custom role starting with view permissions on basic modules or current draft
      const seedPerms: EffectivePermissionsMap = {};
      for (const m of modules) {
        seedPerms[m.moduleKey] = {
          view: m.moduleKey === 'pmo' || m.moduleKey === 'site_operations',
          create: false,
          edit: false,
          delete: false,
          approve: false,
          export: false,
          manage: false,
        };
      }
      await onCreateRole({
        name: newRoleName.trim(),
        description: newRoleDesc.trim() || 'Custom SAMS ERP role',
        permissions: seedPerms,
      });
      setSuccessMsg(`Created custom role "${newRoleName.trim()}".`);
      setCreateRoleOpen(false);
      setNewRoleName('');
      setNewRoleDesc('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed creating custom role.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteConfirmRole) return;
    setSaving(true);
    setError(null);
    try {
      await onDeleteRole(deleteConfirmRole.id);
      setSuccessMsg(`Deleted custom role "${deleteConfirmRole.name}".`);
      setDeleteConfirmRole(null);
      setSelectedRoleId(roles[0]?.id || '');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed deleting role.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-[#26352F] dark:text-[#F0ECE3]">
            Module Access &amp; RBAC Role Management
          </h2>
          <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
            Configure global ERP module availability and 7-action permissions across all default and custom roles. Backend APIs enforce every check.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setError(null);
            setCreateRoleOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#062B23] hover:bg-[#0B382D] dark:bg-[#E8C58C] dark:hover:bg-[#B99A65] text-white dark:text-[#061814] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Create Custom Role</span>
        </button>
      </div>

      {successMsg && (
        <div className="p-3 rounded-lg bg-[#27865A]/10 border border-[#27865A]/35 text-xs text-[#15803D] dark:text-[#4ADE80] flex items-center justify-between">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </span>
          <button type="button" onClick={() => setSuccessMsg(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-lg bg-[#DC5555]/10 border border-[#DC5555]/40 text-xs text-[#9E3F33] dark:text-[#DC5555] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Role Selector Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <aside className="lg:col-span-3 rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] p-3 space-y-1.5 h-fit">
          <div className="px-2 py-1 text-[11px] font-semibold text-[#718078] dark:text-[#9BB1A7]">
            Configured Roles ({roles.length})
          </div>
          {roles.map((r) => {
            const isSelected = activeRole?.id === r.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setSelectedRoleId(r.id);
                  setSuccessMsg(null);
                  setError(null);
                }}
                className={`w-full text-left px-3 py-2.5 rounded-lg border text-xs transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                  isSelected
                    ? 'bg-[#062B23] text-white border-[#062B23] dark:bg-[#0B382D] dark:border-[#E8C58C]/60'
                    : 'bg-transparent border-transparent hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F] text-[#26352F] dark:text-[#F0ECE3]'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-semibold truncate flex items-center gap-1.5">
                    {r.isSuperAdmin && <ShieldCheck className="w-3.5 h-3.5 text-[#E8C58C] shrink-0" />}
                    <span className="truncate">{r.name}</span>
                  </div>
                  <div
                    className={`text-[11px] mt-0.5 ${
                      isSelected ? 'text-[#C4D2CB]' : 'text-[#718078] dark:text-[#9BB1A7]'
                    }`}
                  >
                    {r.isSystem ? 'Default Role' : 'Custom Role'} · {r.userCount} users
                  </div>
                </div>
              </button>
            );
          })}
        </aside>

        {/* Permission Matrix Table */}
        <section className="lg:col-span-9 rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] overflow-hidden">
          {activeRole && (
            <>
              <div className="px-5 py-4 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
                      {activeRole.name}
                    </h3>
                    {activeRole.isSuperAdmin && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#16A34A] dark:text-[#4ADE80]">
                        <Lock className="w-3 h-3" />
                        <span>Full Authority Locked</span>
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-0.5">
                    {activeRole.description}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {!activeRole.isSystem && (
                    <button
                      type="button"
                      onClick={() => setDeleteConfirmRole(activeRole)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#DC5555]/40 text-[#DC5555] text-xs font-semibold hover:bg-[#DC5555]/10 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Role</span>
                    </button>
                  )}

                  {!activeRole.isSuperAdmin && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleSaveMatrix}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#062B23] hover:bg-[#0B382D] dark:bg-[#E8C58C] dark:text-[#061814] text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{saving ? 'Saving...' : 'Save Role Permissions'}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8F5EF] dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[#718078] dark:text-[#9BB1A7]">
                    <tr>
                      <th className="px-4 py-3 font-semibold">ERP Module</th>
                      <th className="px-3 py-3 font-semibold text-center">Module Active</th>
                      {permissionActions.map((act) => (
                        <th key={act.actionKey} className="px-2.5 py-3 font-semibold text-center">
                          {act.label}
                        </th>
                      ))}
                      <th className="px-3 py-3 font-semibold text-right">Row</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                    {MODULE_CATEGORIES.map((category) => {
                      const catModules = modules.filter((m) => m.category === category);
                      return (
                        <React.Fragment key={category}>
                          <tr className="bg-[#F8F5EF] dark:bg-[#101816]">
                            <td
                              colSpan={permissionActions.length + 3}
                              className="px-4 py-2 text-[11px] font-bold tracking-wider text-[#B99A65] dark:text-[#E8C58C]"
                            >
                              {category}
                            </td>
                          </tr>
                          {catModules.map((mod) => {
                            const rowPerms = matrixDraft[mod.moduleKey] || {};
                            return (
                              <tr
                                key={mod.id}
                                className="hover:bg-[#F8F5EF]/70 dark:hover:bg-[#133A2F]/50"
                              >
                                <td className="px-4 py-2.5">
                                  <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                                    {mod.name}
                                  </div>
                                  <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                                    {mod.description}
                                  </div>
                                </td>
                                <td className="px-3 py-2.5 text-center">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onToggleModuleActive(mod.id, mod.isActive !== 1)
                                    }
                                    className={`px-2.5 py-1 rounded text-[11px] font-semibold border cursor-pointer ${
                                      mod.isActive === 1
                                        ? 'border-[#27865A]/40 text-[#16A34A] dark:text-[#4ADE80] bg-[#27865A]/10'
                                        : 'border-[#DC5555]/40 text-[#DC5555] bg-[#DC5555]/10'
                                    }`}
                                  >
                                    {mod.isActive === 1 ? 'Enabled' : 'Disabled'}
                                  </button>
                                </td>
                                {permissionActions.map((act) => {
                                  const checked = activeRole.isSuperAdmin
                                    ? true
                                    : Boolean(rowPerms[act.actionKey]);
                                  return (
                                    <td key={act.actionKey} className="px-2.5 py-2.5 text-center">
                                      <input
                                        type="checkbox"
                                        disabled={activeRole.isSuperAdmin}
                                        checked={checked}
                                        onChange={() => toggleCell(mod.moduleKey, act.actionKey)}
                                        aria-label={`${mod.name} ${act.label}`}
                                        className="w-4 h-4 accent-[#062B23] dark:accent-[#E8C58C] cursor-pointer disabled:opacity-70"
                                      />
                                    </td>
                                  );
                                })}
                                <td className="px-3 py-2.5 text-right">
                                  {!activeRole.isSuperAdmin && (
                                    <button
                                      type="button"
                                      onClick={() => toggleWholeModuleRow(mod.moduleKey)}
                                      className="text-[11px] font-medium text-[#B99A65] dark:text-[#E8C58C] hover:underline cursor-pointer"
                                    >
                                      Toggle
                                    </button>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Create Custom Role Modal */}
      {createRoleOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">Create Custom RBAC Role</h3>
              <button type="button" onClick={() => setCreateRoleOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateCustomRole} className="space-y-3">
              <div>
                <label className="block text-xs font-medium mb-1">Role Name *</label>
                <input
                  type="text"
                  required
                  value={newRoleName}
                  onChange={(e) => setNewRoleName(e.target.value)}
                  placeholder="e.g. Regional QA Auditor"
                  className="w-full h-10 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Role Description</label>
                <textarea
                  rows={3}
                  value={newRoleDesc}
                  onChange={(e) => setNewRoleDesc(e.target.value)}
                  placeholder="Describe scope across modules and sites..."
                  className="w-full p-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateRoleOpen(false)}
                  className="px-3.5 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-[#062B23] dark:bg-[#E8C58C] text-white dark:text-[#061814] text-xs font-semibold cursor-pointer"
                >
                  {saving ? 'Creating...' : 'Create Role'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Role Confirmation */}
      {deleteConfirmRole && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] p-5 space-y-4 shadow-xl">
            <h3 className="font-display text-base font-bold text-[#DC5555]">
              Delete Custom Role &ldquo;{deleteConfirmRole.name}&rdquo;?
            </h3>
            <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
              Any users assigned to this custom role will automatically be reassigned to the standard Employee role.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmRole(null)}
                className="px-3.5 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleDeleteConfirm}
                className="px-4 py-2 rounded-lg bg-[#DC5555] text-white text-xs font-semibold cursor-pointer"
              >
                Delete Role
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
