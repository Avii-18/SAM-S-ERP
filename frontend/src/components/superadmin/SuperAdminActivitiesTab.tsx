import React, { useState, useMemo } from 'react';
import { Search, Clock, RotateCcw } from 'lucide-react';
import { ActivityLogItem, ModuleItem, ProjectRegistryItem } from '../../types/superAdmin';

interface SuperAdminActivitiesTabProps {
  activities: ActivityLogItem[];
  modules: ModuleItem[];
  projects: ProjectRegistryItem[];
}

const ACTION_TYPES = [
  'All',
  'LOGIN',
  'LOGOUT',
  'MODULE_ACCESS',
  'CREATE',
  'UPDATE',
  'DELETE',
  'APPROVAL_SUBMIT',
  'APPROVAL_COMPLETE',
  'UPLOAD',
  'EXPORT',
  'PROJECT_ACTIVITY',
  'ADMIN_ACTION',
];

export const SuperAdminActivitiesTab: React.FC<SuperAdminActivitiesTabProps> = ({
  activities,
  modules,
  projects,
}) => {
  const [search, setSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState('All');
  const [actionFilter, setActionFilter] = useState('All');
  const [projectFilter, setProjectFilter] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activities.filter((a) => {
      if (moduleFilter !== 'All' && a.moduleKey !== moduleFilter) return false;
      if (actionFilter !== 'All' && a.actionType !== actionFilter) return false;
      if (projectFilter !== 'All' && a.projectId !== projectFilter) return false;
      const day = String(a.createdAt || '').slice(0, 10);
      if (startDate && day < startDate) return false;
      if (endDate && day > endDate) return false;
      if (q) {
        const hay = `${a.userName} ${a.username} ${a.employeeId} ${a.description} ${a.moduleName} ${a.projectName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activities, search, moduleFilter, actionFilter, projectFilter, startDate, endDate]);

  const resetFilters = () => {
    setSearch('');
    setModuleFilter('All');
    setActionFilter('All');
    setProjectFilter('All');
    setStartDate('');
    setEndDate('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-[#26352F] dark:text-[#F0ECE3]">
            Individual User Activity History
          </h2>
          <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
            Chronological monitoring of ERP logins, module visits, record changes, approvals, uploads, and exports.
          </p>
        </div>

        <button
          type="button"
          onClick={resetFilters}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-white dark:bg-[#0D2620] text-xs font-medium hover:border-[#B99A65] cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Filters</span>
        </button>
      </div>

      {/* Filters */}
      <div className="p-3.5 rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
        <div className="relative lg:col-span-2">
          <Search className="w-3.5 h-3.5 text-[#B99A65] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search employee name, ID, description..."
            className="w-full h-9 pl-8 pr-3 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
          />
        </div>

        <select
          value={moduleFilter}
          onChange={(e) => setModuleFilter(e.target.value)}
          className="h-9 px-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
        >
          <option value="All">All Modules</option>
          <option value="super_admin">Super Admin Portal</option>
          {modules.map((m) => (
            <option key={m.id} value={m.moduleKey}>
              {m.name}
            </option>
          ))}
        </select>

        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="h-9 px-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
        >
          {ACTION_TYPES.map((t) => (
            <option key={t} value={t}>
              {t === 'All' ? 'All Activity Types' : t}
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

        <div className="grid grid-cols-2 gap-1.5">
          <input
            type="date"
            aria-label="Start Date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="h-9 px-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] font-mono"
          />
          <input
            type="date"
            aria-label="End Date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="h-9 px-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] font-mono"
          />
        </div>
      </div>

      {/* Chronological Timeline */}
      <div className="rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] p-5">
        {filtered.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#718078] dark:text-[#9BB1A7]">
            No activity records match the selected filters.
          </div>
        ) : (
          <ol className="relative border-s border-[#E8DFD2] dark:border-[#1C3D34] ml-2 space-y-5">
            {filtered.map((act) => (
              <li key={act.id} className="ms-5">
                <span className="absolute -start-[5px] mt-1.5 w-2.5 h-2.5 rounded-full bg-[#062B23] dark:bg-[#E8C58C] ring-4 ring-white dark:ring-[#0D2620]" />
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold text-[#26352F] dark:text-[#F0ECE3]">
                        {act.userName}
                      </span>
                      <span className="font-mono text-[#B99A65] dark:text-[#E8C58C]">
                        {act.employeeId || `@${act.username}`}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[#062B23] dark:text-[#E8C58C]">
                        {act.actionType}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#718078] dark:text-[#9BB1A7]">
                        {act.moduleName}
                      </span>
                    </div>

                    <p className="text-xs text-[#26352F] dark:text-[#C4D2CB]">
                      {act.description}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                      <span>
                        Project: {act.projectName || 'Portfolio-wide'}
                      </span>
                      {act.siteName && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Site: {act.siteName}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">IP: {act.ipAddress}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-[#718078] dark:text-[#9BB1A7] shrink-0">
                    <Clock className="w-3.5 h-3.5" />
                    <span>
                      {new Date(act.createdAt).toLocaleString('en-IN', { hour12: false })}
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
};
