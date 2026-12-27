# SAM'S Construction ERP — REST API Architecture

> **Base Prefix**: `/api` (except Google OAuth callback mounted at `/auth/google/callback` on Express root).
> **Middleware Chain**: `corsMiddleware` -> `express.json({ limit: '25mb' })` -> `ensureDatabaseReady()` -> route-level `requireAuth` / `requireSuperAdmin` / `requireModulePermission(moduleKey, actionKey)` / `requireImportPermission(action)`.

---

## 1. System Health & Authentication (`/api/health`, `/api/auth`)

| Method | Path | Auth & RBAC | Purpose & Request/Response Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Verifies PostgreSQL readiness (`{ ok: true, service, timestamp }` or HTTP `503`). |
| `POST` | `/api/auth/signup` | Public | Self-service user signup (default `ROLE-EMPLOYEE`); creates `users` + `employees`, sets `sams_session` cookie & returns JWT + permissions. |
| `POST` | `/api/auth/create-account` | Public | Multi-field onboarding account creation (`fullName`, `empCode`, `organization`, `city`, `department`, `designation`). |
| `POST` | `/api/auth/login` | Public | Authenticates via email, username, or employee code + PBKDF2 password; rejects non-Active accounts and logs `login_attempts`. |
| `POST` | `/api/auth/firebase-login` | Public | Verifies Firebase ID token (`firebase-admin`), matches/creates `users` row, issues ERP `sams_session` JWT. |
| `POST` | `/api/auth/logout` | `requireAuth` | Marks `user_sessions.status = 'Logged Out'`, logs activity, clears `sams_session` cookie. |
| `GET` | `/api/auth/me` | Optional Auth | Returns current authenticated user, profile, and effective permissions (`authenticated: false` if unauthenticated). |
| `PATCH` | `/api/auth/profile` | `requireAuth` | Updates `fullName`, `phone`, `city`, `designation`, `bio`, `reraSignatoryId`, or password (requires `currentPassword`). |
| `GET` | `/api/auth/status` | Public | Returns Firebase / Google OAuth configuration readiness flags. |
| `GET` | `/api/auth/google/url` | Public | Generates server-side Google OAuth 2.0 authorization URL with `APP_URL` redirect URI. |
| `GET` | `/auth/google/callback` | Public | Handles Google OAuth 2.0 code exchange, upserts user, and returns postMessage HTML bridge to opener. |

*(Gap Note: No `forgot-password`, `verify-otp`, or `reset-password-with-token` endpoints exist.)*

---

## 2. Super Admin Control Panel & User RBAC (`/api/super-admin`, `/api/erp`)

| Method | Path | Auth & RBAC | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/super-admin/status` | Public | Checks if root Super Admin exists (`initialized`, `superAdminCount`, `requiresSetupCode`). |
| `POST` | `/api/super-admin/bootstrap` | Public (if `count == 0`) | One-time creation of initial `ROLE-SUPER-ADMIN` user + `admin_accounts` row. |
| `POST` | `/api/super-admin/login` | Public | Super Admin portal sign-in; verifies `verifyUserIsSuperAdminFromDb()` (`portal: 'super_admin'`, 8h session). |
| `GET` | `/api/super-admin/session` | `requireSuperAdmin` | Returns active Super Admin profile and permissions. |
| `POST` | `/api/super-admin/logout` | `requireSuperAdmin` | Revokes Super Admin session and clears cookie. |
| `GET` | `/api/super-admin/dashboard` | `requireSuperAdmin` | Returns KPIs + 5 analytics datasets (action stats, dept distribution, module usage, project overview, 14-day login trends) + recent activities. |
| `GET/POST` | `/api/super-admin/admins` | `requireSuperAdmin` | Lists or provisions `Admin` / `Super Admin` accounts (`admin_accounts` + `users` + `employees`). |
| `PATCH` | `/api/super-admin/admins/:id` | `requireSuperAdmin` | Updates admin `status`, `department`, `designation`, or `adminLevel`. |
| `GET/POST` | `/api/super-admin/users` | `requireSuperAdmin` | Lists filtered users or creates a new ERP employee user with role, department, and project assignment. |
| `GET/PATCH/DELETE` | `/api/super-admin/users/:id` | `requireSuperAdmin` | Inspects, updates, or soft-archives/deletes an ERP user (`?hard=true` option). |
| `POST` | `/api/super-admin/users/:id/reset-password` | `requireSuperAdmin` | Administrative password reset for any ERP user (revokes active sessions + audit log). |
| `GET/PUT` | `/api/super-admin/users/:id/permissions` | `requireSuperAdmin` | Reads or saves explicit per-user permission overrides (`user_permissions`). |
| `GET/PATCH` | `/api/super-admin/modules` / `/:id` | `requireSuperAdmin` | Lists ERP modules or toggles global `isActive` kill-switch. |
| `GET/POST/DELETE` | `/api/super-admin/roles` / `/:id` | `requireSuperAdmin` | Lists, creates custom roles, or deletes non-system roles. |
| `PUT` | `/api/super-admin/roles/:id/permissions` | `requireSuperAdmin` | Updates role x module x action permission matrix (`role_permissions`). |
| `GET` | `/api/super-admin/system-entities` | `requireSuperAdmin` | Lists projects, departments, and active sessions across all users. |
| `POST/PATCH` | `/api/super-admin/projects` / `/:id` | `requireSuperAdmin` | Quick create or update project metadata from Super Admin Console. |
| `POST` | `/api/super-admin/departments` | `requireSuperAdmin` | Creates a new department in `departments`. |
| `POST` | `/api/super-admin/sessions/:id/revoke` | `requireSuperAdmin` | Force-terminates an active `user_sessions` record. |
| `GET` | `/api/super-admin/activities` | `requireSuperAdmin` | Paginated `user_activity_logs` stream filterable by user, module, project, actionType. |
| `GET` | `/api/super-admin/audit-logs` | `requireSuperAdmin` | Paginated immutable security `audit_logs`. |
| `GET` | `/api/erp/my-permissions` | `requireAuth` | Returns effective permission map (`moduleKey -> actionKey -> boolean`) for the logged-in user. |
| `POST` | `/api/erp/activity` | `requireAuth` | Client-side module navigation / action telemetry logger into `user_activity_logs`. |

---

## 3. Unified Project Hub & Operational ERP APIs (`/api/erp`, `/api/projects`)

### `/api/projects` (`projectHubRouter`)

| Method | Path | Auth & RBAC | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/projects` | `requireAuth` | Lists all projects, `project_buildings`, task counts, and document counts. |
| `POST` / `PUT` | `/api/projects` / `/:id` | `requireAuth` + `engineering:create/edit` | Upserts project, buildings, floors, and syncs BIM bundle inside a PG transaction. |
| `DELETE` | `/api/projects/:id` | `requireAuth` + `engineering:delete` | Deletes custom project (safeguarded against deleting core seeded portfolio projects). |
| `GET/POST` | `/api/projects/:id/documents` | `requireAuth` (+ `engineering:create` on POST) | Lists or uploads up to 10 physical project files (`25MB` limit, `uploads/projects/<id>`). |
| `GET/DELETE` | `/api/projects/:id/documents/:docId(/download)` | `requireAuth` (+ `engineering:delete` on DELETE) | Streams attachment or deletes file + `project_documents` row. |
| `GET/POST/PATCH/DELETE` | `/api/projects/:id/tasks(/:taskId)` | `requireAuth` + `pmo:create/edit/delete` | Full CRUD for spatial 3D-linked tasks. |
| `POST` | `/api/projects/:id/site-dpr` | `requireAuth` + `site_operations:create` | Creates `daily_progress_reports` + updates `building_floors`, `project_buildings`, `projects.progress`. |
| `POST` | `/api/projects/:id/material-request` | `requireAuth` + `site_operations:create` | Creates `procurement_requests` + paired `MATERIAL_REQUEST` row in `approvals`. |

### `/api/erp` (`erpRouter` — all GETs return `{ ok: true, items, pagination }` via `rowsToSnake`)

| Domain Group | Endpoints & Middleware |
| :--- | :--- |
| **Central Project View** | `GET /api/erp/project-details/:projectId` (`requireAuth`) — parallel aggregation across all 37+ project-scoped tables + `getDashboardSyncSummary(projectId)` |
| **Analytics & Types** | `GET /api/erp/project-types`, `GET /api/erp/analytics` (`requireAuth`) |
| **Departments & Budgets** | `GET/POST /api/erp/departments` (`finance:create`), `GET/POST /api/erp/budgets` (`finance:create`) |
| **Buildings & Floors** | `GET/POST /api/erp/buildings` (`engineering:create`, auto-generates floors), `GET /api/erp/floors` (`requireAuth`) |
| **Milestones** | `GET/POST/PATCH/DELETE /api/erp/milestones(/:id)` (`pmo:create/edit/delete`) |
| **Site Execution** | `GET /api/erp/dprs`, `GET/POST /api/erp/expenses` (`finance:create`, auto-creates `EXPENSE_CLAIM` approval), `GET/POST/PATCH /api/erp/qaqc(/:id)` (`site_operations`), `GET/POST/PATCH /api/erp/hse(/:id)` (`site_operations`), `GET/POST /api/erp/photographs` (`site_operations:create`, multipart up to 5 photos) + `GET /api/erp/photographs/:id/file` |
| **Procurement & Inventory** | `GET/POST/PATCH /api/erp/procurement(/:id)` (`procurement:create/edit`), `GET/POST /api/erp/purchase-orders` (`procurement:create`), `GET/POST /api/erp/vendors` (`procurement:create`), `GET /api/erp/materials` (`requireAuth`) |
| **Finance & Treasury** | `GET/POST/PATCH /api/erp/invoices(/:id)` (`finance:create/edit`), `GET/POST /api/erp/payments` (`finance:create`, auto-posts `financial_transactions`) |
| **Approvals Workflow** | `GET /api/erp/approval-workflows`, `GET/POST /api/erp/approvals`, `POST /api/erp/approvals/:id/decision` (`approvals:approve` — propagates status to linked MR / PO / Expense) |
| **CRM Light & BIM Progress** | `GET/POST /api/erp/crm/contracts` (`crm_clients:create`), `GET/POST /api/erp/crm/communications` (`requireAuth`), `POST /api/erp/bim/components/:id/progress` (`engineering:edit`) |

---

## 4. 3D BIM & Drawing Analysis APIs (`/api/bim`)

| Method | Path | Auth & RBAC | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/bim/store` | **Unprotected (Gap!)** | Returns hydrated BIM store (`projects`, `buildings`, `floors`, `components`, `models`, `phases`, `snapshots`). |
| `POST` | `/api/bim/projects` | `requireAuth` + `engineering:create` | Saves/updates 3D project configuration into PostgreSQL BIM tables. |
| `POST` | `/api/bim/progress` | `requireAuth` + `engineering:edit` | Persists floor/building progress % updates to PG. |
| `POST` | `/api/bim/phases` | `requireAuth` + `engineering:edit` | Persists project WBS schedule phases (`project_schedules`). |
| `POST` | `/api/bim/models` | `requireAuth` + `engineering:edit` | Registers uploaded GLB/GLTF/IFC custom 3D model metadata. |
| `POST` | `/api/bim/drawings/analyze` | `requireAuth` + `engineering:create` | `multer` 25MB CAD/PDF/Image analyzer -> creates `uploaded_drawings`, `bim_models`, `bim_buildings`, `bim_floors`, `bim_components`, `model_versions`. |
| `GET/POST` | `/api/bim/snapshots/:projectId` | `requireAuth` (+ `engineering:edit` on POST) | Lists or saves time-travel 3D completion snapshots (`bim_progress_snapshots`). |

---

## 5. Real Estate CRM & RERA APIs (`/api/crm`)

*(All routes sit behind `crmRouter.use(requireAuth)` — **Gap**: no granular `requireModulePermission('crm_*')` per endpoint.)*

| Group | Endpoints | Key Business Logic |
| :--- | :--- | :--- |
| **Workspace & Config** | `GET /api/crm/workspace`, `PUT /api/crm/config` | Hydrates full 12-entity CRM workspace + updates `erp_crm_statutory_config` |
| **Project Rates & Units** | `POST/PUT/DELETE /api/crm/projects(/:id)`, `POST/PUT/DELETE /api/crm/units(/:id)`, `PATCH /api/crm/units/:id/status` | MahaRERA registration, Ready Reckoner rates, unit inventory status |
| **Leads & Follow-ups** | `POST/PUT/DELETE /api/crm/leads(/:id)`, `POST /api/crm/leads/:id/ai-qualify`, `POST/PUT/DELETE /api/crm/tasks(/:id)`, `POST /api/crm/tasks/log-interaction` | Lead scoring with TRAI NCPR DND guard + task/followup completion |
| **Quotes & Bookings** | `POST/PUT/DELETE /api/crm/quotes(/:id)`, `POST /api/crm/quotes/:id/convert`, `POST/PUT/DELETE /api/crm/bookings(/:id)`, `POST /api/crm/bookings/:id/next-demand` | Quote-to-Booking atomic conversion + **MahaRERA Sec 13 >10% AFS check** |
| **Loans, KYC & Collections** | `POST/PUT/DELETE /api/crm/loans(/:id)`, `POST/PUT/DELETE /api/crm/customers(/:id)`, `POST/PUT/DELETE /api/crm/collections(/:id)`, `POST /api/crm/collections/:id/verify` | Collection verification recalculates `erp_crm_bookings.paid` |
| **Handover & DLP Service** | `POST/PUT/DELETE /api/crm/handover(/:id)`, `POST/PUT/DELETE /api/crm/service(/:id)` | Enforces 4-Gate check (Dues, OC, Electricity, Fire NOC) before Handed Over |

---

## 6. AI, Google Maps & Bulk Import APIs (`/api/ai`, `/api/maps`, `/api/imports`)

| Router | Endpoints | Middleware |
| :--- | :--- | :--- |
| **`/api/ai`** | `POST /chat`, `/analyze`, `/bim-intelligence`, `/generate-drawing`, `/drawing-to-boq`, `/boq-to-wbs`, `/scan-document` | `requireAuth` + `requireModulePermission('ai_tools' or 'ai_reports', 'view')` |
| **`/api/maps`** | `GET /client-config`, `GET /projects`, `POST /geocode`, `POST /reverse-geocode`, `POST /update-pin` (`site_operations:edit`), `POST /route`, `GET /tracking-logs`, `POST /track-location` | `requireAuth` (+ `site_operations:edit` on `/update-pin`) |
| **`/api/imports`** | `GET /config`, `GET /template/:entityKey`, `POST /preview`, `POST /execute`, `POST /pmo-sync`, `GET /history`, `GET /history/:jobId`, `GET /history/:jobId/errors`, `GET /history/:jobId/file`, `GET /erp-data`, `GET /dashboard-summary` | `requireAuth` + `requireImportPermission('preview' \| 'execute' \| 'history')` |
