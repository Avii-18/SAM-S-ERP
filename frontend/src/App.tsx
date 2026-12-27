import React, { useEffect, useState } from 'react';
import { motion, MotionConfig } from 'motion/react';
import { Lock } from 'lucide-react';
import { ERPProvider, useERP } from './context/ERPContext';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { Breadcrumbs } from './components/layout/Breadcrumbs';
import { GlobalSearchModal } from './components/layout/GlobalSearchModal';
import { NotificationsDrawer } from './components/layout/NotificationsDrawer';
import { StartupLoader } from './components/layout/StartupLoader';

import { ExecutiveDashboard } from './components/executive/ExecutiveDashboard';
import { Project3DIntelligenceWorkspace } from './components/bim3d/Project3DIntelligenceWorkspace';
import { PANRCMApprovalsWorkspace } from './components/office/PANRCMApprovalsWorkspace';
import { PMOWorkspace } from './components/office/PMOWorkspace';
import { EstimationCommercialWorkspace } from './components/office/EstimationCommercialWorkspace';
import { ProcurementWorkspace } from './components/office/ProcurementWorkspace';
import { FinanceAccountsWorkspace } from './components/office/FinanceAccountsWorkspace';
import { HRAdminWorkspace } from './components/office/HRAdminWorkspace';
import { ContractsWorkspace } from './components/office/ContractsWorkspace';
import { VendorSupplierWorkspace } from './components/office/VendorSupplierWorkspace';
import { DocumentManagementWorkspace } from './components/office/DocumentManagementWorkspace';
import { AssetManagementWorkspace } from './components/office/AssetManagementWorkspace';
import { ReportsAnalyticsWorkspace } from './components/office/ReportsAnalyticsWorkspace';
import { ImportHistory } from './pages/ImportHistory';
import { AdminUsersWorkspace } from './components/office/AdminUsersWorkspace';

import { SiteOperationsWorkspace } from './components/site/SiteOperationsWorkspace';
import { EngineeringTechnicalWorkspace } from './components/site/EngineeringTechnicalWorkspace';
import { QAQCWorkspace } from './components/site/QAQCWorkspace';
import { HSEWorkspace } from './components/site/HSEWorkspace';

import { CRMWorkspace } from './components/crm/CRMWorkspace';
import { AIToolsWorkspace } from './components/ai/AIToolsWorkspace';
import { ProfilePage } from './components/profile/ProfilePage';
import { AuthShowcasePortal } from './components/auth/AuthShowcasePortal';
import { SuperAdminPortal } from './components/superadmin/SuperAdminPortal';
import { SubmoduleId, CRMTabId } from './types/erp';
import {
  ROUTE_CHANGE_EVENT,
  getCurrentPathname,
  isSuperAdminRoute,
  navigateToPath,
} from './utils/navigation';

function getRequiredModuleKey(submodule: SubmoduleId, crmTab: CRMTabId): string | null {
  switch (submodule) {
    case 'executive-dashboard':
      return null;
    case 'approval-workspace':
    case 'office-pmo':
    case 'office-documents':
    case 'office-reports':
    case 'office-contracts':
    case 'office-imports':
      return 'pmo';
    case 'office-estimation':
      return 'estimation';
    case 'office-procurement':
    case 'office-vendors':
    case 'office-assets':
      return 'procurement';
    case 'office-finance':
    case 'office-hr':
      return 'finance';
    case '3d-intelligence':
    case 'site-engineering':
      return 'engineering';
    case 'site-operations':
    case 'project-location-map':
      return 'site_operations';
    case 'site-qaqc':
      return 'qaqc';
    case 'site-hse':
      return 'hse';
    case 'crm-workspace':
      if (crmTab === 'leads') return 'crm_leads';
      if (crmTab === 'collections' || crmTab === 'dlp') return 'crm_communication';
      return 'crm_clients';
    case 'ai-workspace':
      return 'ai_tools';
    default:
      return null;
  }
}

const ERPWorkspaceRouter: React.FC = () => {
  const { activeSubmodule, activeCrmTab, isModuleAccessible, navigateTo, authUser } = useERP();
  const requiredKey = getRequiredModuleKey(activeSubmodule, activeCrmTab);
  const isAdminOrSuperAdmin = Boolean(
    authUser &&
      (authUser.isSuperAdmin ||
        authUser.canonicalRole === 'SUPER_ADMIN' ||
        authUser.canonicalRole === 'ADMIN' ||
        authUser.roleId === 'ROLE-ADMIN')
  );

  if (
    (activeSubmodule === 'admin-users' && !isAdminOrSuperAdmin) ||
    (requiredKey && !isModuleAccessible(requiredKey))
  ) {
    return (
      <div className="max-w-lg mx-auto my-12 p-6 rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] text-center space-y-3">
        <div className="w-11 h-11 rounded-xl bg-[#DC5555]/10 border border-[#DC5555]/30 flex items-center justify-center mx-auto text-[#DC5555]">
          <Lock className="w-5 h-5" />
        </div>
        <h2 className="font-display text-lg font-bold text-[#26352F] dark:text-[#F0ECE3]">
          Module Access Restricted
        </h2>
        <p className="text-xs text-[#718078] dark:text-[#9BB1A7] leading-relaxed">
          Your assigned role or user permission policy does not currently allow access to this module. Contact your Super Administrator to update your module permissions.
        </p>
        <button
          type="button"
          onClick={() => navigateTo('executive', 'executive-dashboard')}
          className="px-4 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold hover:bg-[#0B382D] transition-colors cursor-pointer"
        >
          Return to Executive Dashboard
        </button>
      </div>
    );
  }

  const renderView = () => {
    switch (activeSubmodule) {
      case 'executive-dashboard':
        return <ExecutiveDashboard />;
      case '3d-intelligence':
        return <Project3DIntelligenceWorkspace />;
      case 'approval-workspace':
        return <PANRCMApprovalsWorkspace />;
      case 'office-pmo':
        return <PMOWorkspace />;
      case 'office-estimation':
        return <EstimationCommercialWorkspace />;
      case 'office-procurement':
        return <ProcurementWorkspace />;
      case 'office-finance':
        return <FinanceAccountsWorkspace />;
      case 'office-hr':
        return <HRAdminWorkspace />;
      case 'office-contracts':
        return <ContractsWorkspace />;
      case 'office-vendors':
        return <VendorSupplierWorkspace />;
      case 'office-documents':
        return <DocumentManagementWorkspace />;
      case 'office-assets':
        return <AssetManagementWorkspace />;
      case 'office-reports':
        return <ReportsAnalyticsWorkspace />;
      case 'office-imports':
        return <ImportHistory />;
      case 'admin-users':
        return <AdminUsersWorkspace />;

      case 'site-operations':
        return <SiteOperationsWorkspace />;
      case 'project-location-map':
        return <Project3DIntelligenceWorkspace initialViewMode="sitemap" />;
      case 'site-engineering':
        return <EngineeringTechnicalWorkspace />;
      case 'site-qaqc':
        return <QAQCWorkspace />;
      case 'site-hse':
        return <HSEWorkspace />;

      case 'crm-workspace':
        return <CRMWorkspace />;
      case 'ai-workspace':
        return <AIToolsWorkspace />;
      default:
        return <ExecutiveDashboard />;
    }
  };

  return (
    <motion.div
      key={activeSubmodule}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
    >
      {renderView()}
    </motion.div>
  );
};

const ERPShell: React.FC = () => {
  const { profileOpen, authUser, authChecked, theme, toggleTheme, loginSession } = useERP();

  if (!authChecked) {
    return null;
  }

  if (!authUser) {
    return (
      <AuthShowcasePortal
        theme={theme}
        onToggleTheme={toggleTheme}
        onAuthenticated={loginSession}
      />
    );
  }

  if (profileOpen) {
    return (
      <motion.div
        key="full-screen-profile"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="min-h-screen w-full"
      >
        <ProfilePage />
        <GlobalSearchModal />
        <NotificationsDrawer />
      </motion.div>
    );
  }

  return (
    <div className="min-h-screen flex bg-[#F4EEE4] dark:bg-[#061814] text-[#26352F] dark:text-[#F0ECE3]">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <Header />
        <Breadcrumbs />
        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">
          <ERPWorkspaceRouter />
        </main>
      </div>
      <GlobalSearchModal />
      <NotificationsDrawer />
    </div>
  );
};

const SuperAdminRouteHost: React.FC = () => {
  const { authUser, authChecked, theme, toggleTheme } = useERP();
  const isAuthorizedSuperAdmin = Boolean(
    authUser && (authUser.isSuperAdmin || authUser.canonicalRole === 'SUPER_ADMIN')
  );

  useEffect(() => {
    if (authChecked && authUser && !isAuthorizedSuperAdmin) {
      navigateToPath('/');
    }
  }, [authChecked, authUser, isAuthorizedSuperAdmin]);

  if (!authChecked) {
    return null;
  }

  if (authUser && !isAuthorizedSuperAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4EEE4] dark:bg-[#061814] p-6">
        <div className="max-w-md w-full p-6 rounded-xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] text-center space-y-3">
          <div className="w-11 h-11 rounded-xl bg-[#DC5555]/10 border border-[#DC5555]/30 flex items-center justify-center mx-auto text-[#DC5555]">
            <Lock className="w-5 h-5" />
          </div>
          <h2 className="font-display text-lg font-bold text-[#26352F] dark:text-[#F0ECE3]">
            Super Admin Access Restricted
          </h2>
          <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
            Your account does not have SUPER_ADMIN privileges. Redirecting you to the Main ERP Dashboard...
          </p>
        </div>
      </div>
    );
  }

  return <SuperAdminPortal theme={theme} onToggleTheme={toggleTheme} />;
};

const STARTUP_MIN_MS = 1900;

const StartupGate: React.FC<{ isSuperAdmin: boolean; children: React.ReactNode }> = ({
  isSuperAdmin,
  children,
}) => {
  const { authChecked } = useERP();
  const [minElapsed, setMinElapsed] = useState(false);
  const [progress, setProgress] = useState(0.22);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const t1 = window.setTimeout(() => setProgress((p) => Math.max(p, 0.52)), 320);
    const t2 = window.setTimeout(() => setProgress((p) => Math.max(p, 0.78)), 950);
    const tMin = window.setTimeout(() => setMinElapsed(true), STARTUP_MIN_MS);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(tMin);
    };
  }, []);

  useEffect(() => {
    if (authChecked) {
      setProgress((p) => Math.max(p, 0.92));
    }
  }, [authChecked]);

  useEffect(() => {
    if (authChecked && minElapsed && !dismissed) {
      setProgress(1);
      const tExit = window.setTimeout(() => setDismissed(true), 220);
      return () => window.clearTimeout(tExit);
    }
  }, [authChecked, minElapsed, dismissed]);

  const statusLabel = authChecked
    ? minElapsed
      ? 'Ready'
      : 'Loading workspace'
    : isSuperAdmin
    ? 'Verifying super admin access'
    : 'Checking session';

  return (
    <>
      {children}
      <StartupLoader visible={!dismissed} progress={progress} statusLabel={statusLabel} />
    </>
  );
};

export function App() {
  const [pathname, setPathname] = useState<string>(() => getCurrentPathname());
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState<boolean>(false);

  useEffect(() => {
    const syncPath = () => setPathname(getCurrentPathname());
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('popstate', syncPath);
    window.addEventListener(ROUTE_CHANGE_EVENT, syncPath);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => {
      window.removeEventListener('popstate', syncPath);
      window.removeEventListener(ROUTE_CHANGE_EVENT, syncPath);
      window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
    };
  }, []);

  const onSuperAdmin = isSuperAdminRoute(pathname);

  return (
    <MotionConfig reducedMotion="user">
      <ERPProvider>
        <StartupGate isSuperAdmin={onSuperAdmin}>
          {mapsQuotaExceeded && (
            <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
              <span>
                Google Maps Platform quota reached. If you are the app owner, visit{' '}
                <a
                  href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline font-semibold text-amber-950 hover:text-amber-800"
                >
                  maps developer site
                </a>{' '}
                for instructions to update your account.
              </span>
            </div>
          )}
          {onSuperAdmin ? <SuperAdminRouteHost /> : <ERPShell />}
        </StartupGate>
      </ERPProvider>
    </MotionConfig>
  );
}

export default App;
