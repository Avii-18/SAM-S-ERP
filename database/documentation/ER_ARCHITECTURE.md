# Entity Relationship & RBAC Architecture

## 1. Identity, RBAC & Super Admin Governance (`00_core_auth_rbac.sql`)

```text
roles (1) ──────< users (N) ────── (1) employees
  │                │  └─────── (0..1) admin_accounts
  │                │
  │                ├────< login_sessions (N)
  │                ├────< user_activity_logs (N)
  │                └────< user_permissions (N) >─── modules (1)
  │                                               └── permissions (1)
  └────< role_permissions (N) >─── modules (1)
                                └── permissions (1)
```

### Permission Evaluation Precedence
1. **Super Admin Short-Circuit**: If `users.is_super_admin = 1` AND `roles.is_super_admin = 1` (and `admin_accounts.status = 'Active'` when present), all 15 modules × 7 actions (`view`, `create`, `edit`, `delete`, `approve`, `export`, `manage`) resolve to `true`.
2. **Module Kill-Switch**: If `modules.is_active = 0`, regular roles and users receive `false` for all actions on that module.
3. **Role Matrix**: `role_permissions` defines the default matrix for the user's `role_id`.
4. **Per-User Overrides**: `user_permissions` selectively overrides `role_permissions` (`allowed = 1` or `0`) for an individual employee without altering sibling users on the same role.

## 2. Projects, Construction Sites & Geolocation (`01_projects_sites_geo.sql`)

```text
projects_registry (1) ──────< construction_sites (N)
        │
        ├──────< project_location_logs (N)   [GPS_CHECKIN, LIVE_PING, SITE_PIN_UPDATE, DISPATCH_ROUTE]
        ├──────< wbs_phases (N)              [15-Phase Construction Execution Lifecycle]
        ├──────< milestone_gates (N)
        ├──────< project_bim_models (N)      [3D Twin Config & Element Progress]
        └──────< project_tasks (N)
```

## 3. Office, Site, CRM & Commercial Modules (`02`–`06`)

- **Office Management (`02`)**: `boq_items`, `tender_bids`, `variation_orders`, `pan_rcm_approvals`, `pan_rcm_challans`, `contract_clauses`, `erp_documents`
- **Site Management (`03`)**: `daily_progress_reports`, `equipment_logs`, `jmr_records`, `shop_drawings`, `rfis`, `material_submittals`, `qaqc_wirs`, `qaqc_mirs`, `qaqc_ncrs`, `qaqc_cube_tests`, `hse_ptws`, `hse_toolbox_talks`, `hse_safety_audits`
- **Real Estate CRM (`04`)**: `crm_leads`, `crm_clients`, `tower_units`, `crm_quotations`, `crm_bookings`, `crm_collections`, `crm_followups`, `crm_handovers`, `crm_tickets`
- **Finance & Procurement (`05`)**: `vendors`, `material_requisitions`, `purchase_orders`, `grn_records`, `subcontract_work_orders`, `ra_bills`, `measurement_book_entries`, `gst_returns`, `assets`
- **Governance & Logs (`06`)**: `approval_workflows`, `user_activity_logs`, immutable `audit_logs`
