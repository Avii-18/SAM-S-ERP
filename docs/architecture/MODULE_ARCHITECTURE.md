# SAM'S Construction ERP — Complete Module Architecture

> **Source Basis**: Derived from `frontend/src/App.tsx`, `frontend/src/components/*`, `frontend/src/context/ERPContext.tsx`, `backend/src/routes/*`, `backend/src/modules/*`, `backend/src/config/constants.ts`, and `backend/src/services/importConfigRegistry.ts`.

---

## Cross-Module Dependency Matrix

```mermaid
flowchart TB
    Admin["Admin & RBAC<br/>(SuperAdminPortal)"] -->|governs permissions & users| Auth["Auth & Sessions"]
    Project["Project Management Hub<br/>(projects.id)"] -->|scopes all records| PMO["PMO & Approvals"]
    Project --> Est["Estimation & BOQ"]
    Project --> Proc["Procurement & Inventory"]
    Project --> Fin["Finance & HR"]
    Project --> Site["Site Ops, QA/QC & HSE"]
    Project --> EngBIM["Engineering & 3D BIM"]
    Project --> CRM["Real Estate CRM"]

    Est -->|"BOQ codes & rates"| Proc
    Est -->|"BOQ -> WBS"| PMO
    Site -->|"DPR -> Building/Floor %"| EngBIM
    Site -->|"MR creation"| Proc
    Proc -->|"PO -> Approvals"| PMO
    Proc -->|"GRN / Stock"| Site
    Proc -->|"PO / Vendor -> Bills"| Fin
    Fin -->|"Expenses / Payments -> Approvals"| PMO
    EngBIM -->|"3D Element -> Task / MR"| Site
    AITools["AI Tools (Gemini)"] -->|"Drawing->BOQ->WBS & OCR"| Est & PMO & Fin
    Imports["Bulk Excel/CSV Import (48 entities)"] -->|transactional upsert| Project & Proc & Fin & Site & CRM
```

---

## 1. Admin, Authentication & User Management
- **Purpose**: User authentication, Firebase/Google federation, Super Admin portal isolation, Role/Department management, 15x7 RBAC matrix, per-user permission overrides, active session tracking/revocation, and audit telemetry.
- **Submodules**: Login/Signup/Create Account (`AuthShowcasePortal`), Profile Management (`ProfilePage`), Super Admin Portal (`/super-admin` with 7 tabs: Overview Dashboard, Admin Accounts, Users & RBAC Overrides, Roles & Modules, Live User Activity, Security Audit Logs, System Entities).
- **Frontend Pages**: `LoginPage.tsx`, `SignUpPage.tsx`, `CreateAccountPage.tsx`, `GoogleSignInButton.tsx`, `ProfilePage.tsx`, `SuperAdminPortal.tsx`, `SuperAdminAuthScreen.tsx`, `SuperAdminDashboardTab.tsx`, `SuperAdminAdminsTab.tsx`, `SuperAdminUsersTab.tsx`, `SuperAdminRolesModulesTab.tsx`, `SuperAdminActivitiesTab.tsx`, `SuperAdminAuditSystemTab.tsx`.
- **Backend Services**: `authService.ts`, `authController.ts`, `rbacService.ts`, `activityLogger.ts`, `crypto.ts`, `superAdminRoutes.ts`.
- **Database Tables**: `users`, `roles`, `departments`, `modules`, `permissions`, `role_permissions`, `user_permissions`, `admin_accounts`, `user_sessions`, `employees`, `login_attempts`, `user_activity_logs`, `audit_logs`.
- **API Endpoints**: `/api/auth/*`, `/auth/google/callback`, `/api/super-admin/*`, `/api/erp/my-permissions`, `/api/erp/activity`.
- **User Permissions**: Super Admin strictly gated (`is_super_admin === 1` + `portal === 'super_admin'`).
- **Dependencies**: Foundational to every module (`requireAuth`, `requireModulePermission`).
- **Implementation Status**: **Implemented & Persisted** — *Gaps*: No Forgot Password / self-service reset flow on ERP Login or Admin Auth; `ROLE-ADMIN` users cannot access `/super-admin` unless granted `isSuperAdmin === 1`.

## 2. Executive & PMO (Project Management Office)
- **Purpose**: Portfolio health KPIs, S-curve Earned Value Management (EVM), WBS phased scheduling, milestones, baseline-vs-forecast tracking, project comparison, and unified project details hub.
- **Submodules**: Executive Dashboard, PMO Controls & WBS Timeline, Multi-Project Comparison, Unified Project Hub, Bulk Import Ledger.
- **Frontend Pages**: `ExecutiveDashboard.tsx`, `PMOWorkspace.tsx`, `PMOMilestoneTimeline.tsx`, `ProjectComparisonView.tsx`, `ImportHistory.tsx`, `SyncedDbLedgerSection.tsx`.
- **Backend Services**: `dashboardSyncService.ts`, `projectHubController.ts`, `erpRoutes.ts`, `importController.ts` (`syncPmoExcelToDb`).
- **Database Tables**: `projects`, `project_types`, `project_employees`, `project_clients`, `project_budgets`, `project_milestones`, `project_schedules`, `project_progress_history`, `tasks`, `task_assignments`, `task_dependencies`, `task_comments`, `import_jobs`.
- **API Endpoints**: `GET /api/erp/project-details/:projectId`, `GET/POST/PUT/DELETE /api/projects*`, `GET/POST/PATCH/DELETE /api/erp/milestones*`, `GET/POST /api/erp/budgets`, `POST /api/imports/pmo-sync`, `GET /api/erp/analytics`.
- **User Permissions**: `pmo` (`view`, `create`, `edit`, `delete`, `approve`, `export`, `manage`).
- **Dependencies**: Aggregates data from Site, Procurement, Finance, Approvals, BIM, and CRM.
- **Implementation Status**: **Implemented & Persisted** (PMO milestones, schedules, tasks, project CRUD, budgets, analytics; local Excel sync endpoint `/api/imports/pmo-sync`).

## 3. Approval Management & PANRCM Statutory Compliance
- **Purpose**: Internal commercial approvals (MRs, POs, Expenses, Work Orders, Leaves) alongside statutory Indian construction approvals (IOD, CC, Fire NOC, AAI/Airport NOC, Tree Authority, OC, MahaRERA).
- **Submodules**: Overview Analytics, Authority Matrix, 6-Column Kanban Workflow, Rule Engine Configurator, Challan/Fee Ledger, Renewal Watch, AI Compliance Console.
- **Frontend Pages**: `PANRCMApprovalsWorkspace.tsx`.
- **Backend Services**: `erpRoutes.ts` (`/approvals`, `/approvals/:id/decision`, `/approval-workflows`), `importService.ts` (`enforcePendingApproval`).
- **Database Tables**: `approval_workflows`, `approvals`, `approval_history`, `approval_comments`.
- **API Endpoints**: `GET /api/erp/approval-workflows`, `GET/POST /api/erp/approvals`, `POST /api/erp/approvals/:id/decision`.
- **User Permissions**: Gate module `pmo`; approval execution requires `approvals:approve` (or Super Admin).
- **Dependencies**: Updates linked `procurement_requests`, `purchase_orders`, and `site_expenses` atomically when decisions are posted.
- **Implementation Status**: **Partially Implemented** — Core `approvals` workflow, history, comments, and MR/PO/Expense propagation are DB-persisted; PANRCM-specific Kanban columns, rule engine parameters, challans, and renewals currently operate primarily in `ERPContext` (`panrcmData.ts`).

## 4. Estimation & Commercial
- **Purpose**: Master BOQ management (IS-1200 codes), Tender bidding & win-probability pipeline, Variation Orders (VO), Subcontractor Work Orders (WO), and Contract tracking.
- **Submodules**: Master BOQ Ledger, Tender Register, Variation Orders, Commercial Contracts (`ContractsWorkspace`).
- **Frontend Pages**: `EstimationCommercialWorkspace.tsx`, `ContractsWorkspace.tsx`.
- **Backend Services**: `importConfigRegistry.ts` (`estimation_boq`, `estimation_tenders`, `estimation_variations`, `work_orders`), `erpRoutes.ts` (`/crm/contracts`), `aiController.ts` (`/drawing-to-boq`, `/boq-to-wbs`).
- **Database Tables**: `erp_boq_items`, `erp_tenders`, `erp_variation_orders`, `erp_work_orders`, `contracts`.
- **API Endpoints**: `GET/POST /api/erp/crm/contracts`, `POST /api/imports/execute` (BOQ/Tenders/VOs/WOs), `GET /api/imports/erp-data`, `POST /api/ai/drawing-to-boq`.
- **User Permissions**: `estimation` (contracts tab currently gated under `pmo`).
- **Dependencies**: Feeds BOQ codes to Measurement Book (Finance), Material Consumption (Site), and BIM components.
- **Implementation Status**: **Partially Implemented** — Persisted via Excel Bulk Import, Contracts REST endpoint, and `erp-data` hydration; lacks direct REST POST/PATCH CRUD endpoints in `erpRoutes.ts` for manual UI edits to BOQs/Tenders/VOs/WOs.

## 5. Procurement & Supply Chain
- **Purpose**: Material Requisitions (MRs), Purchase Orders (POs) with CGST/SGST calculation, multi-yard material stock (Central Yard, Site A, Site B), stock issue/transfer movements, Vendor Tiering, and Plant/Asset management.
- **Submodules**: Material Requisitions, Purchase Orders, Inventory & GRN Stock, Vendor & Supplier Registry, Asset & Equipment Registry.
- **Frontend Pages**: `ProcurementWorkspace.tsx`, `VendorSupplierWorkspace.tsx`, `AssetManagementWorkspace.tsx`.
- **Backend Services**: `erpRoutes.ts`, `projectHubController.ts` (`/material-request`), `importService.ts` (mutates `materials` balances on `stock_transactions` import).
- **Database Tables**: `procurement_requests`, `purchase_orders`, `vendors`, `materials`, `erp_stock_transactions`, `site_equipment`, `erp_equipment_maintenance`.
- **API Endpoints**: `GET/POST/PATCH /api/erp/procurement`, `GET/POST /api/erp/purchase-orders`, `GET/POST /api/erp/vendors`, `GET /api/erp/materials`, `POST /api/projects/:id/material-request`, bulk `/api/imports/execute`.
- **User Permissions**: `procurement` (`view`, `create`, `edit`, `approve`, `export`, `manage`).
- **Dependencies**: MR & PO creation atomically creates `approvals` rows; Site Operations submits MRs; Finance settles Vendor POs.
- **Implementation Status**: **Mostly Implemented** — MRs, POs, Vendors, Materials read, and Approvals sync are DB-backed; Asset maintenance and manual Stock movements outside bulk import are partially in-memory.

## 6. Finance, Accounts & HR Administration
- **Purpose**: Subcontractor RA Bills & Measurement Book (MB), Invoice Certificate of Payment (COP with retention, mobilization advance recovery, GST 18%, TDS 194C 2%), Payments & Escrow Ledger, Company/Site Expenses, and HR Attendance/Payroll/Leaves.
- **Submodules**: Finance & Accounts Workspace (RA Bills, MB, Payments, Expenses, P&L), HR & Payroll Administration, Reports & Analytics.
- **Frontend Pages**: `FinanceAccountsWorkspace.tsx`, `HRAdminWorkspace.tsx`, `ReportsAnalyticsWorkspace.tsx`.
- **Backend Services**: `erpRoutes.ts`, `dashboardSyncService.ts`, `importService.ts`.
- **Database Tables**: `invoices`, `payments`, `financial_transactions`, `project_costs`, `site_expenses`, `erp_mb_entries`, `employee_records`, `erp_attendance`, `erp_payroll`, `erp_leave_requests`.
- **API Endpoints**: `GET/POST /api/erp/expenses`, `GET/POST/PATCH /api/erp/invoices`, `GET/POST /api/erp/payments`, `GET/POST /api/erp/departments`, bulk `/api/imports/execute`.
- **User Permissions**: `finance` (`view`, `create`, `edit`, `approve`, `export`, `manage`).
- **Dependencies**: Creating an expense inserts a linked `EXPENSE_CLAIM` approval; creating a payment inserts a `financial_transactions` ledger entry.
- **Implementation Status**: **Partially Implemented** — Invoices, Payments, Expenses, Budgets, and Financial Transactions have REST endpoints; HR Attendance/Payroll/Leaves and MB Entries rely on Bulk Import + `ERPContext` initial data rather than standalone REST POST/PATCH APIs.

## 7. Site Operations & Geospatial Fleet Tracking
- **Purpose**: Daily Progress Reports (DPR) with skilled/unskilled manpower counts, site equipment & labour registers, material consumption & wastage %, and Google Maps GPS geofenced site check-in & route dispatch.
- **Submodules**: Site Operations Workspace, Project Location & Geofence Map Workspace.
- **Frontend Pages**: `SiteOperationsWorkspace.tsx`, `ProjectLocationMapWorkspace.tsx`.
- **Backend Services**: `projectHubController.ts` (`createSiteDprWithBimSync`, `createSiteMaterialRequest`), `erpRoutes.ts` (`/dprs`, `/expenses`, `/photographs`), `mapsRoutes.ts`.
- **Database Tables**: `daily_progress_reports`, `site_employees`, `site_equipment`, `material_consumption`, `site_photographs`, `project_location_logs`.
- **API Endpoints**: `GET /api/erp/dprs`, `POST /api/projects/:id/site-dpr`, `POST /api/projects/:id/material-request`, `GET/POST /api/erp/photographs`, `GET/POST /api/maps/*`.
- **User Permissions**: `site_operations`.
- **Dependencies**: DPR updates `building_floors` & `project_buildings` & `projects.progress`; GPS check-ins verify against `projects.geofence_radius_m`.
- **Implementation Status**: **Implemented & Persisted** (DPR + BIM sync, Photos, Site Expenses, Maps/Geofence Logs); site labour attendance & equipment logs outside bulk import use `ERPContext` / imports.

## 8. Engineering, Documents & 3D BIM Intelligence
- **Purpose**: Interactive Three.js 3D BIM model inspection, CAD/IFC/PDF drawing analysis, versioned BIM models, section slicing, task/WBS scheduling on 3D elements, time-travel progress snapshots, and technical document control (RFIs, IFCs, submittals).
- **Submodules**: 3D Intelligence Workspace, Engineering & Technical Workspace, Document Management Workspace.
- **Frontend Pages**: `Project3DIntelligenceWorkspace.tsx`, `BuildingModel3D.tsx`, `TownshipScene3D.tsx`, `CameraRig3D.tsx`, `DrawingTo3DModal.tsx`, `ProjectFormModal.tsx`, `ProjectTasksScheduler.tsx`, `ProjectGanttBottomPanel.tsx`, `SamsConstructionIntelligencePanel.tsx`, `EngineeringTechnicalWorkspace.tsx`, `DocumentManagementWorkspace.tsx`.
- **Backend Services**: `bimController.ts`, `bimService.ts`, `drawingAnalyzerService.ts`, `projectHubController.ts`.
- **Database Tables**: `project_buildings`, `building_floors`, `project_documents`, `bim_models`, `bim_buildings`, `bim_floors`, `bim_components`, `uploaded_drawings`, `model_versions`, `component_progress`, `model_metadata`, `bim_progress_snapshots`, `erp_documents`, `tasks`.
- **API Endpoints**: `/api/bim/*`, `/api/projects/:id/documents*`, `/api/projects/:id/tasks*`, `/api/erp/buildings`, `/api/erp/floors`, `/api/erp/bim/components/:id/progress`.
- **User Permissions**: `engineering` (`project_documents` / `pmo` for document workspace).
- **Dependencies**: Consumes DPR progress updates, posts tasks to PMO, queries Gemini AI.
- **Implementation Status**: **Mostly Implemented** — 3D BIM, Drawing-to-3D, Tasks, Snapshots, and Project Document uploads are fully DB/disk-backed; Engineering RFIs & Material Submittals (`EngineeringTechnicalWorkspace.tsx`) remain primarily local `ERPContext` state.

## 9. Quality Control (QA/QC)
- **Purpose**: Work Inspection Requests (WIR), Material Inspection Requests (MIR), Non-Conformance Reports (NCR) with root-cause tracking, and IS 516 7-day/28-day concrete cube compressive strength records.
- **Frontend Pages**: `QAQCWorkspace.tsx`.
- **Backend Services**: `erpRoutes.ts` (`/qaqc`, `/qaqc/:id`), `importConfigRegistry.ts` (`qaqc_records`).
- **Database Tables**: `quality_inspections`.
- **API Endpoints**: `GET/POST/PATCH /api/erp/qaqc`.
- **User Permissions**: Frontend gate `qaqc`; Backend `POST/PATCH /api/erp/qaqc` currently checks `site_operations` (minor permission key mismatch!).
- **Implementation Status**: **Implemented & Persisted** (REST + Bulk Import + `ERPContext` sync).

## 10. Health, Safety & Environment (HSE)
- **Purpose**: Permit to Work (PTW) for hot-work/confined-space/height, Toolbox Talks, BOCW safety audits, and incident telemetry.
- **Frontend Pages**: `HSEWorkspace.tsx`.
- **Backend Services**: `erpRoutes.ts` (`/hse`, `/hse/:id`), `importConfigRegistry.ts` (`hse_records`).
- **Database Tables**: `hse_records`.
- **API Endpoints**: `GET/POST/PATCH /api/erp/hse`.
- **User Permissions**: Frontend gate `hse`; Backend `POST/PATCH /api/erp/hse` checks `site_operations` (minor permission key mismatch!).
- **Implementation Status**: **Implemented & Persisted** (REST + Bulk Import + `ERPContext` sync).

## 11. Real Estate CRM & Customer Lifecycle
- **Purpose**: End-to-end Indian real estate sales, MahaRERA escrow compliance, unit inventory, lead pipeline with DND compliance, cost sheets/quotations, allotment bookings, home loans, milestone demand notes, collections ledger, 4-gate possession handover, and DLP defect tickets.
- **Submodules**: CRM Overview Dashboard, Tower Inventory, Leads Pipeline, Follow-up Tasks, Cost Sheets/Quotes, Bookings & AFS, Home Loans, Buyer KYC, Collections & Escrow, Handover Gatekeeper, DLP Service Tickets, Statutory Admin Config.
- **Frontend Pages**: `CRMWorkspace.tsx`, `CRMDashboardView.tsx`, `crmUtils.ts`, `services/crmApi.ts`.
- **Backend Services**: `crmRoutes.ts`, `crmController.ts`, `erpRoutes.ts` (`/crm/contracts`, `/crm/communications`).
- **Database Tables**: `clients`, `project_clients`, `leads`, `client_contacts`, `quotations`, `contracts`, `communications`, `erp_crm_followups`, `erp_crm_opportunities`, `erp_crm_transactions`, `erp_re_properties`, `erp_re_units`, `erp_re_sales_rentals`, `erp_crm_statutory_config`, `erp_crm_project_rates`, `erp_crm_bookings`, `erp_crm_loans`, `erp_crm_handovers`, `erp_crm_tickets`.
- **API Endpoints**: All 41 endpoints under `/api/crm/*` + `/api/erp/crm/contracts` & `/api/erp/crm/communications`.
- **User Permissions**: Frontend splits tabs across `crm_leads`, `crm_clients`, `crm_communication`. **Gap**: `crmRoutes.ts` only checks `requireAuth` globally without per-module `requireModulePermission(...)`!
- **Implementation Status**: **Fully Implemented & Persisted** (`crmController.ts` is one of the most complete modules in the entire system).

## 12. AI Tools Workspace
- **Purpose**: Conversational construction copilot, executive/statutory/financial deep-dive analyzers, CAD SVG synthesis, Drawing-to-BOQ extraction, BOQ-to-WBS schedule generation, and Document OCR.
- **Frontend Pages**: `AIToolsWorkspace.tsx`, `DrawingToBOQTool.tsx`, `BOQToWBSTool.tsx`, `ScannerTool.tsx`, `ImageConverterTool.tsx` (note: `ImageConverterTool.tsx` uses browser Canvas for client-side raster conversion/resizing, zero backend call).
- **Backend Services**: `aiRoutes.ts`, `aiController.ts`.
- **Database Tables**: Stateless AI generation (outputs imported into frontend state or exported; drawing-to-3D persists to `uploaded_drawings` / `bim_*`).
- **API Endpoints**: `POST /api/ai/{chat,analyze,bim-intelligence,generate-drawing,drawing-to-boq,boq-to-wbs,scan-document}`.
- **User Permissions**: `ai_tools` / `ai_reports`.
- **Implementation Status**: **Implemented** (requires valid `GEMINI_API_KEY`).

## 13. Enterprise Bulk Excel / CSV Import Engine
- **Purpose**: Schema-driven multi-sheet/CSV bulk upload with type inference, auto column-mapping, dry-run validation preview, CSV formula-injection neutralization, duplicate strategies (`INSERT_ONLY`, `UPDATE_EXISTING`, `UPSERT`), atomic or row-savepoint commits (`ALL_OR_NOTHING` vs `SKIP_INVALID`), downloadable error CSVs, and original file archival.
- **Frontend Pages**: `ImportButton.tsx`, `ImportModal.tsx`, `FileUploader.tsx`, `ColumnMapper.tsx`, `DataPreview.tsx`, `ValidationSummary.tsx`, `ImportProgress.tsx`, `ImportHistory.tsx`, `SyncedDbLedgerSection.tsx`, `services/importApi.ts`.
- **Backend Services**: `importRoutes.ts`, `importController.ts`, `importConfigRegistry.ts` (**48 entities**), `importService.ts`, `fileParserService.ts`, `columnMappingService.ts`, `validationService.ts`, `drizzleTableRegistry.ts`.
- **Database Tables**: `import_jobs`, `import_job_items`, `import_validation_errors`, plus all 30+ target tables mapped in `drizzleTableRegistry.ts`.
- **API Endpoints**: `/api/imports/{config,template/:entityKey,preview,execute,pmo-sync,history,history/:jobId,history/:jobId/errors,history/:jobId/file,erp-data,dashboard-summary}`.
- **User Permissions**: `requireImportPermission('preview'|'execute'|'history')`.
- **Implementation Status**: **Fully Implemented & Persisted** (flagship enterprise ingestion engine).
