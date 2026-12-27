import React from 'react';
import { ChevronRight, Home } from 'lucide-react';
import { useERP } from '../../context/ERPContext';

const SUBMODULE_LABELS: Record<string, { division: string; title: string }> = {
  'executive-dashboard': { division: 'Executive Dashboard', title: 'Director Command & Site Simulation' },
  '3d-intelligence': { division: '3D Project Intelligence', title: 'BIM Visualization, Progress Monitoring & SAMS AI' },
  'approval-workspace': { division: 'Approval & NOC (PANRCM)', title: 'Statutory Approvals, Rule Engine & Compliance' },
  'office-pmo': { division: 'Office Management', title: 'PMO, EVM & Schedule Controls' },
  'office-estimation': { division: 'Office Management', title: 'Estimation, BOQ & RA Billing' },
  'office-procurement': { division: 'Office Management', title: 'Procurement, GRN & Subcontracts' },
  'office-finance': { division: 'Office Management', title: 'Finance, Measurement Book & GST' },
  'office-hr': { division: 'Office Management', title: 'HR, Payroll & Labour Camp' },
  'office-contracts': { division: 'Office Management', title: 'Contracts & Commercial Claims' },
  'office-vendors': { division: 'Office Management', title: 'Vendor & GSTIN Directory' },
  'office-documents': { division: 'Office Management', title: 'Documents, IFC & Statutory NOCs' },
  'office-assets': { division: 'Office Management', title: 'Plant, Cranes & Fleet Assets' },
  'office-reports': { division: 'Office Management', title: 'Portfolio P&L & Cashflow Reports' },
  'office-imports': { division: 'Office Management', title: 'Excel / CSV Import Hub & Audit History' },
  'site-operations': { division: 'Site Management', title: 'Site Operations' },
  'project-location-map': { division: 'Site Management', title: 'Project Location & Live GPS Tracking' },
  'site-engineering': { division: 'Site Management', title: 'Engineering & Technical' },
  'site-qaqc': { division: 'Site Management', title: 'Quality Control (QAQC)' },
  'site-hse': { division: 'Site Management', title: 'HSE (Health, Safety, Envt)' },
  'crm-workspace': { division: 'Real Estate CRM', title: 'Sales, Tower Inventory & MahaRERA Collections' },
  'ai-workspace': { division: 'AI Intelligence', title: 'PMO Risk, Smart Analytics & Contract Audit' },
  'admin-users': { division: 'Administration', title: 'Employee IDs & Password Control' },
};

export const Breadcrumbs: React.FC = () => {
  const { activeSubmodule, activeProject } = useERP();
  const info = SUBMODULE_LABELS[activeSubmodule] || {
    division: 'Office Management',
    title: 'Workspace',
  };

  return (
    <div className="bg-[#F4EEE4] dark:bg-[#061814] border-b border-[#E8DFD2] dark:border-[#1C3D34] px-4 lg:px-6 py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
      <div className="flex items-center gap-1.5 text-[#718078] dark:text-[#9BB1A7] min-w-0">
        <Home className="w-3.5 h-3.5 text-[#B99A65] shrink-0" />
        <span className="font-medium text-[#718078] dark:text-[#E8C58C] whitespace-nowrap">
          {info.division}
        </span>
        <ChevronRight className="w-3.5 h-3.5 shrink-0" />
        <span className="font-semibold text-[#062B23] dark:text-[#F0ECE3] truncate">
          {info.title}
        </span>
        <span className="hidden sm:inline text-[#B99A65] mx-1">·</span>
        <span className="hidden sm:inline font-mono text-[11px] text-[#718078] dark:text-[#9BB1A7] truncate">
          {activeProject.code}
        </span>
      </div>
    </div>
  );
};
