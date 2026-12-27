# SAM'S Construction ERP — Database Architecture & MySQL Migration Blueprint

> **Current Runtime Status**: Active persistence runs on **SQLite (`backend/data/sams_erp.db`)** via `node:sqlite`. This `database/` directory provides the complete production **MySQL 8.0+** schema, migration sequence, reference seeds, and architectural documentation for future MySQL cutover. MySQL is **not** connected to the runtime backend yet.

## Directory Structure

```text
database/
├── README.md
├── schema/
│   ├── 00_core_auth_rbac.sql            # Users, employees, admins, roles, modules, permissions, sessions
│   ├── 01_projects_sites_geo.sql        # Projects, sites, Google Maps GPS & geofence logs, WBS, BIM registry
│   ├── 02_office_management.sql         # PMO, Estimation/BOQ, Tenders, VOs, PAN/RCM approvals, documents
│   ├── 03_site_management.sql           # DPR, JMR, Engineering RFIs/Submittals, QA/QC (WIR/MIR/NCR/Cube), HSE (PTW/TBT)
│   ├── 04_crm_real_estate.sql           # Leads, Clients, Tower Units, Quotations, Bookings, MahaRERA Escrow, Handover/DLP
│   ├── 05_finance_procurement.sql       # Vendors, MRs, POs, GRN, Subcontracts, RA Bills, MB, GST, Assets
│   └── 06_documents_approvals_logs.sql  # Unified Approvals, Activity Tracking, Immutable Audit Logs
├── migrations/
│   ├── 001_initial_mysql_schema.sql     # Ordered migration bootstrap & schema_migrations ledger
│   └── 002_seed_reference_data.sql      # Reference RBAC roles, 15 ERP modules, 7 actions, departments & sites
├── seeds/
│   ├── 01_roles_permissions_modules.sql # Idempotent RBAC permission matrix & system roles
│   └── 02_departments_projects_sample.sql # Departments & initial construction project portfolio
└── documentation/
    ├── ER_ARCHITECTURE.md               # Domain-by-domain entity relationship diagrams & RBAC model
    ├── TABLE_DICTIONARY.md              # Full table & column reference across all ERP domains
    └── SQLITE_TO_MYSQL_MIGRATION_PLAN.md # Zero-downtime SQLite -> MySQL cutover checklist & data parity rules
```

## Planned Schema Coverage

| Domain | Tables |
| :--- | :--- |
| **Auth, RBAC & Admin** | `roles`, `departments`, `modules`, `permissions`, `role_permissions`, `users`, `employees`, `admin_accounts`, `user_permissions`, `login_sessions`, `login_attempts` |
| **Projects, Sites & Geolocation** | `projects_registry`, `construction_sites`, `project_location_logs`, `wbs_phases`, `milestone_gates`, `project_bim_models`, `project_tasks` |
| **Office Management** | `boq_items`, `tender_bids`, `variation_orders`, `pan_rcm_approvals`, `pan_rcm_challans`, `contract_clauses`, `erp_documents` |
| **Site Management** | `daily_progress_reports`, `equipment_logs`, `material_waste_records`, `jmr_records`, `shop_drawings`, `rfis`, `material_submittals`, `qaqc_wirs`, `qaqc_mirs`, `qaqc_ncrs`, `qaqc_cube_tests`, `hse_ptws`, `hse_toolbox_talks`, `hse_safety_audits` |
| **Real Estate CRM** | `crm_leads`, `crm_clients`, `tower_units`, `crm_quotations`, `crm_bookings`, `crm_collections`, `crm_followups`, `crm_handovers`, `crm_tickets` |
| **Finance & Procurement** | `vendors`, `material_requisitions`, `purchase_orders`, `grn_records`, `subcontract_work_orders`, `ra_bills`, `measurement_book_entries`, `gst_returns`, `assets` |
| **Governance & Telemetry** | `approval_workflows`, `user_activity_logs`, `audit_logs` |

## Target Engine Specifications

- **DBMS**: MySQL 8.0+ (InnoDB)
- **Charset / Collation**: `utf8mb4` / `utf8mb4_unicode_ci`
- **Timestamps**: `DATETIME(3)` stored in UTC
- **Monetary Amounts**: `DECIMAL(16, 2)` (INR / Crores precision without IEEE-754 drift)
- **Coordinates**: `DECIMAL(10, 7)` for GPS latitude/longitude
- **Immutability**: `audit_logs` protected via `BEFORE UPDATE` and `BEFORE DELETE` triggers matching the active SQLite governance policy.
