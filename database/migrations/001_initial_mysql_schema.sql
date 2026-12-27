-- ============================================================================
-- Migration 001: Initial MySQL Schema & Migration Ledger
-- Usage (MySQL CLI):
--   mysql -u <user> -p <database> < database/migrations/001_initial_mysql_schema.sql
-- ============================================================================

CREATE DATABASE IF NOT EXISTS sams_construction_erp
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE sams_construction_erp;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version     VARCHAR(32) PRIMARY KEY,
  description VARCHAR(200) NOT NULL,
  applied_at  DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SOURCE database/schema/00_core_auth_rbac.sql;
SOURCE database/schema/01_projects_sites_geo.sql;
SOURCE database/schema/02_office_management.sql;
SOURCE database/schema/03_site_management.sql;
SOURCE database/schema/04_crm_real_estate.sql;
SOURCE database/schema/05_finance_procurement.sql;
SOURCE database/schema/06_documents_approvals_logs.sql;

INSERT IGNORE INTO schema_migrations (version, description)
VALUES ('001', 'Initial SAM''S Construction ERP full multi-module MySQL schema');
