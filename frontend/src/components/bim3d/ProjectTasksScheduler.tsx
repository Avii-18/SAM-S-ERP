import React, { useMemo, useState } from 'react';
import {
  Box,
  Calendar as CalendarIcon,
  CheckCircle2,
  Clock,
  GanttChart,
  Kanban,
  ListTodo,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { Project, ProjectBuildingRecord, ProjectTaskRecord } from '../../types/erp';
import { BuildingElement, BuildingFloor } from '../../types/bim3d';

interface ProjectTasksSchedulerProps {
  project: Project;
  tasks: ProjectTaskRecord[];
  buildings: ProjectBuildingRecord[];
  floors: BuildingFloor[];
  elements: BuildingElement[];
  onCreateTask: (
    projectId: string,
    task: Partial<ProjectTaskRecord> & { title: string }
  ) => Promise<{ ok: boolean; error?: string }>;
  onUpdateTask: (
    projectId: string,
    taskId: string,
    updates: Partial<ProjectTaskRecord>
  ) => Promise<{ ok: boolean; error?: string }>;
  onDeleteTask: (projectId: string, taskId: string) => Promise<void>;
  onLocateIn3D?: (buildingId: string, floorId: string, elementId?: string) => void;
}

const DEPARTMENTS = [
  'Site Operations',
  'Engineering & Technical',
  'QA/QC',
  'HSE & Safety',
  'Procurement',
  'Estimation & Billing',
  'Approval & NOC',
];

const TASK_STATUSES: ProjectTaskRecord['status'][] = [
  'Pending',
  'In Progress',
  'Review',
  'Completed',
  'Blocked',
];

export const ProjectTasksScheduler: React.FC<ProjectTasksSchedulerProps> = ({
  project,
  tasks,
  buildings,
  floors,
  elements,
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
  onLocateIn3D,
}) => {
  const [subView, setSubView] = useState<'list' | 'kanban' | 'gantt' | 'calendar'>('list');
  const [timeFilter, setTimeFilter] = useState<'all' | 'daily' | 'weekly' | 'monthly' | 'overdue'>('all');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const [newTask, setNewTask] = useState({
    title: '',
    description: '',
    buildingId: buildings[0]?.buildingCode || '',
    floorId: floors[1]?.id || floors[0]?.id || '',
    elementId: '',
    department: 'Site Operations',
    assignedEmployee: project.projectManager || 'Anil Deshpande',
    priority: 'High' as ProjectTaskRecord['priority'],
    startDate: new Date().toISOString().slice(0, 10),
    dueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
    estimatedCost: 150000,
    completionPct: 0,
  });

  const todayIso = new Date().toISOString().slice(0, 10);

  const filteredTasks = useMemo(() => {
    const nowMs = new Date(todayIso).getTime();
    return tasks.filter((t) => {
      if (statusFilter !== 'All' && t.status !== statusFilter) return false;
      const dueMs = new Date(t.dueDate || todayIso).getTime();
      const diffDays = (dueMs - nowMs) / 86400000;
      if (timeFilter === 'daily') return t.dueDate === todayIso || t.startDate === todayIso;
      if (timeFilter === 'weekly') return diffDays >= -1 && diffDays <= 7;
      if (timeFilter === 'monthly') return diffDays >= -2 && diffDays <= 30;
      if (timeFilter === 'overdue') return t.status !== 'Completed' && dueMs < nowMs;
      return true;
    });
  }, [tasks, statusFilter, timeFilter, todayIso]);

  const metrics = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter((t) => t.status === 'Completed').length;
    const overdue = tasks.filter(
      (t) => t.status !== 'Completed' && t.dueDate && t.dueDate < todayIso
    ).length;
    const totalCost = tasks.reduce((s, t) => s + (t.estimatedCost || 0), 0);
    return { total, completed, overdue, totalCost };
  }, [tasks, todayIso]);

  const handleSaveNewTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTask.title.trim()) return;
    setSaving(true);
    const chosenEl = elements.find((el) => el.id === newTask.elementId);
    const res = await onCreateTask(project.id, {
      ...newTask,
      elementLabel: chosenEl ? chosenEl.name : newTask.buildingId || 'Site General',
      status: 'Pending',
    });
    setSaving(false);
    if (res.ok) {
      setShowModal(false);
      setNewTask({ ...newTask, title: '', description: '' });
    }
  };

  // Timeline bounds for mini-Gantt
  const ganttBounds = useMemo(() => {
    const s = new Date(project.startDate || '2025-01-01').getTime();
    const e = new Date(project.targetDate || '2028-12-31').getTime();
    return { s, span: Math.max(86400000 * 30, e - s) };
  }, [project.startDate, project.targetDate]);

  return (
    <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden space-y-0">
      {/* Header Toolbar */}
      <div className="p-4 bg-[#F8F5EF] dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-[#26352F] dark:text-[#F0ECE3] flex items-center gap-2">
            <ListTodo className="w-4 h-4 text-[#B99A65]" />
            <span>Project Tasks, To-Do &amp; Execution Schedule — {project.code}</span>
          </h2>
          <p className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-0.5 font-mono">
            {metrics.total} Total · {metrics.completed} Completed · {metrics.overdue} Overdue · Est. ₹
            {(metrics.totalCost / 100000).toFixed(2)} L
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Sub-view switcher */}
          <div className="flex items-center p-0.5 rounded-lg bg-[#EDE6D8] dark:bg-[#0B221D] border border-[#E8DFD2] dark:border-[#1C3D34]">
            {[
              { id: 'list', label: 'Task List', icon: ListTodo },
              { id: 'kanban', label: 'Kanban', icon: Kanban },
              { id: 'gantt', label: 'Gantt', icon: GanttChart },
              { id: 'calendar', label: 'Calendar', icon: CalendarIcon },
            ].map((v) => {
              const Icon = v.icon;
              return (
                <button
                  key={v.id}
                  onClick={() => setSubView(v.id as typeof subView)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                    subView === v.id
                      ? 'bg-[#062B23] text-white'
                      : 'text-[#718078] dark:text-[#9BB1A7] hover:text-[#26352F]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{v.label}</span>
                </button>
              );
            })}
          </div>

          <button
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#062B23] hover:bg-[#0B382D] text-white text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5 text-[#E8C58C]" />
            <span>Add Task</span>
          </button>
        </div>
      </div>

      {/* Filters Row */}
      <div className="px-4 py-2.5 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'daily', 'weekly', 'monthly', 'overdue'] as const).map((tf) => (
            <button
              key={tf}
              onClick={() => setTimeFilter(tf)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold capitalize ${
                timeFilter === tf
                  ? 'bg-[#B99A65] text-white'
                  : 'bg-[#FAF7F2] dark:bg-[#133A2F] text-[#718078] dark:text-[#9BB1A7]'
              }`}
            >
              {tf === 'all' ? 'All Horizon' : tf}
            </button>
          ))}
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
        >
          <option value="All">All Statuses</option>
          {TASK_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {/* View Content */}
      <div className="p-4">
        {filteredTasks.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#718078] dark:text-[#9BB1A7] border border-dashed border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl">
            No tasks match the current horizon or status filter. Click Add Task to create a project deliverable.
          </div>
        ) : subView === 'list' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8F5EF] dark:bg-[#133A2F] text-[10px] uppercase text-[#718078] dark:text-[#9BB1A7]">
                <tr>
                  <th className="px-3 py-2">Code / Task</th>
                  <th className="px-3 py-2">Target 3D Scope</th>
                  <th className="px-3 py-2">Assignee &amp; Dept</th>
                  <th className="px-3 py-2">Schedule</th>
                  <th className="px-3 py-2">Priority</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD2]/70 dark:divide-[#1C3D34]">
                {filteredTasks.map((t) => (
                  <tr key={t.id} className="hover:bg-[#FAF7F2] dark:hover:bg-[#133A2F]/40">
                    <td className="px-3 py-2.5">
                      <div className="font-mono text-[10px] text-[#B99A65]">{t.taskCode}</div>
                      <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3]">{t.title}</div>
                      {t.description && (
                        <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] truncate max-w-[260px]">
                          {t.description}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px]">
                      <div>{t.buildingId || 'Sitewide'}</div>
                      <div className="text-[#718078] dark:text-[#9BB1A7]">{t.elementLabel || t.floorId}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-[#26352F] dark:text-[#F0ECE3]">{t.assignedEmployee}</div>
                      <div className="text-[10px] text-[#718078] dark:text-[#9BB1A7]">{t.department}</div>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] whitespace-nowrap">
                      <div>{t.startDate}</div>
                      <div className="text-[#718078]">Due {t.dueDate}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`font-semibold text-[11px] ${
                          t.priority === 'Critical'
                            ? 'text-[#DC5555]'
                            : t.priority === 'High'
                            ? 'text-[#D69A28]'
                            : 'text-[#27865A]'
                        }`}
                      >
                        {t.priority}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <select
                        value={t.status}
                        onChange={(e) => {
                          const nextStatus = e.target.value as ProjectTaskRecord['status'];
                          onUpdateTask(project.id, t.id, {
                            status: nextStatus,
                            completionPct: nextStatus === 'Completed' ? 100 : t.completionPct,
                          });
                        }}
                        className="px-2 py-1 rounded border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#0B221D] text-[11px] font-semibold"
                      >
                        {TASK_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-1.5">
                        {onLocateIn3D && (
                          <button
                            onClick={() => onLocateIn3D(t.buildingId, t.floorId, t.elementId)}
                            title="Locate Target in 3D BIM"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#062B23] text-white text-[10px] font-semibold hover:bg-[#0B382D]"
                          >
                            <Box className="w-3 h-3 text-[#E8C58C]" />
                            <span>3D</span>
                          </button>
                        )}
                        <button
                          onClick={() => onDeleteTask(project.id, t.id)}
                          title="Delete Task"
                          className="p-1 rounded border border-[#DC5555]/40 text-[#DC5555] hover:bg-[#DC5555]/10"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : subView === 'kanban' ? (
          <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-3">
            {TASK_STATUSES.map((col) => {
              const colTasks = filteredTasks.filter((t) => t.status === col);
              return (
                <div
                  key={col}
                  className="rounded-xl bg-[#F8F5EF] dark:bg-[#133A2F]/50 border border-[#E8DFD2] dark:border-[#1C3D34] p-2.5 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs font-bold px-1">
                    <span>{col}</span>
                    <span className="font-mono text-[#B99A65]">{colTasks.length}</span>
                  </div>
                  <div className="space-y-2">
                    {colTasks.map((t) => (
                      <div
                        key={t.id}
                        className="p-2.5 rounded-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] space-y-1.5 text-xs"
                      >
                        <div className="flex items-center justify-between text-[10px] font-mono text-[#718078]">
                          <span>{t.taskCode}</span>
                          <span>{t.dueDate}</span>
                        </div>
                        <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3]">{t.title}</div>
                        <div className="text-[10px] text-[#718078] dark:text-[#9BB1A7]">
                          {t.assignedEmployee} · {t.buildingId || 'Site'}
                        </div>
                        <div className="flex items-center justify-between pt-1">
                          <select
                            value={t.status}
                            onChange={(e) =>
                              onUpdateTask(project.id, t.id, {
                                status: e.target.value as ProjectTaskRecord['status'],
                                completionPct: e.target.value === 'Completed' ? 100 : t.completionPct,
                              })
                            }
                            className="px-1.5 py-0.5 rounded border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#0B221D] text-[10px]"
                          >
                            {TASK_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                          {onLocateIn3D && (
                            <button
                              onClick={() => onLocateIn3D(t.buildingId, t.floorId, t.elementId)}
                              className="text-[10px] font-semibold text-[#062B23] dark:text-[#E8C58C] hover:underline"
                            >
                              Locate 3D →
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ) : subView === 'gantt' ? (
          <div className="space-y-2">
            {filteredTasks.map((t) => {
              const ts = new Date(t.startDate || todayIso).getTime();
              const te = new Date(t.dueDate || todayIso).getTime();
              const leftPct = Math.max(0, Math.min(90, ((ts - ganttBounds.s) / ganttBounds.span) * 100));
              const widthPct = Math.max(8, Math.min(100 - leftPct, ((te - ts) / ganttBounds.span) * 100));
              const barHex =
                t.status === 'Completed'
                  ? '#27865A'
                  : t.status === 'Blocked'
                  ? '#DC5555'
                  : t.status === 'In Progress'
                  ? '#B99A65'
                  : '#718078';
              return (
                <div
                  key={t.id}
                  onClick={() => onLocateIn3D?.(t.buildingId, t.floorId, t.elementId)}
                  className="grid grid-cols-12 items-center gap-3 p-2 rounded-lg hover:bg-[#FAF7F2] dark:hover:bg-[#133A2F]/40 cursor-pointer text-xs"
                >
                  <div className="col-span-4 truncate">
                    <span className="font-mono text-[10px] text-[#B99A65] mr-1.5">{t.taskCode}</span>
                    <span className="font-semibold">{t.title}</span>
                  </div>
                  <div className="col-span-6 relative h-5 rounded bg-[#EFEAE1] dark:bg-[#0B221D] overflow-hidden">
                    <div
                      style={{ left: `${leftPct}%`, width: `${widthPct}%`, backgroundColor: barHex }}
                      className="absolute top-0.5 bottom-0.5 rounded px-1.5 flex items-center text-[10px] font-mono text-white font-semibold truncate"
                    >
                      {t.completionPct}%
                    </div>
                  </div>
                  <div className="col-span-2 text-right font-mono text-[10px] text-[#718078]">
                    {t.dueDate}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Calendar Timeline Grouped by Due Date */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {Array.from(new Set(filteredTasks.map((t) => t.dueDate)))
              .sort()
              .map((dateStr) => {
                const dayTasks = filteredTasks.filter((t) => t.dueDate === dateStr);
                return (
                  <div
                    key={dateStr}
                    className="p-3 rounded-xl bg-[#FAF7F2] dark:bg-[#133A2F]/40 border border-[#E8DFD2] dark:border-[#1C3D34] space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs font-bold border-b border-[#E8DFD2] dark:border-[#1C3D34] pb-1.5">
                      <span className="font-mono flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#B99A65]" />
                        {dateStr}
                      </span>
                      <span className="font-mono text-[10px] text-[#718078]">
                        {dayTasks.length} deliverable{dayTasks.length > 1 ? 's' : ''}
                      </span>
                    </div>
                    {dayTasks.map((t) => (
                      <div key={t.id} className="text-xs flex items-center justify-between gap-2">
                        <span className="truncate font-medium">{t.title}</span>
                        <span
                          className={`text-[10px] font-semibold shrink-0 ${
                            t.status === 'Completed' ? 'text-[#27865A]' : 'text-[#D69A28]'
                          }`}
                        >
                          {t.status}
                        </span>
                      </div>
                    ))}
                  </div>
                );
              })}
          </div>
        )}
      </div>

      {/* Add Task Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl shadow-2xl overflow-hidden">
            <div className="px-5 py-3 bg-[#062B23] text-white flex items-center justify-between">
              <span className="font-bold text-sm">Schedule New Project Task ({project.code})</span>
              <button onClick={() => setShowModal(false)} className="p-1 rounded hover:bg-white/10">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveNewTask} className="p-5 space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Task Title *</label>
                <input
                  required
                  value={newTask.title}
                  onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                  placeholder="e.g., Tower B 7th Slab Post-Tensioning & Cube Sign-Off"
                  className="w-full px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Description</label>
                <textarea
                  rows={2}
                  value={newTask.description}
                  onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Target Building</label>
                  <select
                    value={newTask.buildingId}
                    onChange={(e) => setNewTask({ ...newTask, buildingId: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]"
                  >
                    <option value="">Sitewide</option>
                    {buildings.map((b) => (
                      <option key={b.id} value={b.buildingCode}>
                        {b.buildingCode} — {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Target Floor</label>
                  <select
                    value={newTask.floorId}
                    onChange={(e) => setNewTask({ ...newTask, floorId: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]"
                  >
                    {floors.map((fl) => (
                      <option key={fl.id} value={fl.id}>
                        {fl.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Department</label>
                  <select
                    value={newTask.department}
                    onChange={(e) => setNewTask({ ...newTask, department: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Assigned Employee</label>
                  <input
                    value={newTask.assignedEmployee}
                    onChange={(e) => setNewTask({ ...newTask, assignedEmployee: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Start Date</label>
                  <input
                    type="date"
                    value={newTask.startDate}
                    onChange={(e) => setNewTask({ ...newTask, startDate: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Due Date</label>
                  <input
                    type="date"
                    value={newTask.dueDate}
                    onChange={(e) => setNewTask({ ...newTask, dueDate: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Priority</label>
                  <select
                    value={newTask.priority}
                    onChange={(e) =>
                      setNewTask({ ...newTask, priority: e.target.value as ProjectTaskRecord['priority'] })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]"
                  >
                    {(['Low', 'Medium', 'High', 'Critical'] as const).map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Est. Cost (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={newTask.estimatedCost}
                    onChange={(e) => setNewTask({ ...newTask, estimatedCost: Number(e.target.value) })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F] font-mono"
                  />
                </div>
              </div>
              <div className="pt-3 border-t border-[#E8DFD2] dark:border-[#1C3D34] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#062B23] text-white font-semibold"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#E8C58C]" />
                  <span>{saving ? 'Saving...' : 'Create Task'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
