# SAM'S Construction ERP — Security & Permission Architecture

> **Audit Scope**: Documents implemented authentication, cryptography, RBAC resolution, Super Admin isolation, audit logging, and upload safeguards (`backend/src/auth/authService.ts`, `middleware/authMiddleware.ts`, `middleware/importPermissionMiddleware.ts`, `permissions/rbacService.ts`, `utils/crypto.ts`, `routes/superAdminRoutes.ts`), followed by the proposed **Admin Panel Forgot Password + New Admin Panel** security blueprint for user review.

---

## 1. Authentication & Session Security

### 1.1 Password Cryptography (`backend/src/utils/crypto.ts`)
- **Algorithm**: PBKDF2-HMAC-SHA512 with **100,000 iterations**, **64-byte derived key**, and **16-byte cryptographically random salt** (`crypto.randomBytes(16).toString('hex')`).
- **Verification**: `crypto.timingSafeEqual` on derived buffers (prevents timing side-channel attacks).
- **Minimum Policy**: User signup & admin creation enforce `>= 8` character passwords (note: no complexity rules or password history check currently exist).

### 1.2 Session Token & Cookie Transport (`authService.ts`, `authMiddleware.ts`)
- **Custom JWT (HS256)**: Signed with `JWT_SECRET` (`resolveJwtSecret()`). Claims: `{ sub, jti, username, roleId, roleName, isSuperAdmin, portal: 'erp' | 'super_admin', iat, exp }`.
- **Stateful Session Table (`user_sessions`)**: Every login inserts a session row keyed by `jti` (`SES-*`), verified on every request (`status === 'Active'` and `expiresAt > now`). Enables instant remote session revocation via `POST /api/super-admin/sessions/:id/revoke`.
- **Portal Token Lifetimes**:
  - Standard ERP (`portal = 'erp'`): **7 days**.
  - Super Admin (`portal = 'super_admin'`): **8 hours**.
- **Cookie Security**: `HttpOnly`, `Path=/`, dynamically switches between `Secure; SameSite=None; Partitioned` (HTTPS iframe/reverse-proxy compatible) and `SameSite=Lax` (local HTTP dev).
- **Dual Auth Fallback**: `authenticateRequest` checks `Authorization: Bearer <token>` first, then `sams_session` cookie. If a Bearer token is not a valid local HS256 JWT, `authMiddleware.ts` falls back to `firebase-admin` `verifyIdToken()` and resolves the matching active `users` row (`uid` or `email`).

### 1.3 CSRF Protection (`authMiddleware.ts:verifyCookieCsrf`)
- Applies to state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) authenticated solely via cookie (when `Authorization: Bearer` header is absent).
- Passes if request `Origin` / `Referer` host matches server `Host` / `X-Forwarded-Host` (or `APP_URL`), OR if custom header `X-Requested-With: XMLHttpRequest` is present (set automatically by `frontend/src/services/api.ts`).

---

## 2. Role-Based Access Control (RBAC) Matrix Architecture

### 2.1 Permission Evaluation Order (`rbacService.ts:getUserEffectivePermissions`)

```mermaid
flowchart TD
    Req["Incoming Request -> requireModulePermission(moduleKey, actionKey)"] --> Auth["authenticateRequest()<br/>(Verify JWT / Cookie / Firebase + Active user_sessions + Active user)"]
    Auth --> Super{isSuperAdmin == 1<br/>& role.isSuperAdmin == 1?}
    Super -->|Yes| AllowAll["Grant ALL 15x7 permissions (unless module disabled)"]
    Super -->|No| ActiveMod{"modules.isActive == 1?"}
    ActiveMod -->|No| Deny["HTTP 403 Module Globally Disabled"]
    ActiveMod -->|Yes| BaseRole["Load role_permissions for user.roleId"]
    BaseRole --> UserOvr["Apply explicit user_permissions overrides (0 or 1)"]
    UserOvr --> Check{"effective[moduleKey][actionKey] == true?"}
    Check -->|Yes| Next["Proceed to Controller"]
    Check -->|No| Reject["HTTP 403 Insufficient Permissions"]
```

### 2.2 Seeded System Roles (8 Roles) & Module Governance (15 Modules x 7 Actions = 105 Permissions)
- **8 System Roles (`constants.ts`)**: `ROLE-SUPER-ADMIN`, `ROLE-ADMIN`, `ROLE-PROJECT-MGR`, `ROLE-SITE-MGR`, `ROLE-ENGINEER`, `ROLE-ACCOUNTANT`, `ROLE-PROCUREMENT-MGR`, `ROLE-EMPLOYEE`.
- **15 Governed Modules**: `pmo`, `estimation`, `procurement`, `finance`, `site_operations`, `engineering`, `qaqc`, `hse`, `crm_clients`, `crm_leads`, `crm_communication`, `crm_followups`, `ai_tools`, `ai_crm`, `ai_reports`.
- **7 Permission Actions**: `view`, `create`, `edit`, `delete`, `approve`, `export`, `manage`.

---

## 3. Super Admin Isolation & Audit Logging

- **Portal Isolation (`requireSuperAdmin`)**: Rejects tokens with `portal !== 'super_admin'` AND re-queries `verifyUserIsSuperAdminFromDb(user)` (`users.isSuperAdmin === 1`, `roles.isSuperAdmin === 1`, and `adminAccounts.adminLevel === 'Super Admin' && status === 'Active'`).
- **Bootstrap Guard**: `POST /api/super-admin/bootstrap` checks `getSuperAdminCount() > 0` and optionally validates `ENV.SUPER_ADMIN_SETUP_CODE`; blocked attempts are logged to `audit_logs` as `BLOCKED_BOOTSTRAP_ATTEMPT`.
- **Dual Logging Architecture**:
  - `user_activity_logs`: Operational telemetry (`LOGIN`, `LOGOUT`, `CREATE`, `UPDATE`, `DELETE`, `IMPORT`, `ADMIN_ACTION`, `MODULE_ACCESS`) with `project_id` and `ip_address`.
  - `audit_logs`: Compliance ledger capturing `previous_value` and `updated_value` JSON diffs on role edits, password resets, approval decisions, admin provisioning, and denied privilege escalations.

---

## 4. Identified Security & RBAC Vulnerabilities in Existing Code

| Finding | Location | Severity | Description |
| :--- | :--- | :--- | :--- |
| **Unauthenticated BIM Store** | `backend/src/modules/office-management/bimRoutes.ts:25` | **High** | `GET /api/bim/store` has no `requireAuth` middleware — exposes all project/building/floor/3D model metadata publicly without login. |
| **Missing Module RBAC on `/api/crm/*`** | `backend/src/modules/crm/crmRoutes.ts:38` | **High** | Applies `requireAuth` globally, allowing any authenticated user (e.g., `ROLE-EMPLOYEE` or `ROLE-ENGINEER`) to mutate/delete bookings, collections, handovers, and statutory config even if `crm_clients` permission is denied in UI. |
| **Unscoped Import History Read/Download** | `backend/src/routes/importRoutes.ts:47-58` | **Medium** | `requireImportPermission('history')` only verifies authentication and skips `entityKey` module RBAC, exposing all org import job CSV/XLSX files & errors to any logged-in user. |
| **QA/QC & HSE Backend Key Mismatch** | `backend/src/routes/erpRoutes.ts:695,735,768,807` | **Medium** | Frontend checks `qaqc` and `hse` module permissions, whereas backend `POST/PATCH /erp/qaqc` and `/erp/hse` check `site_operations` instead of `qaqc` and `hse`. |
| **Missing Forgot Password / Reset Flow** | `LoginPage.tsx`, `SuperAdminAuthScreen.tsx`, `authController.ts` | **High** | No self-service password reset exists; "Forgot Password?" on `LoginPage.tsx` opens static help text, and `SuperAdminAuthScreen.tsx` has no reset option at all. |
| **Role-Admin Portal Gap** | `superAdminRoutes.ts`, `App.tsx`, `authService.ts` | **High** | `admin_accounts` supports `'Admin'` vs `'Super Admin'` levels, and `ROLE-ADMIN` exists in `roles`, yet `/super-admin` strictly requires `isSuperAdmin === 1` — leaving `ROLE-ADMIN` users with no dedicated Admin Panel. |
| **Client-Visible Google Maps Key Endpoint** | `mapsRoutes.ts:128-134` | **Low (By Design, Needs Restriction)** | `GET /api/maps/client-config` returns `apiKey` to authenticated browser clients for `@vis.gl/react-google-maps`; must enforce HTTP referrer restrictions in Google Cloud Console. |

---

## 5. Proposed Blueprint: Admin Forgot Password & New Admin Panel Architecture (For User Review)

*(Addressing the pending request: "add forget password options in the admin panel also i want create new admin panel")*

```mermaid
flowchart TB
    subgraph AuthReset["1. Admin & ERP Forgot Password Flow"]
        Btn["Forgot Password? link on<br/>SuperAdminAuthScreen & New Admin Login"] --> ReqOTP["POST /api/admin/auth/forgot-password<br/>(or /api/auth/forgot-password)<br/>Input: Official Email / Username"]
        ReqOTP --> TokenDB[("New Table: password_reset_tokens<br/>token_hash (SHA-256), otp_hash, user_id FK,<br/>portal, expires_at (+15m), used_at, attempts")]
        TokenDB --> Verify["POST /api/admin/auth/reset-password<br/>Verify OTP/Token -> Update PBKDF2 hash<br/>-> Revoke all user_sessions -> Log audit_logs"]
    end

    subgraph NewAdminPanel["2. New Dedicated Admin Panel (/admin vs /super-admin)"]
        Router["App.tsx Route Split:<br/>/admin -> AdminRouteHost (ROLE-ADMIN + SUPER_ADMIN)<br/>/super-admin -> SuperAdminRouteHost (SUPER_ADMIN only)"]
        Router --> AdminUI["New AdminPortal Component (Clean Light/Enterprise Shell)"]
        AdminUI --> Features["Scoped Admin Modules:<br/>1. User & Department Onboarding<br/>2. Project & Site Assignments<br/>3. Approval SLA & Pending Queue Monitor<br/>4. Password Reset / Account Lock Governance<br/>5. Session & Activity Viewer (Read-only Audit)<br/>6. Security & Forgot Password Self-Service"]
    end
```

1. **Forgot Password Security Safeguards**:
   - Store only **SHA-256 hashes** of reset tokens/OTPs in `password_reset_tokens` (`15-minute` expiry, max `5` failed attempts, single-use `used_at` timestamp).
   - Generic HTTP `200` response on request (`"If an authorized account matches, reset instructions have been issued"`) to prevent user enumeration.
   - Force-revoke all active rows in `user_sessions` upon successful password reset and append `PASSWORD_RESET_SELF_SERVICE` to `audit_logs`.
   - For environments without SMTP configured, allow Super Admin / primary administrator out-of-band secure reset code generation or configure transactional email (`RESEND` / `NODEMAILER` SMTP env vars).
2. **New Admin Panel (`/admin`) vs Super Admin Control (`/super-admin`)**:
   - **`/admin` (New Operational Admin Panel)**: Accessible to `ROLE-ADMIN` (`admin_accounts.admin_level IN ('Admin', 'Super Admin')`) + `ROLE-SUPER-ADMIN`, enforced via `requireAdminOrSuperAdmin` middleware (`portal: 'admin'`). Scoped to daily user/department administration, project staff allocation, password reset assistance, approval SLA oversight, and activity monitoring—without exposing root Super Admin escalation or system role deletion.
   - **`/super-admin`**: Remains locked exclusively to `ROLE-SUPER-ADMIN` for root governance (creating Super Admins, global module kill-switches, system role permission matrices, and full audit log inspection).
