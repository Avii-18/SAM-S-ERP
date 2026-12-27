# SAM'S Construction ERP — Production Implementation Roadmap

> **Status**: Architecture & Reverse-Engineering Audit Complete (Zero ERP Source Files Modified).  
> **Next Action Gate**: Awaiting user review of these `/docs/architecture/` specifications before beginning **Phase 1 (Admin Panel Forgot Password + New Admin Panel)**.

---

## Roadmap Overview

```mermaid
gantt
    title SAM'S Construction ERP Production Hardening Roadmap
    dateFormat  YYYY-MM-DD
    section Phase 1 - Admin & Recovery
    Forgot Password (Admin + ERP)       :p1a, 2026-12-12, 4d
    New Operational Admin Panel (/admin) :p1b, after p1a, 6d
    section Phase 2 - Security & RBAC Fixes
    Auth/RBAC Route Hardening (B1,B2,B4,B8) :p2a, after p1b, 3d
    section Phase 3 - Full DB CRUD Parity
    Sub-Ledger REST APIs (HR, Assets, BOQ, Stock) :p3a, after p2a, 7d
    PANRCM, RFIs & Notifications Tables   :p3b, after p3a, 5d
    section Phase 4 - Cloud Storage & Scale
    GCS File Adapter (Docs/Photos/Imports) :p4a, after p3b, 4d
    DWG CLI & ERPContext Modularization   :p4b, after p4a, 5d
    section Phase 5 - QA & Production Readiness
    Integration Tests & Audit Verification :p5a, after p4b, 4d
```

---

## Phase 1 — Admin Panel Forgot Password & New Operational Admin Panel *(Immediate Priority)*

*Directly addresses the pending user request upon architecture sign-off.*

1. **Database Additions (`src/db/schema.ts` + Drizzle push)**:
   - Add `password_reset_tokens` (`id`, `user_id` FK, `portal`, `token_hash`, `otp_hash`, `expires_at`, `attempts`, `used_at`, `requested_ip`, `created_at`).
2. **Backend Auth & New `/api/admin` Router**:
   - **Forgot Password Endpoints**:
     - `POST /api/auth/forgot-password` & `POST /api/super-admin/forgot-password`: Generates time-bound OTP/reset token, stores SHA-256 hash, delivers via configured SMTP or secure admin recovery workflow, logs `audit_logs`.
     - `POST /api/auth/verify-reset-token` & `POST /api/auth/reset-password`: Verifies OTP/token, enforces `>=8` chars, updates `password_salt`/`password_hash`, revokes all active `user_sessions`, logs `PASSWORD_RESET_SELF_SERVICE`.
   - **New Operational Admin APIs (`/api/admin/*`)**:
     - Guarded by new `requireAdmin` middleware allowing `ROLE-ADMIN` (`portal: 'admin'`) and `ROLE-SUPER-ADMIN`.
     - Capabilities: Dashboard KPIs, Employee/User Onboarding & Status control, Department & Project assignment, Assisted Password Reset (excluding Super Admin targets), Approval SLA & Pending Queue overview, Session Monitoring.
3. **Frontend UI Deliverables**:
   - Replace static help text on `LoginPage.tsx` and add **"Forgot Password?"** modal/flow to `SuperAdminAuthScreen.tsx` and the new `AdminAuthScreen.tsx`.
   - Add `/admin` route in `frontend/src/utils/navigation.ts` & `App.tsx` hosting the new **`AdminPortal`** (`frontend/src/components/admin/`), distinct from the root `/super-admin` control plane.

---

## Phase 2 — Critical Security & RBAC Enforcement

1. **Protect `GET /api/bim/store`**: Attach `requireAuth` (and `requireModulePermission('engineering', 'view')`) in `bimRoutes.ts`.
2. **Granular CRM RBAC**: Replace broad `requireAuth` in `crmRoutes.ts` with route-group `requireModulePermission('crm_leads' | 'crm_clients' | 'crm_communication' | 'crm_followups', action)`.
3. **Fix QA/QC & HSE Permission Keys**: Update `erpRoutes.ts` `/qaqc` and `/hse` POST/PATCH guards from `'site_operations'` to `'qaqc'` and `'hse'` to match `App.tsx` and `constants.ts`.
4. **Scope Bulk Import History**: Filter `/api/imports/history*` by user module `view` permissions in `importController.ts` / `importPermissionMiddleware.ts`.

---

## Phase 3 — 100% Database CRUD Parity Across All Submodules

1. **Add Missing REST Endpoints in `erpRoutes.ts` & Wire `ERPContext.tsx`**:
   - Estimation & Commercial: `boq-items`, `tenders`, `variation-orders`, `work-orders`.
   - Finance & HR Operations: `mb-entries`, `attendance`, `payroll`, `leave-requests`.
   - Procurement & Site Operations: `stock-transactions` (with atomic `materials` balance updates), `subcontractors`, `site-employees`, `site-equipment`, `equipment-maintenance`, `material-consumption`.
2. **Add Dedicated Tables & APIs for In-Memory Modules**:
   - `panrcm_approvals`, `panrcm_challans`, `panrcm_rule_configs` for `PANRCMApprovalsWorkspace.tsx`.
   - `engineering_rfis` & `material_submittals` for `EngineeringTechnicalWorkspace.tsx`.
   - `notifications` & `notification_reads` for `NotificationsDrawer.tsx`.
3. **Approval Timeline UI**: Surface `GET /api/erp/approvals/:id/history` & comments inside the Approvals workspace.

---

## Phase 4 — Cloud Storage Migration & Architectural Modularization

1. **Google Cloud Storage (GCS) File Adapter**:
   - Replace direct local disk writes (`uploads/projects`, `uploads/photos`, `uploads/drawings`, `uploads/imports`) with a unified `storageService.ts` supporting GCS signed URLs/buckets in production and `DATA_DIR/uploads/` in local dev.
2. **DWG Processing & 3D Asset Persistence**:
   - Store uploaded `.glb`/`.gltf` binaries in Cloud Storage (rather than temporary blob URLs) and bundle `dwg2dxf` in production container builds.
3. **Decompose `ERPContext.tsx`**:
   - Split the 4,909-line context into domain stores/hooks (`useAuthStore`, `useProjectStore`, `useSiteStore`, `useCommercialStore`, `useBimStore`) backed by normalized API caching.

---

## Phase 5 — Automated Testing, CI/CD & Production Sign-Off

1. **Automated Test Coverage**: Add Vitest API & service integration tests covering RBAC permission evaluation, MahaRERA Sec 13 booking guards, 4-gate handover validation, bulk import `SAVEPOINT` rollbacks, and password reset token expiry.
2. **Schema & Migration Discipline**: Generate versioned `drizzle-kit` SQL migrations in `/drizzle` rather than relying solely on runtime `bootstrap.ts` DDL.
3. **Deployment Checklists**: Verify Cloud SQL Unix socket pooling, HTTP referrer-restricted `GOOGLE_MAPS_API_KEY`, server-only `GEMINI_API_KEY`, and `tsc --noEmit` + production `vite build`.
