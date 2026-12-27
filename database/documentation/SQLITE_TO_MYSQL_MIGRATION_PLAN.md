# SQLite to MySQL Cutover Plan (Future Phase)

This document outlines the safe migration path from the active **SQLite** database (`backend/data/sams_erp.db`) and JSON BIM store (`backend/data/bim_store.json`) to **MySQL 8.0+**, without losing existing user accounts, Super Admin credentials (`ROLE-SUPER-ADMIN`), RBAC matrices, or audit history.

## Phase 1: Schema Provisioning
1. Provision a MySQL 8.0+ database (`sams_construction_erp`) with `utf8mb4_unicode_ci`.
2. Execute `database/migrations/001_initial_mysql_schema.sql` to create all domain tables and immutable `audit_logs` triggers.
3. Execute `database/migrations/002_seed_reference_data.sql` to populate the 8 system roles, 15 modules, 7 permission actions, departments, and base projects.

## Phase 2: Data Extraction & Parity Validation
Export existing SQLite tables in strict foreign-key dependency order:
1. `roles`, `departments`, `modules`, `permissions`
2. `role_permissions`
3. `users` (preserving exact `password_salt`, `password_hash`, `is_super_admin`, and `role_id` so existing logins and `USR-678862` Super Admin credentials remain 100% valid)
4. `employees`, `admin_accounts`
5. `user_permissions`
6. `projects_registry`, `project_location_logs`
7. `login_sessions`, `login_attempts`, `user_activity_logs`, `audit_logs`
8. Import `backend/data/bim_store.json` entries into `projects_registry` (`is_custom = 1`) and `project_bim_models`.

### Data-Type Conversion Rules
- SQLite `INTEGER` booleans (`0`/`1`) -> MySQL `TINYINT(1)`
- SQLite ISO-8601 strings (`2026-11-22T17:00:00.000Z`) -> MySQL `DATETIME(3)` UTC
- SQLite JSON strings in `audit_logs.previous_value` / `updated_value` -> MySQL `JSON` columns

## Phase 3: Backend Driver Cutover
1. Replace `node:sqlite` (`DatabaseSync`) in `backend/src/config/database.ts` with `mysql2/promise` connection pooling driven by `DATABASE_URL` / `MYSQL_*` environment variables.
2. Convert synchronous `.prepare(...).get/all/run` calls in controllers & `rbacService.ts` to async repository methods while keeping identical HTTP API contracts (`/api/auth/*`, `/api/super-admin/*`, `/api/erp/*`, `/api/maps/*`, `/api/bim/*`, `/api/ai/*`).
3. Verify `verifyUserIsSuperAdminFromDb`, `getUserEffectivePermissions`, and immutable `audit_logs` trigger enforcement against staging traffic before production switchover.
