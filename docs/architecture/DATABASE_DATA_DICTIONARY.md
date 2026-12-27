# SAM'S Construction ERP — Complete Database Data Dictionary

> **Scope**: All **92 PostgreSQL tables** defined in `/src/db/schema.ts` via Drizzle ORM (`pg-core`), grouped into Domains A–H plus Supporting ERP/Import/Real Estate tables.
> **Naming Convention**: Drizzle TypeScript properties are camelCase, while PostgreSQL columns (and REST JSON outputs via `toSnakeRow`) are `snake_case`.

---

## Domain A — User Management, RBAC & Audit Logging (12 Tables + `employees` = 13 Tables)

### 1. `roles`
RBAC role catalog (`ROLE-SUPER-ADMIN`, `ROLE-ADMIN`, `ROLE-PROJECT-MGR`, `ROLE-SITE-MGR`, `ROLE-ENGINEER`, `ROLE-ACCOUNTANT`, `ROLE-PROCUREMENT-MGR`, `ROLE-EMPLOYEE`, plus custom roles).

| Column | SQL Type | Null / Default | Constraints & Indexes | Business Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `text` | NOT NULL | `PK` | Role identifier |
| `name` | `text` | NOT NULL | `UNIQUE` | Display role name |
| `slug` | `text` | NOT NULL | `UNIQUE` | URL/code slug |
| `description` | `text` | NOT NULL, `''` | — | Role governance summary |
| `is_system` | `integer` | NOT NULL, `0` | — | `1` protects seeded system roles from deletion |
| `is_super_admin` | `integer` | NOT NULL, `0` | — | `1` flags Super Admin portal eligibility |
| `created_at` | `text` | NOT NULL | — | ISO-8601 creation timestamp |
| `updated_at` | `text` | NOT NULL | — | ISO-8601 update timestamp |

### 2. `departments`
Organizational department directory (9 seeded construction departments).

| Column | SQL Type | Null / Default | Constraints & Indexes | Business Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `text` | NOT NULL | `PK` | Department ID |
| `name` | `text` | NOT NULL | `UNIQUE` | Department name |
| `code` | `text` | NOT NULL | `UNIQUE` | Short code (`EXEC`, `ENG`, `SITE`, etc.) |
| `head_name` | `text` | NOT NULL, `''` | — | Department head full name |
| `description` | `text` | NOT NULL, `''` | — | Functional scope |
| `created_at` | `text` | NOT NULL | — | ISO-8601 timestamp |

### 3. `modules`
Catalog of the **15 RBAC-governed ERP modules** with global kill-switch (`is_active`).

| Column | SQL Type | Null / Default | Constraints & Indexes | Business Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `text` | NOT NULL | `PK` | Module ID |
| `module_key` | `text` | NOT NULL | `UNIQUE` | Canonical permission key (`pmo`, `finance`, `ai_tools`, etc.) |
| `name` | `text` | NOT NULL | — | Display label |
| `category` | `text` | NOT NULL | — | Group (`OFFICE MANAGEMENT`, `SITE MANAGEMENT`, `CRM`, `AI TOOLS`) |
| `description` | `text` | NOT NULL, `''` | — | Module summary |
| `display_order` | `integer` | NOT NULL, `0` | — | UI sort order |
| `is_active` | `integer` | NOT NULL, `1` | — | `1` = enabled, `0` = globally disabled by Super Admin |
| `created_at` | `text` | NOT NULL | — | ISO-8601 timestamp |

### 4. `permissions`
Catalog of the **7 canonical RBAC actions** (`view`, `create`, `edit`, `delete`, `approve`, `export`, `manage`).

| Column | SQL Type | Null / Default | Constraints & Indexes | Business Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `text` | NOT NULL | `PK` | Action ID |
| `action_key` | `text` | NOT NULL | `UNIQUE` | Action key |
| `label` | `text` | NOT NULL | — | Human label |
| `description` | `text` | NOT NULL, `''` | — | Action definition |

### 5. `role_permissions`
Junction table mapping Role x Module x Action matrix.

| Column | SQL Type | Null / Default | Constraints & Indexes | Business Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `text` | NOT NULL | `PK` | Row ID |
| `role_id` | `text` | NOT NULL | `FK -> roles.id (CASCADE)`, `UQ(role_id, module_id, permission_id)`, `idx_role_perms_role` | Target role |
| `module_id` | `text` | NOT NULL | `FK -> modules.id (CASCADE)`, `UQ` | Target module |
| `permission_id` | `text` | NOT NULL | `FK -> permissions.id (CASCADE)`, `UQ` | Target action |
| `allowed` | `integer` | NOT NULL, `0` | — | `1` = granted, `0` = denied |
| `updated_at` | `text` | NOT NULL | — | ISO-8601 timestamp |

### 6. `users`
Core authentication & profile registry for ERP operators and Super Admins.

| Column | SQL Type | Null / Default | Constraints & Indexes | Business Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `text` | NOT NULL | `PK` | Primary User ID (`USR-*`) |
| `uid` | `text` | NULLABLE | `UNIQUE` | Firebase Auth UID (when using Google/Firebase Sign-In) |
| `username` | `text` | NOT NULL | `UNIQUE` | Login handle |
| `email` | `text` | NOT NULL | `UNIQUE` | Official email |
| `full_name` | `text` | NOT NULL | — | Display name |
| `password_salt` | `text` | NOT NULL, `''` | — | 16-byte hex PBKDF2 salt |
| `password_hash` | `text` | NOT NULL, `''` | — | PBKDF2-SHA512 hash (`100k` iterations) |
| `role_id` | `text` | NOT NULL | `FK -> roles.id`, `idx_users_role_id` | Primary RBAC role |
| `role_name` | `text` | NOT NULL | — | Cached role display name |
| `department_id` | `text` | NULLABLE | `FK -> departments.id (SET NULL)`, `idx_users_dept` | Assigned department |
| `organization` | `text` | NOT NULL, `"SAM'S Solution India"` | — | Organization name |
| `city` | `text` | NOT NULL, `'Mumbai'` | — | Home city |
| `phone` | `text` | NOT NULL, `''` | — | Contact phone |
| `emp_code` | `text` | NOT NULL, `''` | — | Employee code (`SAMS-*`) |
| `designation` | `text` | NOT NULL, `''` | — | Job title |
| `rera_signatory_id` | `text` | NOT NULL, `''` | — | Authorized RERA signatory ID |
| `bio` | `text` | NOT NULL, `''` | — | Profile bio |
| `status` | `text` | NOT NULL, `'Active'` | `idx_users_status` | `Active` / `Inactive` / `Suspended` / `Archived` |
| `account_completed` | `integer` | NOT NULL, `1` | — | Onboarding completion flag |
| `is_super_admin` | `integer` | NOT NULL, `0` | — | `1` = Super Admin flag |
| `last_login_at` | `text` | NULLABLE | — | Last login ISO timestamp |
| `last_active_at` | `text` | NULLABLE | — | Last API activity ISO timestamp |
| `created_at` | `text` | NOT NULL | — | ISO-8601 timestamp |
| `updated_at` | `text` | NOT NULL | — | ISO-8601 timestamp |

### 7. `user_sessions`
Server-tracked JWT sessions supporting remote revocation by Super Admin.

| Column | SQL Type | Null / Default | Constraints & Indexes | Business Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `text` | NOT NULL | `PK` | JWT `jti` (`SES-*`) |
| `user_id` | `text` | NOT NULL | `FK -> users.id (CASCADE)`, `idx_sessions_user_status` | Owner user |
| `portal` | `text` | NOT NULL, `'erp'` | — | `'erp'` or `'super_admin'` |
| `ip_address` | `text` | NOT NULL, `'unknown'` | — | Client IP |
| `user_agent` | `text` | NOT NULL, `''` | — | Truncated UA string (240 chars) |
| `status` | `text` | NOT NULL, `'Active'` | `idx_sessions_user_status` | `Active` / `Logged Out` / `Revoked` / `Expired` |
| `login_at` | `text` | NOT NULL | — | Session issued timestamp |
| `last_active_at` | `text` | NOT NULL | — | Last seen timestamp |
| `logout_at` | `text` | NULLABLE | — | Logout/revocation timestamp |
| `expires_at` | `text` | NOT NULL | — | JWT expiry (8h Super Admin, 7d ERP) |

### 8. `employees`
1:1 employee master directory linked to `users` and project assignments.

| Column | SQL Type | Null / Default | Constraints & Indexes | Business Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `text` | NOT NULL | `PK` | Employee record ID (`EMPREC-*`) |
| `user_id` | `text` | NOT NULL | `UNIQUE`, `FK -> users.id (CASCADE)` | Linked auth user |
| `employee_id` | `text` | NOT NULL | `UNIQUE` | Official Employee Code |
| `full_name` | `text` | NOT NULL | — | Full name |
| `email` | `text` | NOT NULL | — | Work email |
| `phone` | `text` | NOT NULL, `''` | — | Phone |
| `department` | `text` | NOT NULL, `'Executive & PMO'` | `idx_employees_dept` | Department name |
| `designation` | `text` | NOT NULL, `'Project Engineer'` | — | Job title |
| `assigned_project_id` | `text` | NULLABLE | `idx_employees_project` | Primary project ID |
| `assigned_project_name` | `text` | NOT NULL, `'All Sites'` | — | Cached project name |
| `assigned_site` | `text` | NOT NULL, `'Mumbai HQ'` | — | Primary site |
| `role_id` | `text` | NOT NULL | `FK -> roles.id` | Assigned role |
| `status` | `text` | NOT NULL, `'Active'` | — | `Active` / `Inactive` / `Archived` |
| `joining_date` | `text` | NOT NULL | — | Date of joining |
| `last_login_at` | `text` | NULLABLE | — | Cached login timestamp |
| `created_at` | `text` | NOT NULL | — | ISO-8601 timestamp |
| `updated_at` | `text` | NOT NULL | — | ISO-8601 timestamp |

### 9. `admin_accounts`
Elevated administrator accounts provisioned via bootstrap or `/api/super-admin/admins`.

| Column | SQL Type | Null / Default | Constraints & Indexes | Business Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `text` | NOT NULL | `PK` | Admin ID (`ADM-*`) |
| `user_id` | `text` | NOT NULL | `UNIQUE`, `FK -> users.id (CASCADE)` | Linked user |
| `employee_id` | `text` | NOT NULL | — | Admin employee code |
| `department` | `text` | NOT NULL, `'IT & Administration'` | — | Department |
| `designation` | `text` | NOT NULL, `'System Administrator'` | — | Admin title |
| `admin_level` | `text` | NOT NULL, `'Admin'` | — | `'Super Admin'` or `'Admin'` |
| `status` | `text` | NOT NULL, `'Active'` | — | `Active` / `Inactive` |
| `created_by_user_id` | `text` | NULLABLE | `FK -> users.id (SET NULL)` | Provisioning Super Admin |
| `created_at` | `text` | NOT NULL | — | ISO-8601 timestamp |
| `updated_at` | `text` | NOT NULL | — | ISO-8601 timestamp |

### 10. `user_permissions`
Per-user RBAC overrides layered atop `role_permissions`.

| Column | SQL Type | Null / Default | Constraints & Indexes | Business Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `text` | NOT NULL | `PK` | Override ID |
| `user_id` | `text` | NOT NULL | `FK -> users.id (CASCADE)`, `UQ(user_id, module_id, permission_id)`, `idx_user_perms_user` | Target user |
| `module_id` | `text` | NOT NULL | `FK -> modules.id (CASCADE)`, `UQ` | Target module |
| `permission_id` | `text` | NOT NULL | `FK -> permissions.id (CASCADE)`, `UQ` | Target action |
| `allowed` | `integer` | NOT NULL, `0` | — | `1` = allow override, `0` = deny override |
| `granted_by_user_id` | `text` | NULLABLE | `FK -> users.id (SET NULL)` | Authorizing Super Admin |
| `updated_at` | `text` | NOT NULL | — | ISO-8601 timestamp |

### 11. `login_attempts`
Security telemetry log for ERP & Super Admin login success/failure rates.

| Column | SQL Type | Null / Default | Constraints & Indexes | Business Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `text` | NOT NULL | `PK` | Attempt ID |
| `login_identifier` | `text` | NOT NULL | — | Entered email/username/empCode |
| `portal` | `text` | NOT NULL, `'erp'` | — | `'erp'` or `'super_admin'` |
| `ip_address` | `text` | NOT NULL, `'unknown'` | — | Client IP |
| `success` | `integer` | NOT NULL, `0` | — | `1` = success, `0` = failed |
| `failure_reason` | `text` | NULLABLE | — | Reason text |
| `attempted_at` | `text` | NOT NULL | `idx_login_attempts_time` | ISO-8601 timestamp |

### 12. `user_activity_logs`
Chronological feed of operational module usage per user & project.

| Column | SQL Type | Null / Default | Constraints & Indexes | Business Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `text` | NOT NULL | `PK` | Log ID |
| `user_id` | `text` | NOT NULL | `FK -> users.id (CASCADE)`, `idx_activity_user_time` | Acting user |
| `username` | `text` | NOT NULL | — | Username snapshot |
| `user_name` | `text` | NOT NULL | — | Full name snapshot |
| `employee_id` | `text` | NOT NULL, `''` | — | Employee code |
| `module_key` | `text` | NOT NULL | `idx_activity_module` | Module key |
| `module_name` | `text` | NOT NULL | — | Module label |
| `action_type` | `text` | NOT NULL | — | `LOGIN`, `LOGOUT`, `CREATE`, `UPDATE`, `DELETE`, `IMPORT`, `ADMIN_ACTION`, `MODULE_ACCESS` |
| `description` | `text` | NOT NULL | — | Human-readable summary |
| `project_id` | `text` | NULLABLE | `idx_activity_project` | Contextual project ID |
| `project_name` | `text` | NULLABLE | — | Cached project name |
| `site_name` | `text` | NULLABLE | — | Cached site name |
| `record_id` | `text` | NULLABLE | — | Affected record ID |
| `ip_address` | `text` | NOT NULL, `'unknown'` | — | Client IP |
| `created_at` | `text` | NOT NULL | Indexed via composite indexes | ISO-8601 timestamp |

### 13. `audit_logs`
Immutable governance & security audit trail recording before/after values.

| Column | SQL Type | Null / Default | Constraints & Indexes | Business Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `text` | NOT NULL | `PK` | Audit ID |
| `actor_user_id` | `text` | NULLABLE | `FK -> users.id (SET NULL)` | Acting user |
| `actor_username` | `text` | NOT NULL | `idx_audit_actor` | Actor handle |
| `action` | `text` | NOT NULL | — | Event code (`APPROVAL_APPROVED`, `RESET_PASSWORD`, etc.) |
| `module` | `text` | NOT NULL | — | Governance area |
| `record_id` | `text` | NULLABLE | — | Target entity ID |
| `previous_value` | `text` | NULLABLE | — | JSON previous snapshot |
| `updated_value` | `text` | NULLABLE | — | JSON new snapshot |
| `result` | `text` | NOT NULL, `'Success'` | — | `Success` / `Denied` / `Failed` |
| `ip_address` | `text` | NOT NULL, `'unknown'` | — | Client IP |
| `created_at` | `text` | NOT NULL | `idx_audit_time`, `idx_audit_actor` | ISO-8601 timestamp |

---

## Domain B — Centralized Project Management (9 Tables)

### 14. `project_types`
Templates defining construction project archetypes (Township, High-Rise Residential, Commercial, Batching Yard).

| Column | SQL Type | Null / Default | Constraints |
| :--- | :--- | :--- | :--- |
| `id` | `text` | NOT NULL | `PK` |
| `code` | `text` | NOT NULL | `UNIQUE` |
| `name` | `text` | NOT NULL | `UNIQUE` |
| `category` | `text` | NOT NULL, `'Building Construction'` | — |
| `default_control_mode` | `text` | NOT NULL, `'BENCHMARK'` | — |
| `default_duration_months` | `integer` | NOT NULL, `24` | — |
| `description` | `text` | NOT NULL, `''` | — |
| `created_at` | `text` | NOT NULL | — |

### 15. `projects`
**Central Hub Entity**: Connects PMO, Site Operations, Procurement, Finance, CRM, Approvals, Tasks, Imports, Maps, and 3D BIM via one Project ID.

| Column | SQL Type | Null / Default | Constraints & Indexes |
| :--- | :--- | :--- | :--- |
| `id` | `text` | NOT NULL | `PK` |
| `code` | `text` | NOT NULL | `UNIQUE` |
| `name`, `city`, `location`, `site_name` | `text` | NOT NULL | `idx_projects_city` (`city`) |
| `status` | `text` | NOT NULL, `'On Track'` | `idx_projects_status` |
| `progress`, `workforce_count`, `pending_approvals_count`, `is_custom` | `integer` | NOT NULL, `0` | — |
| `latitude`, `longitude` | `double precision` | NULLABLE | Site GPS coordinates |
| `formatted_address`, `place_id`, `geocoded_at` | `text` | NULLABLE | Google Maps geocoding cache |
| `geofence_radius_m` | `integer` | NOT NULL, `350` | Site check-in radius (meters) |
| `project_type_id` | `text` | NULLABLE | `FK -> project_types.id (SET NULL)` |
| `type`, `configuration`, `control_mode`, `grade`, `category`, `client_name`, `client_id`, `project_manager`, `start_date`, `target_date`, `site_address`, `description`, `road_infra_details`, `scope`, `specifications` | `text` | NOT NULL, `''` | Project profile & engineering specs |
| `department` | `text` | NOT NULL, `'Executive & PMO'` | — |
| `priority` | `text` | NOT NULL, `'High'` | — |
| `bua_sqm`, `baseline_budget`, `actual_cost`, `land_area_sqm`, `construction_area_sqm`, `landscape_area_sqm` | `double precision` | NOT NULL, `0` | Area & cost baselines |
| `floors`, `basements`, `duration_months`, `current_month`, `num_apartments`, `num_villas`, `parking_capacity`, `is_illustrative`, `is_township` | `integer` | NOT NULL, `0` | Structural counts |
| `work_days_per_week` | `integer` | NOT NULL, `6` | — |
| `num_buildings`, `num_blocks` | `integer` | NOT NULL, `1` | — |
| `custom_fields_json`, `assigned_employees_json` | `text` | NOT NULL, `'{}'` / `'[]'` | Flexible extension fields |
| `created_by_user_id` | `text` | NULLABLE | `FK -> users.id (SET NULL)` |
| `created_at`, `updated_at` | `text` | NOT NULL | ISO-8601 timestamps |

### 16. `project_employees`
Junction table assigning staff/engineers to projects (`UQ(project_id, emp_code)`).
Columns: `id` (PK), `project_id` (FK CASCADE), `user_id` (FK SET NULL, nullable), `emp_code`, `employee_name`, `role_on_project` (`'Site Engineer'`), `department` (`'Site Operations'`), `allocation_pct` (`100`), `assigned_at`, `status` (`'Active'`). Indexed by `idx_proj_emp_proj`.

### 17. `project_buildings`
Physical towers/blocks belonging to a project (`UQ(project_id, building_code)`, `idx_proj_buildings_proj`).
Columns: `id` (PK), `project_id` (FK CASCADE), `building_code`, `name`, `building_type`, `floors` (`10`), `basements` (`1`), `apartments_per_floor` (`4`), `position_x`, `position_z`, `width_m` (`24`), `depth_m` (`16`), `floor_height_m` (`3.2`), `progress_pct`, `status`, `metadata_json`, `created_at`, `updated_at`.

### 18. `building_floors`
Individual structural levels per building (`UQ(building_id, floor_code)`, `idx_bldg_floors_proj`).
Columns: `id` (PK), `project_id` (FK CASCADE), `building_id` (FK CASCADE), `floor_code`, `floor_number`, `label`, `elevation_m`, `area_sqm`, `slab_status` (`'Planned'`), `progress_pct`, `structural_status`, `mep_status`, `finishing_status`, `metadata_json`, `created_at`, `updated_at`.

### 19. `project_documents`
Disk-backed project document & CAD drawing registry (`idx_proj_docs_proj`).
Columns: `id` (PK), `project_id` (FK CASCADE), `doc_code`, `title`, `category`, `file_name`, `stored_path`, `mime_type`, `file_size_bytes`, `revision`, `uploaded_by`, `uploaded_by_user_id` (FK SET NULL, nullable), `notes`, `approval_status` (`'Pending Review'`), `created_at`, `updated_at`.

### 20. `project_budgets`
WBS/category budget ledger (`UQ(project_id, budget_code)`, `idx_proj_budgets_proj`).
Columns: `id` (PK), `project_id` (FK CASCADE), `budget_code`, `fiscal_year` (`'FY 2026-27'`), `category`, `wbs_code`, `approved_amount`, `revised_amount`, `committed_amount`, `spent_amount`, `currency` (`'INR'`), `status`, `notes`, `approved_by`, `created_at`, `updated_at`.

### 21. `project_milestones`
Baseline vs. forecast schedule milestones (`UQ(project_id, code)`, `idx_proj_milestones_proj`).
Columns: `id` (PK), `project_id` (FK CASCADE), `code`, `title`, `baseline_month`, `forecast_month`, `status` (`'On-Track'`), `contract_penalty_note`, `phase_id`, `target_date`, `forecast_date`, `import_job_id` (nullable), `created_at`, `updated_at`.

### 22. `project_location_logs`
GPS check-ins, live pings, dispatch routes, and site pin updates (`idx_location_logs_project_time`).
Columns: `id` (PK), `project_id` (FK CASCADE), `project_name`, `user_id` (FK CASCADE), `username`, `full_name`, `employee_id`, `event_type`, `latitude`, `longitude`, `accuracy_m` (nullable), `distance_from_site_m` (nullable), `inside_geofence` (`0`), `resolved_address` (nullable), `notes` (nullable), `tracked_at`.

---

## Domain C — Site Management Canonical Tables (9 Tables)

| Table | PK & Unique Constraints | Key FKs & Indexes | Core Columns |
| :--- | :--- | :--- | :--- |
| **`daily_progress_reports`** | `id` (PK), `dpr_code` (UK) | `project_id` FK(CASCADE), `idx_dpr_proj_date` | `dpr_date`, `shift`, `weather`, `masons`, `bar_benders`, `carpenters`, `helpers`, `mep_techs`, `activity_summary`, `achieved_qty`, `delay_note`, `building_id/name`, `floor_id/name`, `import_job_id` |
| **`site_expenses`** | `id` (PK), `expense_code` (UK) | `project_id` FK(SET NULL), `vendor_id` FK(SET NULL), `idx_site_expenses_proj` | `expense_scope` (`COMPANY`/`SITE`), `category`, `vendor_name`, `department`, `description`, `amount`, `gst_amount`, `expense_date`, `paid_by`, `approval_status`, `payment_status`, `import_job_id` |
| **`site_employees`** | `id` (PK), `worker_code` (UK) | `project_id` FK(CASCADE), `idx_site_emp_proj` | `worker_name`, `trade`, `contractor_name`, `shift`, `daily_wage`, `phone`, `bocw_id`, `attendance_status`, `work_date`, `import_job_id` |
| **`site_equipment`** | `id` (PK), `asset_code` (UK) | `project_id` FK(CASCADE), `idx_site_equip_proj` | `name`, `category`, `make_model`, `assigned_staff`, `daily_rate_inr`, `utilization_pct`, `next_service_date`, `status`, `import_job_id` |
| **`materials`** | `id` (PK), `item_code` (UK) | `project_id` FK(SET NULL), `idx_materials_proj` | `item_name`, `spec`, `category`, `unit`, `central_yard_qty`, `site_a_qty`, `site_b_qty`, `reorder_threshold`, `import_job_id` |
| **`material_consumption`** | `id` (PK), `consumption_code` (UK) | `project_id` FK(CASCADE), `material_id` FK(SET NULL), `idx_mat_cons_proj` | `material_name`, `category`, `unit`, `wbs_code`, `theoretical_qty`, `actual_issued_qty`, `consumed_qty`, `wastage_pct`, `log_date`, `qa_status`, `import_job_id` |
| **`quality_inspections`** | `id` (PK), `ref_no` (UK) | `project_id` FK(CASCADE), `idx_qaqc_proj` | `record_type` (`WIR`/`MIR`/`NCR`/`CUBE_TEST`), `title_or_material`, `location`, `inspector_or_supplier`, `inspection_date`, `metric_value`, `severity`, `root_cause`, `status`, `import_job_id` |
| **`hse_records`** | `id` (PK), `ref_no` (UK) | `project_id` FK(CASCADE), `idx_hse_proj` | `record_type` (`PTW`/`TOOLBOX_TALK`/`SAFETY_AUDIT`/`INCIDENT`), `title_or_work_type`, `zone`, `officer_or_conductor`, `record_date`, `score_or_count`, `remarks`, `status`, `import_job_id` |
| **`site_photographs`** | `id` (PK), `photo_code` (UK) | `project_id` FK(CASCADE), `building_id` FK(SET NULL), `idx_site_photos_proj` | `title`, `category`, `zone`, `captured_by`, `captured_at`, `file_name`, `stored_path`, `mime_type`, `file_size_bytes`, `latitude` (nullable), `longitude` (nullable), `tags_json`, `notes` |

---

## Domain D — Office Management Canonical Tables (8 Tables)

| Table | PK & Unique Constraints | Key FKs & Indexes | Core Columns |
| :--- | :--- | :--- | :--- |
| **`vendors`** | `id` (PK), `vendor_code` (UK) | `project_id` FK(SET NULL), `idx_vendors_proj` | `name`, `category`, `gstin`, `pan`, `city`, `trade_license`, `msme_udyam`, `contact_person`, `email`, `phone`, `quality_score`, `on_time_delivery_pct`, `active_po_value`, `status`, `import_job_id` |
| **`employee_records`** | `id` (PK), `emp_code` (UK) | `project_id` FK(SET NULL), `user_id` FK(SET NULL), `idx_emp_records_proj` | `name`, `email`, `phone`, `designation`, `department`, `pan`, `aadhaar_masked`, `uan`, `esic_no`, `bocw_reg`, `monthly_basic`, `monthly_allowances`, `overtime_pay`, `years_of_service`, `joining_date`, `status`, `import_job_id` |
| **`procurement_requests`** | `id` (PK), `mr_number` (UK) | `project_id` FK(CASCADE), `idx_proc_req_proj` | `material_name`, `spec`, `main_category`, `sub_category`, `wbs_code`, `target_site`, `qty`, `unit`, `required_by`, `requested_by`, `priority`, `status`, `building_id/name`, `floor_id/name`, `import_job_id` |
| **`purchase_orders`** | `id` (PK), `po_number` (UK) | `project_id` FK(CASCADE), `vendor_id` FK(SET NULL), `idx_po_proj` | `vendor_name`, `gstin`, `material_summary`, `base_amount`, `cgst_pct`, `sgst_pct`, `delivery_date`, `po_date`, `qty`, `unit`, `unit_rate`, `status`, `import_job_id` |
| **`invoices`** | `id` (PK), `bill_number` (UK) | `project_id` FK(CASCADE), `vendor_id` FK(SET NULL), `po_id` FK(SET NULL), `idx_invoices_proj` | `invoice_type`, `contractor_name`, `gstin`, `period_end`, `due_date`, `gross_value`, `retention_pct`, `mob_advance_recovery`, `gst_pct`, `tds_pct`, `utr_number`, `bank_name`, `approval_step`, `status`, `import_job_id` |
| **`payments`** | `id` (PK), `payment_code` (UK) | `project_id` FK(SET NULL), `invoice_id` FK(SET NULL), `idx_payments_proj` | `unit_number`, `payer_name`, `payment_for`, `amount`, `payment_date`, `payment_mode`, `reference_no`, `status`, `import_job_id` |
| **`financial_transactions`** | `id` (PK), `txn_code` (UK) | `project_id` FK(SET NULL), `invoice_id` FK(SET NULL), `payment_id` FK(SET NULL), `idx_fin_txn_proj` | `txn_type`, `category`, `party_name`, `debit_amount`, `credit_amount`, `gst_amount`, `tds_amount`, `account_head`, `reference_no`, `txn_date`, `status`, `remarks`, `created_by` |
| **`project_costs`** | `id` (PK), `cost_code` (UK) | `project_id` FK(CASCADE), `idx_proj_costs_proj` | `cost_head`, `wbs_code`, `description`, `budgeted_cost`, `committed_cost`, `actual_cost`, `period_month`, `recorded_date`, `source_module`, `source_record_id` |

---

## Domain E — Approval Management (4 Tables)

| Table | PK & Unique Constraints | Key FKs & Indexes | Core Columns |
| :--- | :--- | :--- | :--- |
| **`approval_workflows`** | `id` (PK), `workflow_code` (UK) | — | `name`, `approval_type`, `min_amount`, `max_amount`, `department`, `steps_json`, `sla_hours` (`48`), `is_active` (`boolean`, `true`), `created_at`, `updated_at` |
| **`approvals`** | `id` (PK), `approval_code` (UK) | `project_id` FK(SET NULL), `workflow_id` FK(SET NULL), `idx_approvals_proj_status` | `approval_type`, `title`, `department`, `authority`, `requester`, `amount_inr`, `stage`, `status`, `remarks`, `submitted_date`, `import_job_id` |
| **`approval_history`** | `id` (PK) | `approval_id` FK(CASCADE), `project_id` FK(SET NULL), `actor_user_id` FK(SET NULL), `idx_approval_hist_app` | `action`, `from_status`, `to_status`, `actor_name`, `actor_role`, `notes`, `acted_at` |
| **`approval_comments`** | `id` (PK) | `approval_id` FK(CASCADE), `project_id` FK(SET NULL), `author_user_id` FK(SET NULL), `idx_approval_comments_app` | `author_name`, `comment`, `created_at` |

---

## Domain F — CRM, Contracts & Real Estate Governance (7 Canonical + 11 `erp_*` Tables = 18 Tables)

| Table | PK & Unique Constraints | Key FKs & Indexes | Core Columns |
| :--- | :--- | :--- | :--- |
| **`clients`** | `id` (PK), `client_code` (UK) | `project_id` FK(SET NULL), `idx_clients_proj` | `name`, `company_name`, `email`, `phone`, `pan`, `gstin`, `city`, `client_type`, `residency_type`, `aadhaar4`, `gender`, `kyc`, `assigned_rm`, `status`, `import_job_id` |
| **`project_clients`** | `id` (PK), `UQ(project_id, client_code)` | `project_id` FK(CASCADE), `client_id` FK(SET NULL), `idx_proj_clients_proj` | `client_code`, `client_name`, `contract_role`, `is_primary`, `assigned_at` |
| **`leads`** | `id` (PK), `lead_code` (UK) | `project_id` FK(SET NULL), `idx_leads_proj` | `buyer_name`, `phone`, `email`, `is_nri`, `source`, `budget_cr`, `preferred_unit_type`, `stage`, `assigned_rm`, `last_contacted`, `project_name`, `cp_name`, `dnd`, `next_action`, `import_job_id` |
| **`client_contacts`** | `id` (PK), `contact_code` (UK) | `project_id` FK(SET NULL), `client_id` FK(SET NULL), `idx_contacts_proj` | `full_name`, `role_title`, `client_or_company`, `email`, `phone`, `city`, `is_primary`, `notes`, `import_job_id` |
| **`quotations`** | `id` (PK), `quote_no` (UK) | `project_id` FK(SET NULL), `idx_quotations_proj` | `buyer_name`, `unit_number`, `base_agreement_value`, `stamp_duty_pct`, `registration_fee`, `gst_pct`, `discount_amount`, `valid_until`, `status`, `quote_date`, `gender`, `floor_rise`, `parking`, `other_charges`, `import_job_id` |
| **`contracts`** | `id` (PK), `contract_code` (UK) | `project_id` FK(SET NULL), `client_id` FK(SET NULL), `document_id` FK(SET NULL), `idx_contracts_proj` | `title`, `contract_type`, `party_name`, `unit_number`, `contract_value`, `start_date`, `end_date`, `status`, `terms_summary`, `signed_at` |
| **`communications`** | `id` (PK), `comm_code` (UK) | `project_id` FK(SET NULL), `client_id` FK(SET NULL), `lead_id` FK(SET NULL), `idx_comms_proj` | `channel`, `direction`, `subject`, `message_body`, `recipient`, `sent_by`, `status`, `communicated_at` |
| **`erp_crm_followups`** | `id` (PK), `followup_code` (UK) | `project_id` FK(SET NULL) | `lead_id`, `buyer_name`, `channel`, `scheduled_date`, `notes`, `status`, `title`, `lead_name`, `done`, `import_job_id` |
| **`erp_crm_opportunities`** | `id` (PK), `opp_code` (UK) | `project_id` FK(SET NULL) | `title`, `client_name`, `unit_type`, `expected_value`, `probability_pct`, `expected_close_date`, `stage`, `owner`, `import_job_id` |
| **`erp_crm_transactions`** | `id` (PK), `demand_no` (UK) | `project_id` FK(SET NULL) | `booking_no`, `buyer_name`, `unit_number`, `milestone_name`, `milestone_pct`, `demand_amount`, `received_amount`, `payment_mode`, `bank_name`, `due_date`, `status`, `txn_ref`, `proof_file`, `project_name`, `import_job_id` |
| **`erp_re_properties`** | `id` (PK), `property_code` (UK) | `project_id` FK(SET NULL) | `property_name`, `property_type`, `city`, `address`, `total_floors`, `total_units`, `total_area_sqft`, `rera_reg_no`, `status`, `import_job_id` |
| **`erp_re_units`** | `id` (PK), `UQ(project_id, unit_number)` | `project_id` FK(SET NULL) | `property_code`, `unit_number`, `tower_wing`, `floor`, `configuration`, `carpet_sqft`, `base_price`, `facing`, `status`, `buyer_name`, `project_name`, `rate_per_sqft`, `parking`, `unit_type`, `import_job_id` |
| **`erp_re_sales_rentals`** | `id` (PK), `record_code` (UK) | `project_id` FK(SET NULL) | `record_kind` (`SALE`/`RENTAL`), `unit_number`, `party_name`, `party_phone`, `party_email`, `start_date`, `end_date`, `contract_amount`, `monthly_rent`, `deposit_amount`, `status`, `import_job_id` |
| **`erp_crm_statutory_config`** | `id` (PK) | Global singleton (`'DEFAULT'`) | `gst` (`5`), `gst_c` (`12`), `mclr` (`9.0`), `esc` (`70`), `reg_cap` (`30000`), `cp` (`2.0`), `updated_at` |
| **`erp_crm_project_rates`** | `id` (PK), `name` (UK) | `project_id` FK(SET NULL) | `loc`, `ward`, `rera`, `rate`, `rr` (Ready Reckoner), `st_m`, `st_f`, `slab_pct`, `poss_date` |
| **`erp_crm_bookings`** | `id` (PK), `booking_no` (UK) | `project_id` FK(SET NULL) | `booking_date`, `customer`, `co_applicant`, `unit_number`, `av`, `paid`, `fund`, `bank`, `loan`, `afs`, `approved`, `draft_file`, `maha_rera_reg_no`, `pan_no`, `kyc_verified`, `aadhaar_uploaded`, `pan_uploaded` |
| **`erp_crm_loans`** | `id` (PK) | `project_id` FK(SET NULL) | `booking_id`, `customer`, `unit_number`, `bank`, `dsa`, `sanctioned`, `disbursed`, `noc`, `tripartite`, `status` |
| **`erp_crm_handovers`** | `id` (PK) | `project_id` FK(SET NULL) | `unit_number`, `customer`, `dues`, `oc`, `elec`, `fire`, `status`, `key_handover_date` |
| **`erp_crm_tickets`** | `id` (PK), `ticket_no` (UK) | `project_id` FK(SET NULL) | `unit_number`, `customer`, `cat`, `desc`, `staff`, `reported_date`, `priority`, `status` |

---

## Domain G — BIM & 3D Project Management (9 Tables)

| Table | PK & Unique Constraints | Key FKs & Indexes | Core Columns |
| :--- | :--- | :--- | :--- |
| **`bim_models`** | `id` (PK), `model_code` (UK) | `project_id` FK(CASCADE), `idx_bim_models_proj` | `name`, `discipline`, `source_format`, `file_name`, `stored_path`, `file_size_bytes`, `current_version`, `active_status`, `total_components`, `bounding_box_json`, `scene_config_json`, `created_by` |
| **`bim_buildings`** | `id` (PK) | `project_id` FK(CASCADE), `bim_model_id` FK(SET NULL), `project_building_id` FK(SET NULL), `idx_bim_bldgs_proj` | `building_code`, `name`, `building_type`, `floors_count`, `basements_count`, `position_x`, `position_z`, `width_m`, `depth_m`, `floor_height_m`, `progress_pct`, `geometry_json` |
| **`bim_floors`** | `id` (PK) | `project_id` FK(CASCADE), `bim_building_id` FK(CASCADE), `building_floor_id` FK(SET NULL), `idx_bim_floors_bldg` | `floor_code`, `floor_number`, `label`, `elevation_m`, `height_m`, `progress_pct`, `status`, `geometry_json` |
| **`bim_components`** | `id` (PK), `UQ(bim_model_id, component_guid)` | `project_id` FK(CASCADE), `bim_model_id` FK(CASCADE), `bim_building_id` FK(SET NULL), `bim_floor_id` FK(SET NULL), `idx_bim_comp_proj` | `component_guid`, `element_type`, `label`, `material_spec`, `wbs_code`, `boq_code`, `transform_json`, `dimensions_json`, `status`, `progress_pct` |
| **`uploaded_drawings`** | `id` (PK), `drawing_code` (UK) | `project_id` FK(CASCADE), `idx_uploaded_drawings_proj` | `title`, `discipline`, `file_format`, `file_name`, `stored_path`, `mime_type`, `file_size_bytes`, `revision`, `analysis_status`, `parsed_summary_json`, `uploaded_by` |
| **`model_versions`** | `id` (PK) | `project_id` FK(CASCADE), `bim_model_id` FK(CASCADE), `source_drawing_id` FK(SET NULL), `idx_model_versions_model` | `version_tag`, `version_number`, `change_summary`, `snapshot_json`, `created_by` |
| **`component_progress`** | `id` (PK) | `project_id` FK(CASCADE), `bim_component_id` FK(CASCADE), `idx_comp_progress_comp` | `inspection_status`, `completion_pct`, `recorded_by`, `notes`, `recorded_at` |
| **`model_metadata`** | `id` (PK), `UQ(bim_model_id, meta_key)` | `project_id` FK(CASCADE), `bim_model_id` FK(CASCADE), `idx_model_meta_proj` | `meta_key`, `meta_category`, `meta_value_json`, `updated_at` |
| **`bim_progress_snapshots`** | `id` (PK) | `project_id` FK(CASCADE), `idx_bim_snap_proj` | `snapshot_label`, `recorded_at`, `recorded_by`, `overall_pct`, `planned_pct`, `building_states_json`, `floor_states_json`, `notes` |

---

## Domain H — Task & Scheduling (6 Tables)

| Table | PK & Unique Constraints | Key FKs & Indexes | Core Columns |
| :--- | :--- | :--- | :--- |
| **`tasks`** | `id` (PK) | `project_id` FK(CASCADE), `idx_proj_tasks_proj` | `task_code`, `building_id`, `floor_id`, `element_id`, `element_label`, `title`, `description`, `department`, `assigned_employee`, `priority`, `start_date`, `due_date`, `status`, `estimated_cost`, `actual_cost`, `dependencies_json`, `attachments_json`, `comments_json`, `completion_pct` |
| **`task_assignments`** | `id` (PK) | `project_id` FK(CASCADE), `task_id` FK(CASCADE), `user_id` FK(SET NULL), `idx_task_assign_task` | `emp_code`, `assignee_name`, `role_in_task`, `assigned_hours`, `status`, `assigned_at` |
| **`task_dependencies`** | `id` (PK), `UQ(task_id, depends_on_task_id)` | `project_id` FK(CASCADE), `task_id` FK(CASCADE), `depends_on_task_id` FK(CASCADE), `idx_task_deps_proj` | `dependency_type` (`FS`), `lag_days`, `created_at` |
| **`project_schedules`** | `id` (PK), `UQ(project_id, wbs_code)` | `project_id` FK(CASCADE), `idx_proj_sched_proj` | `wbs_code`, `name`, `start_month`, `duration_months`, `progress`, `weight_pct`, `is_critical`, `owner`, `status`, `start_date`, `finish_date`, `import_job_id` |
| **`task_comments`** | `id` (PK) | `project_id` FK(CASCADE), `task_id` FK(CASCADE), `author_user_id` FK(SET NULL), `idx_task_comments_task` | `author_name`, `comment`, `created_at` |
| **`project_progress_history`** | `id` (PK) | `project_id` FK(CASCADE), `idx_prog_hist_proj_date` | `recorded_date`, `planned_pct`, `actual_pct`, `earned_value`, `actual_cost`, `notes`, `recorded_by` |

---

## Supporting Enterprise Import & Operational Tables (14 Additional Tables)

### Bulk Excel/CSV Import Engine (3 Tables)
- **`import_jobs`**: `id` (PK), `entity_key`, `module_key`, `module_name`, `entity_label`, `project_id` FK(SET NULL), `project_name`, `file_name`, `file_ext`, `file_size_bytes`, `file_sha256`, `stored_file_path`, `duplicate_strategy`, `commit_mode`, `column_mapping_json`, `total_rows`, `valid_rows`, `invalid_rows`, `duplicate_rows`, `inserted_rows`, `updated_rows`, `skipped_rows`, `failed_rows`, `status`, `error_summary`, `imported_by_user_id` FK(SET NULL), `imported_by_username`, `imported_by_name`, `started_at`, `completed_at`. (`idx_import_jobs_time`, `idx_import_jobs_entity`).
- **`import_job_items`**: `id` (PK), `job_id` FK(CASCADE), `row_number`, `record_key`, `action`, `status`, `raw_data_json`, `mapped_data_json`, `error_message`, `created_at`. (`idx_import_items_job`).
- **`import_validation_errors`**: `id` (PK), `job_id` FK(CASCADE), `row_number`, `field_name`, `excel_column`, `raw_value`, `error_code`, `error_message`, `created_at`. (`idx_import_errors_job`).

### Operational HR, Commercial, Inventory & Technical Registers (11 Tables)
- **`erp_attendance`**: `id` (PK), `project_id` FK(SET NULL), `attendance_key` (UK), `emp_code`, `employee_name`, `department`, `attendance_date`, `status`, `check_in`, `check_out`, `shift`, `overtime_hours`, `remarks`, `import_job_id`.
- **`erp_payroll`**: `id` (PK), `project_id` FK(SET NULL), `payroll_code` (UK), `emp_code`, `employee_name`, `department`, `pay_period`, `basic_salary`, `allowances`, `overtime_pay`, `deductions`, `net_salary`, `payment_status`, `import_job_id`.
- **`erp_leave_requests`**: `id` (PK), `project_id` FK(SET NULL), `leave_code` (UK), `emp_code`, `employee_name`, `leave_type`, `start_date`, `end_date`, `days_count`, `reason`, `status`, `import_job_id`.
- **`erp_boq_items`**: `id` (PK), `project_id` FK(CASCADE), `UQ(project_id, boq_code)`, `is_code`, `description`, `category`, `discipline`, `unit`, `boq_qty`, `executed_qty`, `rate`, `actual_rate`, `drawing_ref`, `import_job_id`.
- **`erp_tenders`**: `id` (PK), `project_id` FK(CASCADE), `tender_no` (UK), `package_title`, `issuing_authority`, `estimated_value`, `emd_amount`, `submission_date`, `status`, `win_prob_pct`, `client_budget`, `commercial_lead`, `import_job_id`.
- **`erp_variation_orders`**: `id` (PK), `project_id` FK(CASCADE), `vo_number` (UK), `title`, `reason`, `amount`, `claimed_amount`, `impact_days`, `status`, `import_job_id`.
- **`erp_mb_entries`**: `id` (PK), `project_id` FK(CASCADE), `mb_number` (UK), `boq_code`, `wir_ref`, `location_grid`, `description`, `nos`, `length`, `width`, `height`, `unit`, `recorded_date`, `import_job_id`.
- **`erp_stock_transactions`**: `id` (PK), `project_id` FK(SET NULL), `txn_code` (UK), `item_code`, `item_name`, `txn_type`, `qty`, `unit`, `source_location`, `target_location`, `reference_no`, `txn_date`, `recorded_by`, `remarks`, `import_job_id`.
- **`erp_work_orders`**: `id` (PK), `project_id` FK(CASCADE), `wo_number` (UK), `contractor_name`, `gstin`, `scope`, `supply_split`, `measurement_standard`, `retention_pct`, `mob_advance_pct`, `contract_value`, `certified_to_date`, `status`, `import_job_id`.
- **`erp_subcontractors`**: `id` (PK), `project_id` FK(SET NULL), `subcontractor_code` (UK), `company_name`, `trade`, `contact_person`, `email`, `phone`, `gstin`, `pan`, `contract_value`, `quality_rating`, `status`, `import_job_id`.
- **`erp_equipment_maintenance`**: `id` (PK), `project_id` FK(SET NULL), `maintenance_code` (UK), `asset_code`, `equipment_name`, `maintenance_type`, `scheduled_date`, `completed_date`, `cost_inr`, `technician`, `notes`, `status`, `import_job_id`.
- **`erp_documents`**: `id` (PK), `project_id` FK(CASCADE), `doc_number` (UK), `title`, `category`, `revision`, `issued_by`, `issue_date`, `status`, `import_job_id`.

*(Exact count check: 13 Domain A + 9 Domain B + 9 Domain C + 8 Domain D + 4 Domain E + 19 Domain F/RE/CRM + 9 Domain G + 6 Domain H + 3 Import + 12 Operational = **92 tables** total in `src/db/schema.ts`.)*
