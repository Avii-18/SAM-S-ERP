import React, { useEffect, useRef } from 'react';
import Chart from 'chart.js/auto';
import {
  Users,
  UserCheck,
  UserX,
  ShieldCheck,
  Building2,
  HardHat,
  Clock,
  Activity,
  UserCog,
} from 'lucide-react';
import { SuperAdminDashboardData } from '../../types/superAdmin';

interface SuperAdminDashboardTabProps {
  data: SuperAdminDashboardData | null;
  loading: boolean;
  theme: 'light' | 'dark';
  onOpenActivities: () => void;
}

export const SuperAdminDashboardTab: React.FC<SuperAdminDashboardTabProps> = ({
  data,
  loading,
  theme,
  onOpenActivities,
}) => {
  const activityStatsRef = useRef<HTMLCanvasElement>(null);
  const deptDistRef = useRef<HTMLCanvasElement>(null);
  const moduleUsageRef = useRef<HTMLCanvasElement>(null);
  const projectActivityRef = useRef<HTMLCanvasElement>(null);
  const loginTrendsRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!data) return;

    const isDark = theme === 'dark';
    const textColor = isDark ? '#C4D2CB' : '#4B5563';
    const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,21,0.08)';
    const instances: Chart[] = [];

    if (activityStatsRef.current) {
      const items =
        data.charts.userActivityStats.length > 0
          ? data.charts.userActivityStats
          : [{ label: 'LOGIN', count: 1 }];
      instances.push(
        new Chart(activityStatsRef.current, {
          type: 'bar',
          data: {
            labels: items.map((i) => i.label),
            datasets: [
              {
                label: 'Events',
                data: items.map((i) => i.count),
                backgroundColor: isDark ? '#E8C58C' : '#062B23',
                borderRadius: 6,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
              x: { ticks: { color: textColor, font: { size: 11 } }, grid: { display: false } },
              y: {
                beginAtZero: true,
                ticks: { color: textColor, precision: 0 },
                grid: { color: gridColor },
              },
            },
          },
        })
      );
    }

    if (deptDistRef.current) {
      const items =
        data.charts.departmentDistribution.length > 0
          ? data.charts.departmentDistribution
          : [{ label: 'IT & Administration', count: 1 }];
      instances.push(
        new Chart(deptDistRef.current, {
          type: 'doughnut',
          data: {
            labels: items.map((i) => i.label),
            datasets: [
              {
                data: items.map((i) => i.count),
                backgroundColor: [
                  '#062B23',
                  '#27865A',
                  '#B99A65',
                  '#B99A65',
                  '#D69A28',
                  '#2B6CB0',
                  '#DC5555',
                  '#E8C58C',
                ],
                borderWidth: 0,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '62%',
            plugins: {
              legend: {
                position: 'right',
                labels: { color: textColor, boxWidth: 10, font: { size: 11 } },
              },
            },
          },
        })
      );
    }

    if (moduleUsageRef.current) {
      const items = data.charts.moduleUsageStats.slice(0, 8);
      instances.push(
        new Chart(moduleUsageRef.current, {
          type: 'bar',
          data: {
            labels: items.map((i) => i.label),
            datasets: [
              {
                label: 'Module Events',
                data: items.map((i) => i.count),
                backgroundColor: isDark ? '#E8C58C' : '#B99A65',
                borderRadius: 5,
              },
            ],
          },
          options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
              x: {
                beginAtZero: true,
                ticks: { color: textColor, precision: 0 },
                grid: { color: gridColor },
              },
              y: { ticks: { color: textColor, font: { size: 11 } }, grid: { display: false } },
            },
          },
        })
      );
    }

    if (projectActivityRef.current) {
      const items = data.charts.projectActivityOverview;
      instances.push(
        new Chart(projectActivityRef.current, {
          type: 'bar',
          data: {
            labels: items.map((p) => p.code),
            datasets: [
              {
                label: 'Physical Progress (%)',
                data: items.map((p) => p.progress),
                backgroundColor: isDark ? '#27865A' : '#27865A',
                borderRadius: 5,
              },
              {
                label: 'Assigned Staff',
                data: items.map((p) => p.assignedEmployees),
                backgroundColor: isDark ? '#D69A28' : '#D69A28',
                borderRadius: 5,
              },
              {
                label: 'Logged Actions',
                data: items.map((p) => p.activityCount),
                backgroundColor: isDark ? '#9BB1A7' : '#062B23',
                borderRadius: 5,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { labels: { color: textColor, boxWidth: 10, font: { size: 11 } } },
            },
            scales: {
              x: { ticks: { color: textColor, font: { size: 11 } }, grid: { display: false } },
              y: {
                beginAtZero: true,
                ticks: { color: textColor, precision: 0 },
                grid: { color: gridColor },
              },
            },
          },
        })
      );
    }

    if (loginTrendsRef.current) {
      const items = data.charts.loginActivityTrends;
      instances.push(
        new Chart(loginTrendsRef.current, {
          type: 'line',
          data: {
            labels: items.map((t) => t.day),
            datasets: [
              {
                label: 'Successful Logins',
                data: items.map((t) => t.successCount),
                borderColor: isDark ? '#E8C58C' : '#27865A',
                backgroundColor: isDark ? 'rgba(52,211,153,0.16)' : 'rgba(67,133,107,0.15)',
                fill: true,
                tension: 0.35,
              },
              {
                label: 'Failed / Blocked',
                data: items.map((t) => t.failedCount),
                borderColor: '#DC5555',
                backgroundColor: 'rgba(184,92,80,0.12)',
                fill: true,
                tension: 0.35,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { labels: { color: textColor, boxWidth: 10, font: { size: 11 } } },
            },
            scales: {
              x: { ticks: { color: textColor, font: { size: 11 } }, grid: { display: false } },
              y: {
                beginAtZero: true,
                ticks: { color: textColor, precision: 0 },
                grid: { color: gridColor },
              },
            },
          },
        })
      );
    }

    return () => {
      instances.forEach((c) => c.destroy());
    };
  }, [data, theme]);

  if (loading && !data) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from({ length: 9 }).map((_, idx) => (
          <div
            key={idx}
            className="h-24 rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] animate-pulse"
          />
        ))}
      </div>
    );
  }

  if (!data) return null;

  const kpiCards = [
    { label: 'Total Employees', value: data.kpis.totalEmployees, icon: <Users className="w-4 h-4" />, tone: 'text-[#062B23] dark:text-[#E8C58C]' },
    { label: 'Total Registered Users', value: data.kpis.totalRegisteredUsers, icon: <UserCog className="w-4 h-4" />, tone: 'text-[#B99A65] dark:text-[#E8C58C]' },
    { label: 'Active Users', value: data.kpis.activeUsers, icon: <UserCheck className="w-4 h-4" />, tone: 'text-[#27865A] dark:text-[#27865A]' },
    { label: 'Inactive Users', value: data.kpis.inactiveUsers, icon: <UserX className="w-4 h-4" />, tone: 'text-[#DC5555] dark:text-[#DC5555]' },
    { label: 'Total Administrators', value: data.kpis.totalAdministrators, icon: <ShieldCheck className="w-4 h-4" />, tone: 'text-[#062B23] dark:text-[#E8C58C]' },
    { label: 'Total Projects', value: data.kpis.totalProjects, icon: <Building2 className="w-4 h-4" />, tone: 'text-[#B99A65] dark:text-[#E8C58C]' },
    { label: 'Active Construction Sites', value: data.kpis.activeSites, icon: <HardHat className="w-4 h-4" />, tone: 'text-[#27865A] dark:text-[#27865A]' },
    { label: 'Pending Approvals', value: data.kpis.pendingApprovals, icon: <Clock className="w-4 h-4" />, tone: 'text-[#D69A28] dark:text-[#D69A28]' },
    { label: 'Recent System Activities', value: data.kpis.recentSystemActivitiesCount, icon: <Activity className="w-4 h-4" />, tone: 'text-[#062B23] dark:text-[#E8C58C]' },
  ];

  return (
    <div className="space-y-6">
      {/* 9 Overview KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {kpiCards.map((card) => (
          <div
            key={card.label}
            className="p-4 rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-between gap-3"
          >
            <div>
              <div className="text-xs font-medium text-[#718078] dark:text-[#9BB1A7]">
                {card.label}
              </div>
              <div className="mt-1 font-display text-2xl font-bold tabular-nums text-[#26352F] dark:text-[#F0ECE3]">
                {card.value}
              </div>
            </div>
            <div
              className={`w-10 h-10 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-center shrink-0 ${card.tone}`}
            >
              {card.icon}
            </div>
          </div>
        ))}
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="p-5 rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34]">
          <h2 className="font-display text-sm font-bold text-[#26352F] dark:text-[#F0ECE3]">
            User Activity Statistics
          </h2>
          <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mb-4">
            Distribution of tracked ERP operations by action category
          </p>
          <div className="h-60">
            <canvas ref={activityStatsRef} />
          </div>
        </section>

        <section className="p-5 rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34]">
          <h2 className="font-display text-sm font-bold text-[#26352F] dark:text-[#F0ECE3]">
            Department-wise Employee Distribution
          </h2>
          <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mb-4">
            Active personnel allocation across Indian operations &amp; HQ departments
          </p>
          <div className="h-60">
            <canvas ref={deptDistRef} />
          </div>
        </section>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="p-5 rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34]">
          <h2 className="font-display text-sm font-bold text-[#26352F] dark:text-[#F0ECE3]">
            Module Usage Statistics
          </h2>
          <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mb-4">
            Access and operational volume across SAMS ERP modules
          </p>
          <div className="h-64">
            <canvas ref={moduleUsageRef} />
          </div>
        </section>

        <section className="p-5 rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34]">
          <h2 className="font-display text-sm font-bold text-[#26352F] dark:text-[#F0ECE3]">
            Project Activity Overview
          </h2>
          <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mb-4">
            Physical progress %, assigned workforce, and recorded site activity per project
          </p>
          <div className="h-64">
            <canvas ref={projectActivityRef} />
          </div>
        </section>
      </div>

      {/* Chart 5 + Recent Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-5 p-5 rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34]">
          <h2 className="font-display text-sm font-bold text-[#26352F] dark:text-[#F0ECE3]">
            Login Activity Trends
          </h2>
          <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mb-4">
            Daily successful sign-ins vs failed or blocked authentication attempts
          </p>
          <div className="h-60">
            <canvas ref={loginTrendsRef} />
          </div>
        </section>

        <section className="lg:col-span-7 p-5 rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="font-display text-sm font-bold text-[#26352F] dark:text-[#F0ECE3]">
                Recent System Activities
              </h2>
              <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
                Live chronological feed of user logins, approvals, and system changes
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenActivities}
              className="text-xs font-semibold text-[#062B23] dark:text-[#E8C58C] hover:underline whitespace-nowrap cursor-pointer"
            >
              View Full Timeline
            </button>
          </div>

          <div className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34] overflow-y-auto max-h-64">
            {data.recentActivities.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#718078] dark:text-[#9BB1A7]">
                No user activity logged yet.
              </div>
            ) : (
              data.recentActivities.map((act) => (
                <div key={act.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3] truncate">
                      {act.userName}{' '}
                      <span className="font-mono font-normal text-[#B99A65] dark:text-[#E8C58C]">
                        @{act.username}
                      </span>
                    </div>
                    <div className="text-[#718078] dark:text-[#9BB1A7] mt-0.5">
                      {act.description}
                    </div>
                    <div className="text-[11px] text-[#B99A65] dark:text-[#E8C58C] mt-0.5">
                      {act.moduleName} · {act.actionType}
                      {act.projectName ? ` · ${act.projectName}` : ''}
                    </div>
                  </div>
                  <div className="text-right shrink-0 font-mono text-[11px] tabular-nums text-[#718078] dark:text-[#9BB1A7]">
                    <div>{new Date(act.createdAt).toLocaleDateString('en-IN')}</div>
                    <div>{new Date(act.createdAt).toLocaleTimeString('en-IN', { hour12: false })}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
