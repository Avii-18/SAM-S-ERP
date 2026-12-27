-- ============================================================================
-- Migration 002: Seed Reference Roles, 15 ERP Modules, 7 Actions, Departments & Sites
-- ============================================================================

USE sams_construction_erp;

SOURCE database/seeds/01_roles_permissions_modules.sql;
SOURCE database/seeds/02_departments_projects_sample.sql;

INSERT IGNORE INTO schema_migrations (version, description)
VALUES ('002', 'Seed reference RBAC roles, 15 modules, 7 actions, departments & initial projects');
