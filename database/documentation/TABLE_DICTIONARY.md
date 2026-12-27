# SAM'S Construction ERP — Database Table Dictionary

| Schema File | Table Name | Primary Purpose | Active in SQLite Now? |
| :--- | :--- | :--- | :--- |
| `00_core_auth_rbac.sql` | `roles` | System & custom RBAC role definitions | Yes |
| `00_core_auth_rbac.sql` | `departments` | Enterprise engineering, site, finance & admin departments | Yes |
| `00_core_auth_rbac.sql` | `modules` | 15 ERP modules across Office, Site, CRM & AI Tools | Yes |
| `00_core_auth_rbac.sql` | `permissions` | 7 granular actions (`view`, `create`, `edit`, `delete`, `approve`, `export`, `manage`) | Yes |
| `00_core_auth_rbac.sql` | `role_permissions` | Role × Module × Action permission matrix | Yes |
| `00_core_auth_rbac.sql` | `users` | Auth identities, scrypt password hashes, profile metadata | Yes |
| `00_core_auth_rbac.sql` | `employees` | HR directory, department, project & site assignments | Yes |
| `00_core_auth_rbac.sql` | `admin_accounts` | Elevated `Super Admin` & `Admin` account registry | Yes |
| `00_core_auth_rbac.sql` | `user_permissions` | Per-user permission overrides over base role | Yes |
| `00_core_auth_rbac.sql` | `login_sessions` | Active, logged-out, revoked & expired JWT sessions | Yes |
| `00_core_auth_rbac.sql` | `login_attempts` | Common & Super Admin login audit trail | Yes |
| `01_projects_sites_geo.sql` | `projects_registry` | Project portfolio, coordinates, geofence radius & KPIs | Yes |
| `01_projects_sites_geo.sql` | `construction_sites` | Sub-site zones, site-incharge & geofence overrides | Planned MySQL Expansion |
| `01_projects_sites_geo.sql` | `project_location_logs` | GPS check-ins, live pings, site pin updates & routes | Yes |
| `01_projects_sites_geo.sql` | `wbs_phases` | 15-phase construction execution schedule | Planned MySQL Expansion |
| `01_projects_sites_geo.sql` | `milestone_gates` | Contractual & MahaRERA milestone tracking | Planned MySQL Expansion |
| `01_projects_sites_geo.sql` | `project_bim_models` | Currently persisted in `bim_store.json`; MySQL relational target | Migrating from JSON |
| `01_projects_sites_geo.sql` | `project_tasks` | Actionable site & PMO work items | Planned MySQL Expansion |
| `02_office_management.sql` | `boq_items`, `tender_bids`, `variation_orders`, `pan_rcm_approvals`, `pan_rcm_challans`, `contract_clauses`, `erp_documents` | Office management commercial & statutory registers | Planned MySQL Expansion |
| `03_site_management.sql` | `daily_progress_reports`, `equipment_logs`, `jmr_records`, `shop_drawings`, `rfis`, `material_submittals`, `qaqc_*`, `hse_*` | Field execution, engineering, QA/QC & HSE records | Planned MySQL Expansion |
| `04_crm_real_estate.sql` | `crm_leads`, `crm_clients`, `tower_units`, `crm_quotations`, `crm_bookings`, `crm_collections`, `crm_followups`, `crm_handovers`, `crm_tickets` | End-to-end Real Estate CRM & MahaRERA escrow | Planned MySQL Expansion |
| `05_finance_procurement.sql` | `vendors`, `material_requisitions`, `purchase_orders`, `grn_records`, `subcontract_work_orders`, `ra_bills`, `measurement_book_entries`, `gst_returns`, `assets` | Supply chain, RA billing, GST/TDS & plant assets | Planned MySQL Expansion |
| `06_documents_approvals_logs.sql` | `approval_workflows` | Unified multi-stage approval queue | Planned MySQL Expansion |
| `06_documents_approvals_logs.sql` | `user_activity_logs` | Real-time ERP & Super Admin activity feed | Yes |
| `06_documents_approvals_logs.sql` | `audit_logs` | Immutable security & governance ledger (update/delete blocked) | Yes |
