# SAM'S Construction ERP — Complete Database ER Diagram

> **Source Truth**: Reverse-engineered directly from `/src/db/schema.ts` (**92 `pgTable` definitions** and **9 explicit Drizzle relation sets**) plus `/src/db/drizzle.config.ts` and `/src/db/index.ts`.
> **Legend**: `PK` = Primary Key, `FK` = Foreign Key, `UK` = Unique / Unique Index, `*` = Nullable (otherwise `NOT NULL`). Notice how `projects.id` serves as the central hub connecting all 8 ERP modules.

---

## 1. Cross-Module Master Entity Overview

```mermaid
erDiagram
    roles ||--o{ users : assigns
    departments ||--o{ users : houses
    users ||--o| employees : has_hr_profile
    users ||--o| admin_accounts : elevates_to
    users ||--o{ user_sessions : opens
    users ||--o{ user_permissions : overrides
    roles ||--o{ role_permissions : grants
    modules ||--o{ role_permissions : scopes
    modules ||--o{ user_permissions : overrides
    permissions ||--o{ role_permissions : defines
    permissions ||--o{ user_permissions : defines

    project_types ||--o{ projects : classifies
    projects ||--o{ project_employees : staffs
    projects ||--o{ project_clients : links
    projects ||--o{ project_buildings : contains
    project_buildings ||--o{ building_floors : divides
    projects ||--o{ project_documents : stores
    projects ||--o{ project_budgets : allocates
    projects ||--o{ project_milestones : tracks
    projects ||--o{ project_location_logs : geofences
    projects ||--o{ project_schedules : schedules
    projects ||--o{ project_progress_history : snapshots

    projects ||--o{ tasks : decomposes
    tasks ||--o{ task_assignments : assigns
    tasks ||--o{ task_dependencies : depends_on
    tasks ||--o{ task_comments : discusses

    projects ||--o{ bim_models : models
    bim_models ||--o{ bim_buildings : groups
    bim_buildings ||--o{ bim_floors : levels
    bim_models ||--o{ bim_components : instances
    bim_components ||--o{ component_progress : inspects
    bim_models ||--o{ model_versions : versions
    bim_models ||--o{ model_metadata : describes
    projects ||--o{ uploaded_drawings : parses
    projects ||--o{ bim_progress_snapshots : captures

    projects ||--o{ procurement_requests : requisitions
    projects ||--o{ purchase_orders : orders
    vendors ||--o{ purchase_orders : fulfills
    projects ||--o{ invoices : bills
    invoices ||--o{ payments : settles
    invoices ||--o{ financial_transactions : posts
    payments ||--o{ financial_transactions : posts
    projects ||--o{ project_costs : tracks

    projects ||--o{ daily_progress_reports : logs
    projects ||--o{ site_expenses : incurs
    projects ||--o{ site_employees : deploys
    projects ||--o{ site_equipment : operates
    materials ||--o{ material_consumption : consumes
    projects ||--o{ quality_inspections : inspects
    projects ||--o{ hse_records : audits
    projects ||--o{ site_photographs : captures

    approval_workflows ||--o{ approvals : governs
    approvals ||--o{ approval_history : traces
    approvals ||--o{ approval_comments : discusses

    clients ||--o{ project_clients : participates
    clients ||--o{ client_contacts : contacts
    clients ||--o{ contracts : signs
    clients ||--o{ communications : receives
    leads ||--o{ communications : receives
    projects ||--o{ import_jobs : ingests
    import_jobs ||--o{ import_job_items : audits_rows
    import_jobs ||--o{ import_validation_errors : logs_errors
```

---

## 2. Domain A — User Management, RBAC, Sessions & Audit Logging (12 Tables)

```mermaid
erDiagram
    roles {
        text id PK
        text name UK
        text slug UK
        text description
        integer is_system
        integer is_super_admin
        text created_at
        text updated_at
    }
    departments {
        text id PK
        text name UK
        text code UK
        text head_name
        text description
        text created_at
    }
    modules {
        text id PK
        text module_key UK
        text name
        text category
        text description
        integer display_order
        integer is_active
        text created_at
    }
    permissions {
        text id PK
        text action_key UK
        text label
        text description
    }
    role_permissions {
        text id PK
        text role_id FK
        text module_id FK
        text permission_id FK
        integer allowed
        text updated_at
    }
    users {
        text id PK
        text uid UK "nullable"
        text username UK
        text email UK
        text full_name
        text password_salt
        text password_hash
        text role_id FK
        text role_name
        text department_id FK "nullable"
        text organization
        text city
        text phone
        text emp_code
        text designation
        text rera_signatory_id
        text bio
        text status
        integer account_completed
        integer is_super_admin
        text last_login_at "nullable"
        text last_active_at "nullable"
        text created_at
        text updated_at
    }
    user_sessions {
        text id PK
        text user_id FK
        text portal
        text ip_address
        text user_agent
        text status
        text login_at
        text last_active_at
        text logout_at "nullable"
        text expires_at
    }
    employees {
        text id PK
        text user_id FK
        text employee_id UK
        text full_name
        text email
        text phone
        text department
        text designation
        text assigned_project_id "nullable"
        text assigned_project_name
        text assigned_site
        text role_id FK
        text status
        text joining_date
        text last_login_at "nullable"
        text created_at
        text updated_at
    }
    admin_accounts {
        text id PK
        text user_id FK
        text employee_id
        text department
        text designation
        text admin_level
        text status
        text created_by_user_id FK "nullable"
        text created_at
        text updated_at
    }
    user_permissions {
        text id PK
        text user_id FK
        text module_id FK
        text permission_id FK
        integer allowed
        text granted_by_user_id FK "nullable"
        text updated_at
    }
    login_attempts {
        text id PK
        text login_identifier
        text portal
        text ip_address
        integer success
        text failure_reason "nullable"
        text attempted_at
    }
    user_activity_logs {
        text id PK
        text user_id FK
        text username
        text user_name
        text employee_id
        text module_key
        text module_name
        text action_type
        text description
        text project_id "nullable"
        text project_name "nullable"
        text site_name "nullable"
        text record_id "nullable"
        text ip_address
        text created_at
    }
    audit_logs {
        text id PK
        text actor_user_id FK "nullable"
        text actor_username
        text action
        text module
        text record_id "nullable"
        text previous_value "nullable"
        text updated_value "nullable"
        text result
        text ip_address
        text created_at
    }

    roles ||--o{ role_permissions : has
    modules ||--o{ role_permissions : scoped_by
    permissions ||--o{ role_permissions : defines
    roles ||--o{ users : assigned_to
    departments |o--o{ users : contains
    roles ||--o{ employees : holds_role
    users ||--|| employees : links_1to1
    users ||--o| admin_accounts : elevates_1to1
    users ||--o{ admin_accounts : created_by
    users ||--o{ user_sessions : creates
    users ||--o{ user_permissions : overrides
    users ||--o{ user_permissions : granted_by
    modules ||--o{ user_permissions : scoped_by
    permissions ||--o{ user_permissions : defines
    users ||--o{ user_activity_logs : performs
    users |o--o{ audit_logs : executes
```

---

## 3. Domain B & H — Centralized Projects, Spatial Structures & Scheduling (15 Tables)

```mermaid
erDiagram
    project_types {
        text id PK
        text code UK
        text name UK
        text category
        text default_control_mode
        integer default_duration_months
        text description
        text created_at
    }
    projects {
        text id PK
        text code UK
        text name
        text city
        text location
        text site_name
        text status
        integer progress
        integer workforce_count
        integer pending_approvals_count
        integer is_custom
        double latitude "nullable"
        double longitude "nullable"
        text formatted_address "nullable"
        text place_id "nullable"
        integer geofence_radius_m
        text geocoded_at "nullable"
        text project_type_id FK "nullable"
        text type
        text configuration
        double bua_sqm
        integer floors
        integer basements
        integer duration_months
        integer current_month
        text start_date
        text target_date
        double baseline_budget
        double actual_cost
        text control_mode
        text grade
        integer work_days_per_week
        text category
        text client_name
        text client_id
        text project_manager
        text department
        text priority
        text description
        text site_address
        double land_area_sqm
        double construction_area_sqm
        integer num_buildings
        integer num_blocks
        integer num_apartments
        integer num_villas
        integer parking_capacity
        double landscape_area_sqm
        text road_infra_details
        text scope
        text specifications
        text custom_fields_json
        text assigned_employees_json
        integer is_illustrative
        integer is_township
        text created_by_user_id FK "nullable"
        text created_at
        text updated_at
    }
    project_employees {
        text id PK
        text project_id FK
        text user_id FK "nullable"
        text emp_code
        text employee_name
        text role_on_project
        text department
        double allocation_pct
        text assigned_at
        text status
    }
    project_buildings {
        text id PK
        text project_id FK
        text building_code
        text name
        text building_type
        integer floors
        integer basements
        integer apartments_per_floor
        double position_x
        double position_z
        double width_m
        double depth_m
        double floor_height_m
        integer progress_pct
        text status
        text metadata_json
        text created_at
        text updated_at
    }
    building_floors {
        text id PK
        text project_id FK
        text building_id FK
        text floor_code
        integer floor_number
        text label
        double elevation_m
        double area_sqm
        text slab_status
        integer progress_pct
        text structural_status
        text mep_status
        text finishing_status
        text metadata_json
        text created_at
        text updated_at
    }
    project_documents {
        text id PK
        text project_id FK
        text doc_code
        text title
        text category
        text file_name
        text stored_path
        text mime_type
        integer file_size_bytes
        text revision
        text uploaded_by
        text uploaded_by_user_id FK "nullable"
        text notes
        text approval_status
        text created_at
        text updated_at
    }
    project_budgets {
        text id PK
        text project_id FK
        text budget_code
        text fiscal_year
        text category
        text wbs_code
        double approved_amount
        double revised_amount
        double committed_amount
        double spent_amount
        text currency
        text status
        text notes
        text approved_by
        text created_at
        text updated_at
    }
    project_milestones {
        text id PK
        text project_id FK
        text code
        text title
        double baseline_month
        double forecast_month
        text status
        text contract_penalty_note
        text phase_id
        text target_date
        text forecast_date
        text import_job_id "nullable"
        text created_at
        text updated_at
    }
    project_location_logs {
        text id PK
        text project_id FK
        text project_name
        text user_id FK
        text username
        text full_name
        text employee_id
        text event_type
        double latitude
        double longitude
        double accuracy_m "nullable"
        double distance_from_site_m "nullable"
        integer inside_geofence
        text resolved_address "nullable"
        text notes "nullable"
        text tracked_at
    }
    tasks {
        text id PK
        text task_code
        text project_id FK
        text building_id
        text floor_id
        text element_id
        text element_label
        text title
        text description
        text department
        text assigned_employee
        text priority
        text start_date
        text due_date
        text status
        double estimated_cost
        double actual_cost
        text dependencies_json
        text attachments_json
        text comments_json
        integer completion_pct
        text created_at
        text updated_at
    }
    task_assignments {
        text id PK
        text project_id FK
        text task_id FK
        text user_id FK "nullable"
        text emp_code
        text assignee_name
        text role_in_task
        double assigned_hours
        text status
        text assigned_at
    }
    task_dependencies {
        text id PK
        text project_id FK
        text task_id FK
        text depends_on_task_id FK
        text dependency_type
        integer lag_days
        text created_at
    }
    project_schedules {
        text id PK
        text project_id FK
        text wbs_code
        text name
        double start_month
        double duration_months
        double progress
        double weight_pct
        integer is_critical
        text owner
        text status
        text start_date
        text finish_date
        text import_job_id "nullable"
        text created_at
        text updated_at
    }
    task_comments {
        text id PK
        text project_id FK
        text task_id FK
        text author_user_id FK "nullable"
        text author_name
        text comment
        text created_at
    }
    project_progress_history {
        text id PK
        text project_id FK
        text recorded_date
        double planned_pct
        double actual_pct
        double earned_value
        double actual_cost
        text notes
        text recorded_by
        text created_at
    }

    project_types |o--o{ projects : types
    projects ||--o{ project_employees : staffs
    projects ||--o{ project_buildings : contains
    project_buildings ||--o{ building_floors : contains
    projects ||--o{ building_floors : indexes
    projects ||--o{ project_documents : stores
    projects ||--o{ project_budgets : funds
    projects ||--o{ project_milestones : tracks
    projects ||--o{ project_location_logs : logs_gps
    projects ||--o{ tasks : contains
    projects ||--o{ task_assignments : scopes
    tasks ||--o{ task_assignments : assigns
    tasks ||--o{ task_dependencies : successor
    tasks ||--o{ task_dependencies : predecessor
    projects ||--o{ project_schedules : schedules
    tasks ||--o{ task_comments : holds
    projects ||--o{ project_progress_history : tracks_ev
```

---

## 4. Domain C & G — Site Operations & 3D BIM Management (18 Tables)

```mermaid
erDiagram
    daily_progress_reports {
        text id PK
        text project_id FK
        text dpr_code UK
        text dpr_date
        text shift
        text weather
        integer masons
        integer bar_benders
        integer carpenters
        integer helpers
        integer mep_techs
        text activity_summary
        text achieved_qty
        text delay_note
        text building_id
        text building_name
        text floor_id
        text floor_name
        text import_job_id "nullable"
        text created_at
        text updated_at
    }
    site_expenses {
        text id PK
        text project_id FK "nullable"
        text vendor_id FK "nullable"
        text expense_code UK
        text expense_scope
        text category
        text vendor_name
        text department
        text description
        double amount
        double gst_amount
        text expense_date
        text paid_by
        text approval_status
        text payment_status
        text import_job_id "nullable"
        text created_at
        text updated_at
    }
    site_employees {
        text id PK
        text project_id FK
        text worker_code UK
        text worker_name
        text trade
        text contractor_name
        text shift
        double daily_wage
        text phone
        text bocw_id
        text attendance_status
        text work_date
        text import_job_id "nullable"
        text created_at
        text updated_at
    }
    site_equipment {
        text id PK
        text project_id FK
        text asset_code UK
        text name
        text category
        text make_model
        text assigned_staff
        double daily_rate_inr
        double utilization_pct
        text next_service_date
        text status
        text import_job_id "nullable"
        text created_at
        text updated_at
    }
    materials {
        text id PK
        text project_id FK "nullable"
        text item_code UK
        text item_name
        text spec
        text category
        text unit
        double central_yard_qty
        double site_a_qty
        double site_b_qty
        double reorder_threshold
        text import_job_id "nullable"
        text created_at
        text updated_at
    }
    material_consumption {
        text id PK
        text project_id FK
        text material_id FK "nullable"
        text consumption_code UK
        text material_name
        text category
        text unit
        text wbs_code
        double theoretical_qty
        double actual_issued_qty
        double consumed_qty
        double wastage_pct
        text log_date
        text qa_status
        text import_job_id "nullable"
        text created_at
        text updated_at
    }
    quality_inspections {
        text id PK
        text project_id FK
        text record_type
        text ref_no UK
        text title_or_material
        text location
        text inspector_or_supplier
        text inspection_date
        text metric_value
        text severity
        text root_cause
        text status
        text import_job_id "nullable"
        text created_at
        text updated_at
    }
    hse_records {
        text id PK
        text project_id FK
        text record_type
        text ref_no UK
        text title_or_work_type
        text zone
        text officer_or_conductor
        text record_date
        double score_or_count
        text remarks
        text status
        text import_job_id "nullable"
        text created_at
        text updated_at
    }
    site_photographs {
        text id PK
        text project_id FK
        text building_id FK "nullable"
        text photo_code UK
        text title
        text category
        text zone
        text captured_by
        text captured_at
        text file_name
        text stored_path
        text mime_type
        integer file_size_bytes
        double latitude "nullable"
        double longitude "nullable"
        text tags_json
        text notes
        text created_at
    }
    bim_models {
        text id PK
        text project_id FK
        text model_code UK
        text name
        text discipline
        text source_format
        text file_name
        text stored_path
        integer file_size_bytes
        integer current_version
        text active_status
        integer total_components
        text bounding_box_json
        text scene_config_json
        text created_by
        text created_at
        text updated_at
    }
    bim_buildings {
        text id PK
        text project_id FK
        text bim_model_id FK "nullable"
        text project_building_id FK "nullable"
        text building_code
        text name
        text building_type
        integer floors_count
        integer basements_count
        double position_x
        double position_z
        double width_m
        double depth_m
        double floor_height_m
        integer progress_pct
        text geometry_json
        text created_at
        text updated_at
    }
    bim_floors {
        text id PK
        text project_id FK
        text bim_building_id FK
        text building_floor_id FK "nullable"
        text floor_code
        integer floor_number
        text label
        double elevation_m
        double height_m
        integer progress_pct
        text status
        text geometry_json
        text created_at
        text updated_at
    }
    bim_components {
        text id PK
        text project_id FK
        text bim_model_id FK
        text bim_building_id FK "nullable"
        text bim_floor_id FK "nullable"
        text component_guid
        text element_type
        text label
        text material_spec
        text wbs_code
        text boq_code
        text transform_json
        text dimensions_json
        text status
        integer progress_pct
        text created_at
        text updated_at
    }
    uploaded_drawings {
        text id PK
        text project_id FK
        text drawing_code UK
        text title
        text discipline
        text file_format
        text file_name
        text stored_path
        text mime_type
        integer file_size_bytes
        text revision
        text analysis_status
        text parsed_summary_json
        text uploaded_by
        text created_at
        text updated_at
    }
    model_versions {
        text id PK
        text project_id FK
        text bim_model_id FK
        text version_tag
        integer version_number
        text change_summary
        text snapshot_json
        text source_drawing_id FK "nullable"
        text created_by
        text created_at
    }
    component_progress {
        text id PK
        text project_id FK
        text bim_component_id FK
        text inspection_status
        integer completion_pct
        text recorded_by
        text notes
        text recorded_at
    }
    model_metadata {
        text id PK
        text project_id FK
        text bim_model_id FK
        text meta_key
        text meta_category
        text meta_value_json
        text updated_at
    }
    bim_progress_snapshots {
        text id PK
        text project_id FK
        text snapshot_label
        text recorded_at
        text recorded_by
        double overall_pct
        double planned_pct
        text building_states_json
        text floor_states_json
        text notes
    }

    materials |o--o{ material_consumption : consumed_in
    bim_models |o--o{ bim_buildings : defines
    bim_buildings ||--o{ bim_floors : splits
    bim_models ||--o{ bim_components : contains
    bim_buildings |o--o{ bim_components : contains
    bim_floors |o--o{ bim_components : hosts
    bim_components ||--o{ component_progress : tracks
    bim_models ||--o{ model_versions : revisions
    uploaded_drawings |o--o{ model_versions : generates
    bim_models ||--o{ model_metadata : stores
```

---

## 5. Domain D & E — Office Management, Procurement, Finance & Approvals (12 Tables)

```mermaid
erDiagram
    vendors {
        text id PK
        text project_id FK "nullable"
        text vendor_code UK
        text name
        text category
        text gstin
        text pan
        text city
        text trade_license
        text msme_udyam
        text contact_person
        text email
        text phone
        double quality_score
        double on_time_delivery_pct
        double active_po_value
        text status
        text import_job_id "nullable"
        text created_at
        text updated_at
    }
    employee_records {
        text id PK
        text project_id FK "nullable"
        text user_id FK "nullable"
        text emp_code UK
        text name
        text email
        text phone
        text designation
        text department
        text pan
        text aadhaar_masked
        text uan
        text esic_no
        text bocw_reg
        double monthly_basic
        double monthly_allowances
        double overtime_pay
        double years_of_service
        text joining_date
        text status
        text import_job_id "nullable"
        text created_at
        text updated_at
    }
    procurement_requests {
        text id PK
        text project_id FK
        text mr_number UK
        text material_name
        text spec
        text main_category
        text sub_category
        text wbs_code
        text target_site
        double qty
        text unit
        text required_by
        text requested_by
        text priority
        text status
        text building_id
        text building_name
        text floor_id
        text floor_name
        text import_job_id "nullable"
        text created_at
        text updated_at
    }
    purchase_orders {
        text id PK
        text project_id FK
        text vendor_id FK "nullable"
        text po_number UK
        text vendor_name
        text gstin
        text material_summary
        double base_amount
        double cgst_pct
        double sgst_pct
        text delivery_date
        text po_date
        double qty
        text unit
        double unit_rate
        text status
        text import_job_id "nullable"
        text created_at
        text updated_at
    }
    invoices {
        text id PK
        text project_id FK
        text vendor_id FK "nullable"
        text po_id FK "nullable"
        text bill_number UK
        text invoice_type
        text contractor_name
        text gstin
        text period_end
        text due_date
        double gross_value
        double retention_pct
        double mob_advance_recovery
        double gst_pct
        double tds_pct
        text utr_number
        text bank_name
        integer approval_step
        text status
        text import_job_id "nullable"
        text created_at
        text updated_at
    }
    payments {
        text id PK
        text project_id FK "nullable"
        text invoice_id FK "nullable"
        text payment_code UK
        text unit_number
        text payer_name
        text payment_for
        double amount
        text payment_date
        text payment_mode
        text reference_no
        text status
        text import_job_id "nullable"
        text created_at
        text updated_at
    }
    financial_transactions {
        text id PK
        text project_id FK "nullable"
        text txn_code UK
        text txn_type
        text category
        text party_name
        text invoice_id FK "nullable"
        text payment_id FK "nullable"
        double debit_amount
        double credit_amount
        double gst_amount
        double tds_amount
        text account_head
        text reference_no
        text txn_date
        text status
        text remarks
        text created_by
        text created_at
        text updated_at
    }
    project_costs {
        text id PK
        text project_id FK
        text cost_code UK
        text cost_head
        text wbs_code
        text description
        double budgeted_cost
        double committed_cost
        double actual_cost
        text period_month
        text recorded_date
        text source_module
        text source_record_id
        text created_at
        text updated_at
    }
    approval_workflows {
        text id PK
        text workflow_code UK
        text name
        text approval_type
        double min_amount
        double max_amount
        text department
        text steps_json
        integer sla_hours
        boolean is_active
        text created_at
        text updated_at
    }
    approvals {
        text id PK
        text project_id FK "nullable"
        text workflow_id FK "nullable"
        text approval_code UK
        text approval_type
        text title
        text department
        text authority
        text requester
        double amount_inr
        text stage
        text status
        text remarks
        text submitted_date
        text import_job_id "nullable"
        text created_at
        text updated_at
    }
    approval_history {
        text id PK
        text approval_id FK
        text project_id FK "nullable"
        text action
        text from_status
        text to_status
        text actor_user_id FK "nullable"
        text actor_name
        text actor_role
        text notes
        text acted_at
    }
    approval_comments {
        text id PK
        text approval_id FK
        text project_id FK "nullable"
        text author_user_id FK "nullable"
        text author_name
        text comment
        text created_at
    }

    vendors |o--o{ purchase_orders : supplies
    vendors |o--o{ invoices : bills
    purchase_orders |o--o{ invoices : invoiced_against
    invoices |o--o{ payments : settled_by
    invoices |o--o{ financial_transactions : posts_to
    payments |o--o{ financial_transactions : posts_to
    approval_workflows |o--o{ approvals : routes
    approvals ||--o{ approval_history : audits
    approvals ||--o{ approval_comments : discusses
```

---

## 6. Domain F & Supporting ERP / Real Estate / Import Tables (35 Tables)

```mermaid
erDiagram
    clients {
        text id PK
        text project_id FK "nullable"
        text client_code UK
        text name
        text company_name
        text email
        text phone
        text pan
        text gstin
        text city
        text client_type
        text residency_type
        text aadhaar4
        text gender
        text kyc
        text assigned_rm
        text status
        text import_job_id "nullable"
        text created_at
        text updated_at
    }
    project_clients {
        text id PK
        text project_id FK
        text client_id FK "nullable"
        text client_code
        text client_name
        text contract_role
        integer is_primary
        text assigned_at
    }
    leads {
        text id PK
        text project_id FK "nullable"
        text lead_code UK
        text buyer_name
        text phone
        text email
        integer is_nri
        text source
        double budget_cr
        text preferred_unit_type
        text stage
        text assigned_rm
        text last_contacted
        text project_name
        text cp_name
        text dnd
        text next_action
        text import_job_id "nullable"
        text created_at
        text updated_at
    }
    client_contacts {
        text id PK
        text project_id FK "nullable"
        text client_id FK "nullable"
        text contact_code UK
        text full_name
        text role_title
        text client_or_company
        text email
        text phone
        text city
        integer is_primary
        text notes
        text import_job_id "nullable"
        text created_at
        text updated_at
    }
    quotations {
        text id PK
        text project_id FK "nullable"
        text quote_no UK
        text buyer_name
        text unit_number
        double base_agreement_value
        double stamp_duty_pct
        double registration_fee
        double gst_pct
        double discount_amount
        text valid_until
        text status
        text quote_date
        text gender
        double floor_rise
        double parking
        double other_charges
        text import_job_id "nullable"
        text created_at
        text updated_at
    }
    contracts {
        text id PK
        text project_id FK "nullable"
        text contract_code UK
        text title
        text contract_type
        text client_id FK "nullable"
        text party_name
        text unit_number
        double contract_value
        text start_date
        text end_date
        text status
        text terms_summary
        text document_id FK "nullable"
        text signed_at
        text created_at
        text updated_at
    }
    communications {
        text id PK
        text project_id FK "nullable"
        text comm_code UK
        text client_id FK "nullable"
        text lead_id FK "nullable"
        text channel
        text direction
        text subject
        text message_body
        text recipient
        text sent_by
        text status
        text communicated_at
        text created_at
    }
    import_jobs {
        text id PK
        text entity_key
        text module_key
        text module_name
        text entity_label
        text project_id FK "nullable"
        text project_name "nullable"
        text file_name
        text file_ext
        integer file_size_bytes
        text file_sha256
        text stored_file_path "nullable"
        text duplicate_strategy
        text commit_mode
        text column_mapping_json
        integer total_rows
        integer valid_rows
        integer invalid_rows
        integer duplicate_rows
        integer inserted_rows
        integer updated_rows
        integer skipped_rows
        integer failed_rows
        text status
        text error_summary "nullable"
        text imported_by_user_id FK "nullable"
        text imported_by_username
        text imported_by_name
        text started_at
        text completed_at "nullable"
    }
    import_job_items {
        text id PK
        text job_id FK
        integer row_number
        text record_key
        text action
        text status
        text raw_data_json
        text mapped_data_json
        text error_message "nullable"
        text created_at
    }
    import_validation_errors {
        text id PK
        text job_id FK
        integer row_number
        text field_name
        text excel_column
        text raw_value
        text error_code
        text error_message
        text created_at
    }
    erp_re_properties {
        text id PK
        text project_id FK "nullable"
        text property_code UK
        text property_name
        text property_type
        text city
        text address
        integer total_floors
        integer total_units
        double total_area_sqft
        text rera_reg_no
        text status
        text import_job_id "nullable"
        text created_at
        text updated_at
    }
    erp_re_units {
        text id PK
        text project_id FK "nullable"
        text property_code
        text unit_number
        text tower_wing
        integer floor
        text configuration
        double carpet_sqft
        double base_price
        text facing
        text status
        text buyer_name
        text project_name
        double rate_per_sqft
        text parking
        text unit_type
        text import_job_id "nullable"
        text created_at
        text updated_at
    }
    erp_crm_bookings {
        text id PK
        text project_id FK "nullable"
        text booking_no UK
        text booking_date
        text customer
        text co_applicant
        text unit_number
        double av
        double paid
        text fund
        text bank
        double loan
        text afs
        text approved
        text draft_file
        text maha_rera_reg_no
        text pan_no
        integer kyc_verified
        integer aadhaar_uploaded
        integer pan_uploaded
        text created_at
        text updated_at
    }
    erp_crm_transactions {
        text id PK
        text project_id FK "nullable"
        text demand_no UK
        text booking_no
        text buyer_name
        text unit_number
        text milestone_name
        double milestone_pct
        double demand_amount
        double received_amount
        text payment_mode
        text bank_name
        text due_date
        text status
        text txn_ref
        text proof_file
        text project_name
        text import_job_id "nullable"
        text created_at
        text updated_at
    }

    clients |o--o{ project_clients : joins
    clients |o--o{ client_contacts : has
    clients |o--o{ contracts : signs
    clients |o--o{ communications : logs
    leads |o--o{ communications : logs
    import_jobs ||--o{ import_job_items : tracks
    import_jobs ||--o{ import_validation_errors : logs
```

> **Additional Operational Tables in `src/db/schema.ts` (all FK-linked to `projects.id` except global `erp_crm_statutory_config`)**:
> `erp_attendance`, `erp_payroll`, `erp_leave_requests`, `erp_boq_items`, `erp_tenders`, `erp_variation_orders`, `erp_mb_entries`, `erp_stock_transactions`, `erp_work_orders`, `erp_subcontractors`, `erp_equipment_maintenance`, `erp_documents`, `erp_crm_followups`, `erp_crm_opportunities`, `erp_re_sales_rentals`, `erp_crm_statutory_config`, `erp_crm_project_rates`, `erp_crm_loans`, `erp_crm_handovers`, `erp_crm_tickets`. (Full column-by-column definitions for all 92 tables are documented in `/docs/architecture/DATABASE_DATA_DICTIONARY.md`.)

---

## 7. Relationship Cardinality & Junction Tables Summary

| Relationship Type | Key Examples Verified in `src/db/schema.ts` |
| :--- | :--- |
| **1 : 1** | `users` <-> `employees` (`user_id` UNIQUE FK), `users` <-> `admin_accounts` (`user_id` UNIQUE FK) |
| **1 : N** | `projects` -> `project_buildings` -> `building_floors`; `projects` -> `tasks` -> `task_comments`; `bim_models` -> `bim_components` -> `component_progress`; `approvals` -> `approval_history` & `approval_comments`; `import_jobs` -> `import_job_items` & `import_validation_errors` |
| **M : N (Junctions)** | `role_permissions` (`roles` x `modules` x `permissions`, unique `(role_id, module_id, permission_id)`); `user_permissions` (`users` x `modules` x `permissions`, unique `(user_id, module_id, permission_id)`); `project_employees` (`projects` x `users`, unique `(project_id, emp_code)`); `project_clients` (`projects` x `clients`, unique `(project_id, client_code)`); `task_assignments` (`tasks` x `users`); `task_dependencies` (self-referencing M:N on `tasks`, unique `(task_id, depends_on_task_id)`) |

---

## 8. Proposed Missing Database Entities (Not Yet in `src/db/schema.ts`)

Based on source code inspection, the following entities are either missing completely or represented only as text/JSON fields and should be added in a future migration:

1. **`password_reset_tokens` / `password_reset_otps`**: Needed to support Forgot Password & Admin self-service recovery (`token_hash`, `user_id` FK, `portal`, `expires_at`, `used_at`, `attempts`).
2. **`notifications` & `notification_reads`**: `NotificationsDrawer.tsx` currently derives alerts transiently in the browser; persistent read/unread alerts and @mentions require a dedicated table.
3. **`panrcm_approvals`, `panrcm_challans`, `panrcm_rule_configs`**: `PANRCMApprovalsWorkspace.tsx` statutory approval stages, Kanban columns, and BMC/RERA challan ledgers currently exist mainly in `ERPContext` (`panrcmData.ts`) and map loosely into generic `approvals`.
4. **`rfis`, `material_submittals`, `shop_drawings`**: `EngineeringTechnicalWorkspace.tsx` manages RFIs and submittals primarily in React state / local arrays (`initialData.ts`) rather than dedicated normalized tables.
5. **Strict FKs on Operational Tables**: `erp_crm_bookings.project_id`, `erp_crm_loans.booking_id`, `erp_crm_transactions.booking_no`, `erp_re_units.property_code`, and `erp_mb_entries.boq_code` currently use string codes (`booking_no`, `unit_number`, `boq_code`) rather than enforceable `REFERENCES` foreign keys.
