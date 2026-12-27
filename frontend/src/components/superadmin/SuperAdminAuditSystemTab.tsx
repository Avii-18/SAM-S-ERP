import React, { useState, useMemo } from 'react';
import {
  ShieldAlert,
  Search,
  Lock,
  Plus,
  Building2,
  FolderKanban,
  Laptop,
  X,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  AuditLogItem,
  DepartmentItem,
  LoginAttemptItem,
  LoginSessionItem,
  ProjectRegistryItem,
} from '../../types/superAdmin';

interface SuperAdminAuditSystemTabProps {
  mode: 'audit' | 'system';
  auditLogs: AuditLogItem[];
  projects: ProjectRegistryItem[];
  departments: DepartmentItem[];
  sessions: LoginSessionItem[];
  loginAttempts: LoginAttemptItem[];
  currentUserId: string;
  onCreateProject: (payload: Record<string, any>) => Promise<void>;
  onUpdateProject: (id: string, payload: Record<string, any>) => Promise<void>;
  onCreateDepartment: (payload: Record<string, string>) => Promise<void>;
  onRevokeSession: (sessionId: string) => Promise<void>;
}

export const SuperAdminAuditSystemTab: React.FC<SuperAdminAuditSystemTabProps> = ({
  mode,
  auditLogs,
  projects,
  departments,
  sessions,
  loginAttempts,
  onCreateProject,
  onUpdateProject,
  onCreateDepartment,
  onRevokeSession,
}) => {
  const [search, setSearch] = useState('');
  const [resultFilter, setResultFilter] = useState('All');
  const [moduleFilter, setModuleFilter] = useState('All');
  const [selectedDiff, setSelectedDiff] = useState<AuditLogItem | null>(null);

  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [editProjectTarget, setEditProjectTarget] = useState<ProjectRegistryItem | null>(null);
  const [newDeptOpen, setNewDeptOpen] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<LoginSessionItem | null>(null);

  const [projForm, setProjForm] = useState({
    code: '',
    name: '',
    city: 'Mumbai',
    location: '',
    siteName: '',
    status: 'On Track',
    progress: '0',
    workforceCount: '120',
  });

  const [deptForm, setDeptForm] = useState({
    name: '',
    code: '',
    headName: '',
    description: '',
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const auditModules = useMemo(
    () => Array.from(new Set(auditLogs.map((l) => l.module))).sort(),
    [auditLogs]
  );

  const filteredAudit = useMemo(() => {
    const q = search.trim().toLowerCase();
    return auditLogs.filter((l) => {
      if (resultFilter !== 'All' && l.result !== resultFilter) return false;
      if (moduleFilter !== 'All' && l.module !== moduleFilter) return false;
      if (q) {
        const hay = `${l.actorUsername} ${l.action} ${l.module} ${l.recordId || ''} ${l.previousValue || ''} ${l.updatedValue || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [auditLogs, search, resultFilter, moduleFilter]);

  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (editProjectTarget) {
        await onUpdateProject(editProjectTarget.id, {
          name: projForm.name,
          city: projForm.city,
          location: projForm.location,
          siteName: projForm.siteName,
          status: projForm.status,
          progress: Number(projForm.progress),
          workforceCount: Number(projForm.workforceCount),
        });
        setSuccessMsg(`Updated project & site "${projForm.name}".`);
        setEditProjectTarget(null);
      } else {
        await onCreateProject({
          ...projForm,
          progress: Number(projForm.progress),
          workforceCount: Number(projForm.workforceCount),
        });
        setSuccessMsg(`Created project & construction site "${projForm.name}".`);
        setNewProjectOpen(false);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed saving project.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onCreateDepartment(deptForm);
      setSuccessMsg(`Created department "${deptForm.name}".`);
      setNewDeptOpen(false);
      setDeptForm({ name: '', code: '', headName: '', description: '' });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed creating department.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmRevoke = async () => {
    if (!revokeTarget) return;
    setError(null);
    setSubmitting(true);
    try {
      await onRevokeSession(revokeTarget.id);
      setSuccessMsg(`Revoked session for @${revokeTarget.username}.`);
      setRevokeTarget(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed revoking session.');
    } finally {
      setSubmitting(false);
    }
  };

  if (mode === 'audit') {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#26352F] dark:text-[#F0ECE3]">
              Immutable Audit Logs &amp; Security
            </h2>
            <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
              Append-only compliance ledger protected by database triggers against modification or deletion.
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#16A34A] dark:text-[#4ADE80]">
            <Lock className="w-3.5 h-3.5" />
            <span>Tamper-Proof Audit Ledger</span>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <div className="relative sm:col-span-2">
            <Search className="w-3.5 h-3.5 text-[#B99A65] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search username, action, record ID, payload..."
              className="w-full h-9 pl-8 pr-3 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
            />
          </div>

          <select
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
            className="h-9 px-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
          >
            <option value="All">All Modules</option>
            {auditModules.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <select
            value={resultFilter}
            onChange={(e) => setResultFilter(e.target.value)}
            className="h-9 px-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
          >
            <option value="All">All Results</option>
            <option value="Success">Success</option>
            <option value="Denied">Denied</option>
            <option value="Failed">Failed</option>
          </select>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F5EF] dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[#718078] dark:text-[#9BB1A7]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Timestamp</th>
                  <th className="px-4 py-3 font-semibold">User ID / Username</th>
                  <th className="px-4 py-3 font-semibold">Action</th>
                  <th className="px-4 py-3 font-semibold">Module</th>
                  <th className="px-4 py-3 font-semibold">Record ID</th>
                  <th className="px-4 py-3 font-semibold">Result</th>
                  <th className="px-4 py-3 font-semibold text-right">Changes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                {filteredAudit.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]/60 transition-colors"
                  >
                    <td className="px-4 py-2.5 font-mono tabular-nums text-[11px] text-[#718078] dark:text-[#9BB1A7] whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString('en-IN', { hour12: false })}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                        @{log.actorUsername}
                      </div>
                      <div className="text-[11px] font-mono text-[#718078] dark:text-[#9BB1A7]">
                        {log.actorUserId || 'System'} · {log.ipAddress}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] font-semibold">
                      {log.action}
                    </td>
                    <td className="px-4 py-2.5">{log.module}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                      {log.recordId || '—'}
                    </td>
                    <td className="px-4 py-2.5 font-semibold">
                      <span
                        className={
                          log.result === 'Success'
                            ? 'text-[#16A34A] dark:text-[#4ADE80]'
                            : log.result === 'Denied'
                              ? 'text-[#D69A28] dark:text-[#D69A28]'
                              : 'text-[#DC5555] dark:text-[#DC5555]'
                        }
                      >
                        {log.result}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {(log.previousValue || log.updatedValue) ? (
                        <button
                          type="button"
                          onClick={() => setSelectedDiff(log)}
                          className="text-[11px] font-semibold text-[#062B23] dark:text-[#E8C58C] hover:underline cursor-pointer"
                        >
                          Inspect Values
                        </button>
                      ) : (
                        <span className="text-[11px] text-[#718078]">—</span>
                      )}
                    </td>
                  </tr>
                ))}
                {filteredAudit.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-[#718078] dark:text-[#9BB1A7]">
                      No audit records match the selected filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Previous vs Updated Value Inspector */}
        {selectedDiff && (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
            <div className="w-full max-w-2xl rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] p-5 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold">
                  Audit Record — {selectedDiff.action}
                </h3>
                <button type="button" onClick={() => setSelectedDiff(null)} className="cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
                  <div className="font-semibold mb-1.5 text-[#718078] dark:text-[#9BB1A7]">
                    Previous Value
                  </div>
                  <pre className="font-mono text-[11px] whitespace-pre-wrap break-all">
                    {selectedDiff.previousValue || 'None'}
                  </pre>
                </div>
                <div className="p-3 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
                  <div className="font-semibold mb-1.5 text-[#718078] dark:text-[#9BB1A7]">
                    Updated Value
                  </div>
                  <pre className="font-mono text-[11px] whitespace-pre-wrap break-all">
                    {selectedDiff.updatedValue || 'None'}
                  </pre>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // mode === 'system': System Administration (Projects, Sites, Departments, Active Sessions, Login Attempts)
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-[#26352F] dark:text-[#F0ECE3]">
            System Administration &amp; Session Security
          </h2>
          <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
            Manage construction projects, active sites, departments, live user sessions, and failed login telemetry.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setError(null);
              setEditProjectTarget(null);
              setProjForm({
                code: '',
                name: '',
                city: 'Mumbai',
                location: '',
                siteName: '',
                status: 'On Track',
                progress: '0',
                workforceCount: '120',
              });
              setNewProjectOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#062B23] dark:bg-[#E8C58C] text-white dark:text-[#061814] text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Project &amp; Site</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setNewDeptOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-white dark:bg-[#0D2620] text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Department</span>
          </button>
        </div>
      </div>

      {successMsg && (
        <div className="p-3 rounded-lg bg-[#27865A]/10 border border-[#27865A]/35 text-xs text-[#15803D] dark:text-[#4ADE80] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-lg bg-[#DC5555]/10 border border-[#DC5555]/40 text-xs text-[#9E3F33] dark:text-[#DC5555] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Projects & Sites */}
      <section className="rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex items-center gap-2">
          <Building2 className="w-4 h-4 text-[#B99A65]" />
          <h3 className="font-display text-sm font-bold">
            Construction Projects &amp; Active Sites ({projects.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8F5EF] dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[#718078] dark:text-[#9BB1A7]">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Code</th>
                <th className="px-4 py-2.5 font-semibold">Project Name</th>
                <th className="px-4 py-2.5 font-semibold">Assigned Site</th>
                <th className="px-4 py-2.5 font-semibold">Progress</th>
                <th className="px-4 py-2.5 font-semibold">Staff</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
                <th className="px-4 py-2.5 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
              {projects.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-2.5 font-mono font-semibold">{p.code}</td>
                  <td className="px-4 py-2.5 font-semibold">
                    {p.name}
                    <div className="text-[11px] font-normal text-[#718078] dark:text-[#9BB1A7]">
                      {p.location}
                    </div>
                  </td>
                  <td className="px-4 py-2.5">{p.site_name}</td>
                  <td className="px-4 py-2.5 font-mono tabular-nums">{p.progress}%</td>
                  <td className="px-4 py-2.5 font-mono tabular-nums">
                    {p.assignedEmployees ?? 0} users / {p.workforce_count} site
                  </td>
                  <td className="px-4 py-2.5 font-semibold">{p.status}</td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setEditProjectTarget(p);
                        setProjForm({
                          code: p.code,
                          name: p.name,
                          city: p.city,
                          location: p.location,
                          siteName: p.site_name,
                          status: p.status,
                          progress: String(p.progress),
                          workforceCount: String(p.workforce_count),
                        });
                        setNewProjectOpen(true);
                      }}
                      className="text-[11px] font-semibold text-[#062B23] dark:text-[#E8C58C] hover:underline cursor-pointer"
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Departments */}
      <section className="rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex items-center gap-2">
          <FolderKanban className="w-4 h-4 text-[#B99A65]" />
          <h3 className="font-display text-sm font-bold">Departments ({departments.length})</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-4">
          {departments.map((d) => (
            <div
              key={d.id}
              className="p-3.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] space-y-1"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold">{d.name}</span>
                <span className="font-mono text-[11px] text-[#B99A65]">{d.code}</span>
              </div>
              <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                Head: {d.head_name || 'Unassigned'} · {d.memberCount ?? 0} assigned staff
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Active Sessions & Login Attempts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex items-center gap-2">
            <Laptop className="w-4 h-4 text-[#27865A]" />
            <h3 className="font-display text-sm font-bold">Session Management</h3>
          </div>
          <div className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34] max-h-80 overflow-y-auto">
            {sessions.map((s) => (
              <div key={s.id} className="px-4 py-2.5 text-xs flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold truncate">
                    {s.fullName} (@{s.username}) · {s.portal === 'super_admin' ? 'Super Admin' : 'ERP'}
                  </div>
                  <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] font-mono">
                    {s.status} · {s.ipAddress} · {new Date(s.loginAt).toLocaleString('en-IN', { hour12: false })}
                  </div>
                </div>
                {s.status === 'Active' && (
                  <button
                    type="button"
                    onClick={() => setRevokeTarget(s)}
                    className="px-2.5 py-1 rounded border border-[#DC5555]/40 text-[#DC5555] text-[11px] font-semibold hover:bg-[#DC5555]/10 shrink-0 cursor-pointer"
                  >
                    Revoke
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#D69A28]" />
            <h3 className="font-display text-sm font-bold">Login Attempt Monitoring</h3>
          </div>
          <div className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34] max-h-80 overflow-y-auto">
            {loginAttempts.map((a) => (
              <div key={a.id} className="px-4 py-2.5 text-xs flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold truncate">
                    {a.loginIdentifier} ·{' '}
                    <span className={a.success === 1 ? 'text-[#16A34A]' : 'text-[#DC5555]'}>
                      {a.success === 1 ? 'Success' : 'Failed'}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                    {a.portal === 'super_admin' ? 'Super Admin Portal' : 'Regular ERP'} · IP {a.ipAddress}
                    {a.failureReason ? ` · ${a.failureReason}` : ''}
                  </div>
                </div>
                <span className="font-mono text-[11px] text-[#718078] shrink-0">
                  {new Date(a.attemptedAt).toLocaleString('en-IN', { hour12: false })}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Create / Edit Project Modal */}
      {newProjectOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">
                {editProjectTarget ? 'Edit Project & Construction Site' : 'Add Project & Construction Site'}
              </h3>
              <button type="button" onClick={() => setNewProjectOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveProject} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Project Code *</label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editProjectTarget)}
                    value={projForm.code}
                    onChange={(e) => setProjForm({ ...projForm, code: e.target.value })}
                    placeholder="e.g. PUNE-KHARADI-07"
                    className="w-full h-9 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">City *</label>
                  <input
                    type="text"
                    required
                    value={projForm.city}
                    onChange={(e) => setProjForm({ ...projForm, city: e.target.value })}
                    className="w-full h-9 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium mb-1">Project Name *</label>
                  <input
                    type="text"
                    required
                    value={projForm.name}
                    onChange={(e) => setProjForm({ ...projForm, name: e.target.value })}
                    className="w-full h-9 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium mb-1">Construction Site Name *</label>
                  <input
                    type="text"
                    required
                    value={projForm.siteName}
                    onChange={(e) => setProjForm({ ...projForm, siteName: e.target.value })}
                    className="w-full h-9 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Location</label>
                  <input
                    type="text"
                    value={projForm.location}
                    onChange={(e) => setProjForm({ ...projForm, location: e.target.value })}
                    className="w-full h-9 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Status</label>
                  <select
                    value={projForm.status}
                    onChange={(e) => setProjForm({ ...projForm, status: e.target.value })}
                    className="w-full h-9 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                  >
                    <option value="On Track">On Track</option>
                    <option value="At Risk">At Risk</option>
                    <option value="Ahead">Ahead</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Progress (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={projForm.progress}
                    onChange={(e) => setProjForm({ ...projForm, progress: e.target.value })}
                    className="w-full h-9 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Site Workforce</label>
                  <input
                    type="number"
                    min={0}
                    value={projForm.workforceCount}
                    onChange={(e) => setProjForm({ ...projForm, workforceCount: e.target.value })}
                    className="w-full h-9 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNewProjectOpen(false)}
                  className="px-3.5 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-[#062B23] dark:bg-[#E8C58C] text-white dark:text-[#061814] text-xs font-semibold cursor-pointer"
                >
                  {submitting ? 'Saving...' : 'Save Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Department Modal */}
      {newDeptOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold">Add Department</h3>
              <button type="button" onClick={() => setNewDeptOpen(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveDepartment} className="space-y-3">
              <div>
                <label className="block text-xs font-medium mb-1">Department Name *</label>
                <input
                  type="text"
                  required
                  value={deptForm.name}
                  onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Code *</label>
                <input
                  type="text"
                  required
                  value={deptForm.code}
                  onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })}
                  placeholder="e.g. LIAISON"
                  className="w-full h-9 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Department Head</label>
                <input
                  type="text"
                  value={deptForm.headName}
                  onChange={(e) => setDeptForm({ ...deptForm, headName: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg bg-white dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNewDeptOpen(false)}
                  className="px-3.5 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg bg-[#062B23] dark:bg-[#E8C58C] text-white dark:text-[#061814] text-xs font-semibold cursor-pointer"
                >
                  Create Department
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Revoke Session Confirmation */}
      {revokeTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] p-5 space-y-4 shadow-xl">
            <h3 className="font-display text-base font-bold text-[#DC5555]">
              Revoke Active Session?
            </h3>
            <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
              Force sign out @{revokeTarget.username} from IP {revokeTarget.ipAddress}? They will have to authenticate again.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRevokeTarget(null)}
                className="px-3.5 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmRevoke}
                className="px-4 py-2 rounded-lg bg-[#DC5555] text-white text-xs font-semibold cursor-pointer"
              >
                Revoke Session
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
