-- ============================================================================
-- Seed 01: Core Permissions, 15 ERP Modules, Built-in Roles & Super Admin Matrix
-- ============================================================================

INSERT IGNORE INTO permissions (id, action_key, label, description) VALUES
  ('PERM-VIEW',    'view',    'View',    'Read module screens and records'),
  ('PERM-CREATE',  'create',  'Create',  'Add new records and entries'),
  ('PERM-EDIT',    'edit',    'Edit',    'Modify existing records and specifications'),
  ('PERM-DELETE',  'delete',  'Delete',  'Remove or archive module records'),
  ('PERM-APPROVE', 'approve', 'Approve', 'Authorize bills, permits, NOCs & WIRs'),
  ('PERM-EXPORT',  'export',  'Export',  'Download CSV, PDF & statutory dossiers'),
  ('PERM-MANAGE',  'manage',  'Manage',  'Configure module workflows and rules');

INSERT IGNORE INTO modules (id, module_key, name, category, description, display_order, is_active) VALUES
  ('MOD-PMO',               'pmo',               'PMO',                            'OFFICE MANAGEMENT', 'Project controls, WBS phases, milestones, approvals, and executive planning', 1, 1),
  ('MOD-ESTIMATION',        'estimation',        'Estimation & Commercial',        'OFFICE MANAGEMENT', 'Master BOQ, tender bids, variation orders, and commercial contracts', 2, 1),
  ('MOD-PROCUREMENT',       'procurement',       'Procurement & Supply Chain',     'OFFICE MANAGEMENT', 'Material requisitions, purchase orders, GRN quarantine, vendors & assets', 3, 1),
  ('MOD-FINANCE',           'finance',           'Finance & Accounts',             'OFFICE MANAGEMENT', 'RA billing, Measurement Book, GST 18%, TDS 194C, HR payroll & P&L', 4, 1),
  ('MOD-SITE_OPERATIONS',   'site_operations',   'Site Operations',                'SITE MANAGEMENT',   'Daily Progress Reports (DPR), lookahead, equipment, JMR & site folders', 5, 1),
  ('MOD-ENGINEERING',       'engineering',       'Engineering & Technical',        'SITE MANAGEMENT',   'IFC drawings, RFIs, shop drawings, material submittals & 3D BIM', 6, 1),
  ('MOD-QAQC',              'qaqc',              'Quality Control (QA/QC)',        'SITE MANAGEMENT',   'Work Inspection Requests, Material Inspections, NCRs & IS 516 cube tests', 7, 1),
  ('MOD-HSE',               'hse',               'HSE (Health, Safety & Environment)', 'SITE MANAGEMENT', 'Permit to Work, toolbox talks, BOCW audits, HIRA & safety compliance', 8, 1),
  ('MOD-CRM_CLIENTS',       'crm_clients',       'Client Management',              'CRM',               'Tower inventory, unit bookings, buyer KYC, and handover registry', 9, 1),
  ('MOD-CRM_LEADS',         'crm_leads',         'Lead Management',                'CRM',               'Sales enquiries, channel partners, lead qualification & quotations', 10, 1),
  ('MOD-CRM_COMMUNICATION', 'crm_communication', 'Customer Communication',         'CRM',               'Demand notices, MahaRERA escrow updates & DLP ticket communication', 11, 1),
  ('MOD-CRM_FOLLOWUPS',     'crm_followups',     'Follow-ups',                     'CRM',               'Scheduled site visits, call reminders, payment & snag follow-ups', 12, 1),
  ('MOD-AI_TOOLS',          'ai_tools',          'AI-powered tools',               'AI TOOLS',          'Gemini construction risk assistant, contract auditor & 3D BIM synthesis', 13, 1),
  ('MOD-AI_CRM',            'ai_crm',            'AI CRM',                         'AI TOOLS',          'AI-assisted buyer conversion insights and escrow collection forecasting', 14, 1),
  ('MOD-AI_REPORTS',        'ai_reports',        'AI Reports',                     'AI TOOLS',          'Automated executive risk briefs, P&L cashflow forecasts & statutory checklists', 15, 1);

INSERT IGNORE INTO roles (id, name, slug, description, is_system, is_super_admin) VALUES
  ('ROLE-SUPER-ADMIN',     'Super Admin',         'super-admin',         'Complete SAMS Construction ERP authority across all modules, users, roles, and audit systems.', 1, 1),
  ('ROLE-ADMIN',           'Admin',               'admin',               'Administrative operator with module and operational permissions assigned by Super Admin.', 1, 0),
  ('ROLE-PROJECT-MGR',     'Project Manager',     'project-manager',     'Project-related oversight across PMO, Estimation, Site Management, Approvals, and AI Reports.', 1, 0),
  ('ROLE-SITE-MGR',        'Site Manager',        'site-manager',        'Assigned construction site execution authority across Site Operations, Engineering, QA/QC, and HSE.', 1, 0),
  ('ROLE-ENGINEER',        'Engineer',            'engineer',            'Engineering, technical drawings, QA/QC inspections, and HSE field compliance access.', 1, 0),
  ('ROLE-ACCOUNTANT',      'Accountant',          'accountant',          'Finance & Accounts, RA billing, GST/TDS compliance, and commercial export access.', 1, 0),
  ('ROLE-PROCUREMENT-MGR', 'Procurement Manager', 'procurement-manager', 'Procurement, purchase orders, GRN verification, vendor coordination, and BOQ tracking.', 1, 0),
  ('ROLE-EMPLOYEE',        'Employee',            'employee',            'Restricted baseline ERP access determined by role and individual user permissions.', 1, 0);

-- Automatically grant Super Admin full permissions across every module & action
INSERT IGNORE INTO role_permissions (id, role_id, module_id, permission_id, allowed)
SELECT CONCAT('RP-ROLE-SUPER-ADMIN-', m.module_key, '-', p.action_key),
       'ROLE-SUPER-ADMIN',
       m.id,
       p.id,
       1
FROM modules m
CROSS JOIN permissions p;
