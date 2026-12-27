import React, { useState } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';
import {
  LayoutDashboard,
  GanttChart,
  Calculator,
  ShoppingCart,
  Landmark,
  Users,
  Scale,
  Building2,
  FolderKanban,
  Truck,
  BarChart3,
  HardHat,
  DraftingCompass,
  ShieldCheck,
  Flame,
  Sparkles,
  ChevronDown,
  ChevronRight,
  RotateCcw,
  BriefcaseBusiness,
  Building,
  BrainCircuit,
  PieChart,
  UserPlus,
  Grid3X3,
  ReceiptIndianRupee,
  FileSignature,
  IndianRupee,
  KeyRound,
  Wrench,
  FileCheck2,
  Sliders,
  ListChecks,
  Kanban,
  Receipt,
  MapPin,
  FileSpreadsheet,
  GitBranch,
  ScanLine,
  Image as ImageIcon,
  UploadCloud,
  CalendarCheck,
  FileBarChart,
  UserCog,
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { DivisionId, SubmoduleId, CRMTabId, PANRCMTabId, AITabId } from '../../types/erp';
import { ERP_ASSETS } from '../../assets/images';

interface NavItem {
  id: SubmoduleId;
  label: string;
  icon: React.ReactNode;
  moduleKey: string;
  crmTab?: CRMTabId;
}

const OFFICE_ITEMS: NavItem[] = [
  { id: 'office-pmo', label: 'PMO & Controls', icon: <GanttChart className="w-4 h-4" />, moduleKey: 'pmo' },
  { id: 'office-estimation', label: 'Estimation & BOQ', icon: <Calculator className="w-4 h-4" />, moduleKey: 'estimation' },
  { id: 'office-procurement', label: 'Procurement & GRN', icon: <ShoppingCart className="w-4 h-4" />, moduleKey: 'procurement' },
  { id: 'office-finance', label: 'Finance, MB & GST', icon: <Landmark className="w-4 h-4" />, moduleKey: 'finance' },
  { id: 'office-hr', label: 'HR, Camp & Payroll', icon: <Users className="w-4 h-4" />, moduleKey: 'finance' },
  { id: 'office-contracts', label: 'Contracts & Claims', icon: <Scale className="w-4 h-4" />, moduleKey: 'pmo' },
  { id: 'office-vendors', label: 'Vendor Directory', icon: <Building2 className="w-4 h-4" />, moduleKey: 'procurement' },
  { id: 'office-documents', label: 'Documents & NOCs', icon: <FolderKanban className="w-4 h-4" />, moduleKey: 'pmo' },
  { id: 'office-assets', label: 'Plant & Assets', icon: <Truck className="w-4 h-4" />, moduleKey: 'procurement' },
  { id: 'office-reports', label: 'P&L & Cashflow', icon: <BarChart3 className="w-4 h-4" />, moduleKey: 'pmo' },
  { id: 'office-imports', label: 'Excel / CSV Import Hub', icon: <UploadCloud className="w-4 h-4" />, moduleKey: 'pmo' },
];

const SITE_ITEMS: NavItem[] = [
  { id: 'site-operations', label: 'Site Operations', icon: <HardHat className="w-4 h-4" />, moduleKey: 'site_operations' },
  { id: 'project-location-map', label: 'Project Location & GPS', icon: <MapPin className="w-4 h-4" />, moduleKey: 'site_operations' },
  { id: 'site-engineering', label: 'Engineering & Technical', icon: <DraftingCompass className="w-4 h-4" />, moduleKey: 'engineering' },
  { id: 'site-qaqc', label: 'Quality Control (QAQC)', icon: <ShieldCheck className="w-4 h-4" />, moduleKey: 'qaqc' },
  { id: 'site-hse', label: 'HSE (Health, Safety, Envt)', icon: <Flame className="w-4 h-4" />, moduleKey: 'hse' },
];

const CRM_QUICK_TABS: Array<{ tab: CRMTabId; label: string; icon: React.ReactNode; moduleKey: string }> = [
  { tab: 'dashboard', label: 'Executive Dashboard', icon: <PieChart className="w-4 h-4" />, moduleKey: 'crm_clients' },
  { tab: 'leads', label: 'Pre-Sales & Leads', icon: <UserPlus className="w-4 h-4" />, moduleKey: 'crm_leads' },
  { tab: 'followups', label: 'Follow-ups & Site Visits', icon: <CalendarCheck className="w-4 h-4" />, moduleKey: 'crm_leads' },
  { tab: 'matrix', label: 'Unit Inventory Grid', icon: <Grid3X3 className="w-4 h-4" />, moduleKey: 'crm_clients' },
  { tab: 'quotations', label: 'Cost Sheets & Quotes', icon: <ReceiptIndianRupee className="w-4 h-4" />, moduleKey: 'crm_clients' },
  { tab: 'bookings', label: 'Bookings & AFS (Sec 13)', icon: <FileSignature className="w-4 h-4" />, moduleKey: 'crm_clients' },
  { tab: 'loans', label: 'Home Loans & Bank NOC', icon: <Landmark className="w-4 h-4" />, moduleKey: 'crm_clients' },
  { tab: 'kyc', label: 'Customers 360° (PAN/KYC)', icon: <Users className="w-4 h-4" />, moduleKey: 'crm_clients' },
  { tab: 'collections', label: 'Collections & Escrow (₹)', icon: <IndianRupee className="w-4 h-4" />, moduleKey: 'crm_communication' },
  { tab: 'handover', label: 'BMC OC & Possession', icon: <KeyRound className="w-4 h-4" />, moduleKey: 'crm_clients' },
  { tab: 'dlp', label: 'Snags & DLP (5-Yr RERA)', icon: <Wrench className="w-4 h-4" />, moduleKey: 'crm_communication' },
  { tab: 'projects', label: 'Projects & RERA Rates', icon: <Sliders className="w-4 h-4" />, moduleKey: 'crm_clients' },
  { tab: 'mis', label: 'MIS & Statutory Reports', icon: <FileBarChart className="w-4 h-4" />, moduleKey: 'crm_clients' },
];

const APPROVAL_ITEMS: Array<{ tab: PANRCMTabId; label: string; icon: React.ReactNode }> = [
  { tab: 'dashboard', label: 'Approvals Dashboard', icon: <ShieldCheck className="w-4 h-4" /> },
  { tab: 'config', label: 'Rule Engine & Rules', icon: <Sliders className="w-4 h-4" /> },
  { tab: 'register', label: 'Master Register (47)', icon: <ListChecks className="w-4 h-4" /> },
  { tab: 'kanban', label: 'Approval Stages', icon: <Kanban className="w-4 h-4" /> },
  { tab: 'ai', label: 'AI Compliance Risk', icon: <Sparkles className="w-4 h-4" /> },
  { tab: 'ledger', label: 'Fee & Expiry Ledger', icon: <Receipt className="w-4 h-4" /> },
];

const AI_TOOL_ITEMS: Array<{ tab: AITabId; label: string; icon: React.ReactNode }> = [
  { tab: 'analytics', label: 'PMO Risk & Contract AI', icon: <Sparkles className="w-4 h-4" /> },
  { tab: 'drawing-boq', label: 'Drawing & BOQ AI', icon: <FileSpreadsheet className="w-4 h-4" /> },
  { tab: 'boq-wbs', label: 'BOQ to WBS Planner', icon: <GitBranch className="w-4 h-4" /> },
  { tab: 'scanner', label: 'Document Scanner', icon: <ScanLine className="w-4 h-4" /> },
  { tab: 'image-converter', label: 'Image Converter', icon: <ImageIcon className="w-4 h-4" /> },
];

function describeLogoArc(
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number
): string {
  const rad = (deg: number) => ((deg - 90) * Math.PI) / 180;
  const x1 = cx + radius * Math.cos(rad(endAngle));
  const y1 = cy + radius * Math.sin(rad(endAngle));
  const x2 = cx + radius * Math.cos(rad(startAngle));
  const y2 = cy + radius * Math.sin(rad(startAngle));
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 0 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

const LOGO_ARCS: Array<{ r: number; start: number; end: number; width: number; opacity: number }> = [
  // Outer ring (r=27)
  { r: 27, start: 195, end: 238, width: 2.1, opacity: 0.95 },
  { r: 27, start: 250, end: 294, width: 2.1, opacity: 1 },
  { r: 27, start: 306, end: 350, width: 2.1, opacity: 0.95 },
  { r: 27, start: 4, end: 36, width: 1.9, opacity: 0.65 },
  { r: 27, start: 152, end: 183, width: 1.9, opacity: 0.65 },
  // Ring 2 (r=22.5)
  { r: 22.5, start: 162, end: 215, width: 2.1, opacity: 0.85 },
  { r: 22.5, start: 228, end: 302, width: 2.2, opacity: 1 },
  { r: 22.5, start: 316, end: 374, width: 2.1, opacity: 0.85 },
  // Ring 3 (r=18)
  { r: 18, start: 148, end: 204, width: 2.1, opacity: 0.78 },
  { r: 18, start: 218, end: 278, width: 2.2, opacity: 1 },
  { r: 18, start: 292, end: 356, width: 2.1, opacity: 0.9 },
  // Ring 4 (r=13.5)
  { r: 13.5, start: 170, end: 252, width: 2.1, opacity: 0.95 },
  { r: 13.5, start: 268, end: 344, width: 2.1, opacity: 0.9 },
  // Inner rings (r=9, r=5)
  { r: 9, start: 188, end: 325, width: 2.0, opacity: 0.95 },
  { r: 5, start: 205, end: 315, width: 1.9, opacity: 0.85 },
];

export const Sidebar: React.FC = () => {
  const {
    sidebarOpen,
    setSidebarOpen,
    activeSubmodule,
    activeCrmTab,
    activeApprovalTab,
    activeAiTab,
    navigateTo,
    resetDemoData,
    isModuleAccessible,
    authUser,
  } = useERP();

  const isAdminOrSuperAdmin = Boolean(
    authUser &&
      (authUser.isSuperAdmin ||
        authUser.canonicalRole === 'SUPER_ADMIN' ||
        authUser.canonicalRole === 'ADMIN' ||
        authUser.roleId === 'ROLE-ADMIN')
  );

  const [expanded, setExpanded] = useState<Record<DivisionId, boolean>>({
    executive: true,
    office: true,
    site: true,
    crm: true,
    ai: true,
    approval: true,
  });

  const toggleGroup = (id: DivisionId) => {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  if (!sidebarOpen) return null;

  const visibleOfficeItems = OFFICE_ITEMS.filter((item) => isModuleAccessible(item.moduleKey));
  const visibleSiteItems = SITE_ITEMS.filter((item) => isModuleAccessible(item.moduleKey));
  const visibleCrmItems = CRM_QUICK_TABS.filter((item) => isModuleAccessible(item.moduleKey));
  const showApprovals = isModuleAccessible('pmo');
  const showAiTools = isModuleAccessible('ai_tools') || isModuleAccessible('ai_reports');

  const handleNavClick = (fn: () => void) => {
    fn();
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setSidebarOpen(false);
    }
  };

  const renderDivisionHeader = (
    id: DivisionId,
    title: string,
    emblem: React.ReactNode
  ) => {
    const isOpen = expanded[id];
    return (
      <button
        onClick={() => toggleGroup(id)}
        className="group w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[11px] font-semibold tracking-wider text-[#E8C58C] hover:text-white hover:bg-white/[0.06] transition-all duration-200"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-6 h-6 rounded-md bg-[#0B382D] border border-[#B99A65]/40 flex items-center justify-center text-[#E8C58C] group-hover:border-[#E8C58C] group-hover:scale-105 transition-transform duration-200 shrink-0">
            {emblem}
          </span>
          <span className="truncate">{title}</span>
        </div>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[#A3B8AE] transition-transform duration-200 shrink-0 ${
            isOpen ? 'rotate-0' : '-rotate-90'
          }`}
        />
      </button>
    );
  };

  const renderModuleButton = (
    key: string,
    label: string,
    icon: React.ReactNode,
    isActive: boolean,
    onClick: () => void
  ) => (
    <motion.button
      key={key}
      onClick={() => handleNavClick(onClick)}
      whileHover={{ x: 3 }}
      whileTap={{ scale: 0.985 }}
      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
      className={`group relative w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-[13px] transition-colors duration-150 whitespace-nowrap border ${
        isActive
          ? 'text-white font-semibold border-[#B99A65]/55'
          : 'text-[#DCE5E0] hover:text-white hover:bg-white/[0.06] border-transparent hover:border-[#B99A65]/30'
      }`}
    >
      {isActive && (
        <motion.span
          layoutId="sidebarActiveHighlight"
          transition={{ type: 'spring', stiffness: 380, damping: 32 }}
          className="absolute inset-0 rounded-lg bg-white/[0.11] border border-[#B99A65]/50 shadow-xs -z-0"
        />
      )}

      <span className="relative z-10 flex items-center gap-2.5 min-w-0">
        <span
          className={`transition-transform duration-200 shrink-0 ${
            isActive
              ? 'text-[#E8C58C] scale-105'
              : 'text-[#A3B8AE] group-hover:text-[#E8C58C] group-hover:scale-110'
          }`}
        >
          {icon}
        </span>
        <span className="truncate">{label}</span>
      </span>

      <ChevronRight
        className={`relative z-10 w-3.5 h-3.5 shrink-0 transition-all duration-200 ${
          isActive
            ? 'opacity-100 translate-x-0 text-[#E8C58C]'
            : 'opacity-0 -translate-x-1 group-hover:opacity-80 group-hover:translate-x-0 text-[#B99A65]'
        }`}
      />
    </motion.button>
  );

  return (
    <MotionConfig reducedMotion="user">
      {/* Mobile backdrop */}
      <div
        onClick={() => setSidebarOpen(false)}
        className="fixed inset-0 z-40 bg-[#062B23]/55 backdrop-blur-xs lg:hidden"
        aria-hidden="true"
      />
      <aside
        className="fixed inset-y-0 left-0 z-50 lg:sticky lg:z-auto w-[272px] shrink-0 h-screen top-0 flex flex-col text-[#F0ECE3] border-r border-[#1C3D34] select-none overflow-hidden shadow-2xl lg:shadow-none"
        style={{
          background: 'linear-gradient(180deg, #062B23 0%, #0B382D 58%, #041A15 100%)',
        }}
      >
        {/* Subtle bottom construction silhouette matching official visual theme */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-56 opacity-20 mix-blend-luminosity"
          style={{
            WebkitMaskImage: 'linear-gradient(to top, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0) 100%)',
            maskImage: 'linear-gradient(to top, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0) 100%)',
          }}
        >
          <img
            src={ERP_ASSETS.towerCraneSite}
            alt=""
            className="w-full h-full object-cover object-bottom"
          />
        </div>

        {/* Brand Showcase with User's SAM Construction ERP Logo */}
        <div className="relative z-10 px-4 pt-4 pb-3.5 border-b border-white/10 shrink-0">
          <motion.button
            onClick={() => handleNavClick(() => navigateTo('executive', 'executive-dashboard'))}
            whileHover={{ y: -1, scale: 1.01 }}
            whileTap={{ scale: 0.99 }}
            transition={{ duration: 0.18 }}
            className="w-full text-left group focus:outline-none"
          >
            <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-[#1C2120] via-[#131917] to-[#0A110F] px-3 py-2 border border-[#2C4B42] shadow-md group-hover:border-[#34D399]/70 group-hover:shadow-lg transition-all duration-200">
              <svg
                viewBox="0 0 248 64"
                className="w-full h-auto block transition-transform duration-200 group-hover:scale-[1.015]"
                role="img"
                aria-label="SAM'S Solution Integrates & Empowers"
              >
                <defs>
                  <radialGradient id="samsArcGlow" gradientUnits="userSpaceOnUse" cx="38" cy="32" r="34">
                    <stop offset="0%" stopColor="#22C55E" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#22C55E" stopOpacity="0" />
                  </radialGradient>
                  <linearGradient id="samsArcStroke" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#4ADE80" />
                    <stop offset="55%" stopColor="#22C55E" />
                    <stop offset="100%" stopColor="#10B981" />
                  </linearGradient>
                </defs>

                <circle cx="38" cy="32" r="34" fill="url(#samsArcGlow)" />

                <g fill="none" stroke="url(#samsArcStroke)" strokeLinecap="round">
                  {LOGO_ARCS.map((arc, idx) => (
                    <path
                      key={idx}
                      d={describeLogoArc(38, 32, arc.r, arc.start, arc.end)}
                      strokeWidth={arc.width}
                      strokeOpacity={arc.opacity}
                    />
                  ))}
                </g>

                <g transform="translate(51, 35) skewX(-7) translate(-51, -35)">
                  <text
                    x="51"
                    y="35"
                    textLength="183"
                    lengthAdjust="spacing"
                    fill="#FFFFFF"
                    stroke="#131917"
                    strokeWidth="4.2"
                    strokeLinejoin="round"
                    style={{ paintOrder: 'stroke' }}
                    fontFamily="'Plus Jakarta Sans', 'DM Sans', sans-serif"
                    fontSize="16.5"
                    fontWeight="800"
                    letterSpacing="0.8"
                  >
                    SAM&apos;S SOLUTION
                  </text>
                  <text
                    x="51"
                    y="47.5"
                    textLength="181"
                    lengthAdjust="spacing"
                    fill="#34D399"
                    fontFamily="'Plus Jakarta Sans', 'DM Sans', sans-serif"
                    fontSize="7.4"
                    fontWeight="700"
                    letterSpacing="1.6"
                  >
                    INTEGRATES &amp; EMPOWERS
                  </text>
                </g>
              </svg>
            </div>
          </motion.button>
        </div>

        {/* Scrollable Navigation Tree */}
        <nav className="relative z-10 flex-1 overflow-y-auto px-3 py-3 space-y-4">
          {/* 0. EXECUTIVE DASHBOARD (TOP-LEVEL MODULE) */}
          <div className="space-y-1">
            {renderModuleButton(
              'executive-dashboard',
              'Executive Dashboard',
              <LayoutDashboard className="w-4 h-4" />,
              activeSubmodule === 'executive-dashboard',
              () => navigateTo('executive', 'executive-dashboard')
            )}
            {isAdminOrSuperAdmin &&
              renderModuleButton(
                'admin-users',
                'Employee IDs & Passwords',
                <UserCog className="w-4 h-4" />,
                activeSubmodule === 'admin-users',
                () => navigateTo('office', 'admin-users')
              )}
          </div>

          {/* 1. APPROVAL & NOC (PANRCM) */}
          {showApprovals && (
            <div>
              {renderDivisionHeader(
                'approval',
                'Approval & NOC',
                <FileCheck2 className="w-3.5 h-3.5" />
              )}
              <AnimatePresence initial={false}>
                {expanded.approval && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="mt-1.5 ml-3 pl-3 border-l border-[#1C3D34] space-y-0.5"
                  >
                    {APPROVAL_ITEMS.map((item) =>
                      renderModuleButton(
                        `approval-${item.tab}`,
                        item.label,
                        item.icon,
                        activeSubmodule === 'approval-workspace' && activeApprovalTab === item.tab,
                        () => navigateTo('approval', 'approval-workspace', undefined, item.tab)
                      )
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* 2. OFFICE MANAGEMENT */}
          {visibleOfficeItems.length > 0 && (
            <div>
              {renderDivisionHeader(
                'office',
                'Office Management',
                <BriefcaseBusiness className="w-3.5 h-3.5" />
              )}
              <AnimatePresence initial={false}>
                {expanded.office && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="mt-1.5 ml-3 pl-3 border-l border-[#1C3D34] space-y-0.5"
                  >
                    {visibleOfficeItems.map((item) =>
                      renderModuleButton(
                        item.id,
                        item.label,
                        item.icon,
                        activeSubmodule === item.id,
                        () => navigateTo('office', item.id)
                      )
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* 3. SITE MANAGEMENT */}
          {visibleSiteItems.length > 0 && (
            <div>
              {renderDivisionHeader(
                'site',
                'Site Management',
                <HardHat className="w-3.5 h-3.5" />
              )}
              <AnimatePresence initial={false}>
                {expanded.site && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="mt-1.5 ml-3 pl-3 border-l border-[#1C3D34] space-y-0.5"
                  >
                    {visibleSiteItems.map((item) =>
                      renderModuleButton(
                        item.id,
                        item.label,
                        item.icon,
                        activeSubmodule === item.id,
                        () => navigateTo('site', item.id)
                      )
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* 4. REAL ESTATE CRM */}
          {visibleCrmItems.length > 0 && (
            <div>
              {renderDivisionHeader(
                'crm',
                'Real Estate CRM',
                <Building className="w-3.5 h-3.5" />
              )}
              <AnimatePresence initial={false}>
                {expanded.crm && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="mt-1.5 ml-3 pl-3 border-l border-[#1C3D34] space-y-0.5"
                  >
                    {visibleCrmItems.map((item) =>
                      renderModuleButton(
                        item.tab,
                        item.label,
                        item.icon,
                        activeSubmodule === 'crm-workspace' && activeCrmTab === item.tab,
                        () => navigateTo('crm', 'crm-workspace', item.tab)
                      )
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* 5. AI TOOLS */}
          {showAiTools && (
            <div>
              {renderDivisionHeader(
                'ai',
                'AI Tools',
                <BrainCircuit className="w-3.5 h-3.5" />
              )}
              <AnimatePresence initial={false}>
                {expanded.ai && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="mt-1.5 ml-3 pl-3 border-l border-[#1C3D34] space-y-0.5"
                  >
                    {AI_TOOL_ITEMS.map((item) => {
                      const isAiTabActive =
                        activeSubmodule === 'ai-workspace' &&
                        (item.tab === 'analytics'
                          ? ['analytics', 'risk', 'assistant', 'contract'].includes(activeAiTab)
                          : activeAiTab === item.tab);
                      return renderModuleButton(
                        `ai-${item.tab}`,
                        item.label,
                        item.icon,
                        isAiTabActive,
                        () => navigateTo('ai', 'ai-workspace', undefined, undefined, item.tab)
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </nav>

        {/* Bottom Workspace Utility */}
        <div className="relative z-10 px-4 py-3 border-t border-white/10 bg-[#041A15]/75 backdrop-blur-xs">
          <div className="flex items-center justify-between text-xs text-[#A3B8AE]">
            <span className="truncate">Mumbai HQ · FY 2026-27</span>
            <button
              onClick={resetDemoData}
              title="Reset ERP Data to Initial Seed"
              className="group flex items-center gap-1 text-[#E8C58C] hover:text-white transition-colors shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 transition-transform duration-300 group-hover:-rotate-90" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </aside>
    </MotionConfig>
  );
};

