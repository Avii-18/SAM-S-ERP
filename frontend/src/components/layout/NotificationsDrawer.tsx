import React from 'react';
import { X, AlertTriangle, ShieldAlert, Info, CheckCheck } from 'lucide-react';
import { useERP } from '../../context/ERPContext';

export const NotificationsDrawer: React.FC = () => {
  const {
    notificationsOpen,
    setNotificationsOpen,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    setActiveProjectId,
    navigateTo,
  } = useERP();

  if (!notificationsOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white dark:bg-[#0D2620] h-full border-l border-[#E8DFD2] dark:border-[#1C3D34] shadow-2xl flex flex-col">
        <div className="px-5 py-4 border-b border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3]">
              Statutory & Site Alerts
            </h2>
            <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
              MahaRERA, BOCW, Lab Result & HSE
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={markAllNotificationsRead}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-[#27865A] hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Mark All Read</span>
            </button>
            <button
              onClick={() => setNotificationsOpen(false)}
              className="p-1.5 rounded-md text-[#718078] hover:bg-[#F8F5EF] dark:hover:bg-[#133A2F]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {notifications.map((n) => {
            const icon =
              n.severity === 'critical' ? (
                <ShieldAlert className="w-4 h-4 text-[#DC5555] shrink-0" />
              ) : n.severity === 'warning' ? (
                <AlertTriangle className="w-4 h-4 text-[#D69A28] shrink-0" />
              ) : (
                <Info className="w-4 h-4 text-[#27865A] shrink-0" />
              );

            return (
              <div
                key={n.id}
                onClick={() => {
                  markNotificationRead(n.id);
                  setActiveProjectId(n.projectId);
                  if (n.category === 'Lab Result') {
                    navigateTo('office', 'office-procurement');
                  } else if (n.category === 'MahaRERA') {
                    navigateTo('crm', 'crm-workspace', 'collections');
                  } else {
                    navigateTo('site', 'site-hse');
                  }
                  setNotificationsOpen(false);
                }}
                className={`p-3.5 rounded-xl border cursor-pointer transition-colors ${
                  n.read
                    ? 'bg-[#F8F5EF] dark:bg-[#0D2620] border-[#E8DFD2] dark:border-[#1C3D34] opacity-75'
                    : 'bg-white dark:bg-[#133A2F] border-[#B99A65] dark:border-[#B99A65]'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <div className="mt-0.5">{icon}</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#B99A65] dark:text-[#E8C58C]">
                        {n.category}
                      </span>
                      <span className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                        {n.timestamp}
                      </span>
                    </div>
                    <h4 className="text-sm font-semibold text-[#26352F] dark:text-[#F0ECE3] mt-0.5">
                      {n.title}
                    </h4>
                    <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-1 leading-relaxed">
                      {n.message}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
