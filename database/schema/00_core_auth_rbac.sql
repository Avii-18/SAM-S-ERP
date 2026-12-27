-- ============================================================================
-- SAM'S Construction ERP — Core Authentication, RBAC & Administration Schema
-- Target DBMS: MySQL 8.0+ (InnoDB / utf8mb4_unicode_ci)
-- ============================================================================

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS roles (
  id              VARCHAR(48) PRIMARY KEY,
  name            VARCHAR(100) NOT NULL UNIQUE,
  slug            VARCHAR(100) NOT NULL UNIQUE,
  description     TEXT NOT NULL,
  is_system       TINYINT(1) NOT NULL DEFAULT 0,
  is_super_admin  TINYINT(1) NOT NULL DEFAULT 0,
  created_at      DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at      DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS departments (
  id              VARCHAR(48) PRIMARY KEY,
  name            VARCHAR(120) NOT NULL UNIQUE,
  code            VARCHAR(24) NOT NULL UNIQUE,
  head_name       VARCHAR(120) NOT NULL DEFAULT '',
  description     TEXT NOT NULL,
  created_at      DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS modules (
  id              VARCHAR(48) PRIMARY KEY,
  module_key      VARCHAR(64) NOT NULL UNIQUE,
  name            VARCHAR(120) NOT NULL,
  category        ENUM('OFFICE MANAGEMENT', 'SITE MANAGEMENT', 'CRM', 'AI TOOLS') NOT NULL,
  description     TEXT NOT NULL,
  display_order   INT NOT NULL DEFAULT 0,
  is_active       TINYINT(1) NOT NULL DEFAULT 1,
  created_at      DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS permissions (
  id              VARCHAR(48) PRIMARY KEY,
  action_key      ENUM('view', 'create', 'edit', 'delete', 'approve', 'export', 'manage') NOT NULL UNIQUE,
  label           VARCHAR(64) NOT NULL,
  description     VARCHAR(255) NOT NULL DEFAULT ''
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS role_permissions (
  id              VARCHAR(128) PRIMARY KEY,
  role_id         VARCHAR(48) NOT NULL,
  module_id       VARCHAR(48) NOT NULL,
  permission_id   VARCHAR(48) NOT NULL,
  allowed         TINYINT(1) NOT NULL DEFAULT 0,
  updated_at      DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_role_mod_perm (role_id, module_id, permission_id),
  INDEX idx_role_perms_role (role_id),
  CONSTRAINT fk_rp_role FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
  CONSTRAINT fk_rp_module FOREIGN KEY (module_id) REFERENCES modules(id) ON DELETE CASCADE,
  CONSTRAINT fk_rp_perm FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS users (
  id                VARCHAR(48) PRIMARY KEY,
  username          VARCHAR(80) NOT NULL UNIQUE,
  email             VARCHAR(160) NOT NULL UNIQUE,
  full_name         VARCHAR(140) NOT NULL,
  password_salt     VARCHAR(128) NOT NULL,
  password_hash     VARCHAR(255) NOT NULL,
  role_id           VARCHAR(48) NOT NULL,
  role_name         VARCHAR(100) NOT NULL,
  organization      VARCHAR(140) NOT NULL DEFAULT 'SAM''S Solution India',
  city              VARCHAR(80) NOT NULL DEFAULT 'Mumbai',
  phone             VARCHAR(40) NOT NULL DEFAULT '',
  emp_code          VARCHAR(48) NOT NULL DEFAULT '',
  designation       VARCHAR(120) NOT NULL DEFAULT '',
  rera_signatory_id VARCHAR(80) NOT NULL DEFAULT '',
  bio               TEXT NULL,
  status            ENUM('Active', 'Inactive', 'Suspended', 'Archived') NOT NULL DEFAULT 'Active',
  account_completed TINYINT(1) NOT NULL DEFAULT 1,
  is_super_admin    TINYINT(1) NOT NULL DEFAULT 0,
  last_login_at     DATETIME(3) NULL,
  last_active_at    DATETIME(3) NULL,
  created_at        DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at        DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  INDEX idx_users_role_id (role_id),
  INDEX idx_users_status (status),
  CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS employees (
  id                    VARCHAR(48) PRIMARY KEY,
  user_id               VARCHAR(48) NOT NULL UNIQUE,
  employee_id           VARCHAR(48) NOT NULL UNIQUE,
  full_name             VARCHAR(140) NOT NULL,
  email                 VARCHAR(160) NOT NULL,
  phone                 VARCHAR(40) NOT NULL DEFAULT '',
  department            VARCHAR(120) NOT NULL DEFAULT 'Executive & PMO',
  designation           VARCHAR(120) NOT NULL DEFAULT 'Project Engineer',
  assigned_project_id   VARCHAR(64) NULL,
  assigned_project_name VARCHAR(180) NOT NULL DEFAULT 'All Sites',
  assigned_site         VARCHAR(180) NOT NULL DEFAULT 'Mumbai HQ',
  role_id               VARCHAR(48) NOT NULL,
  status                ENUM('Active', 'Inactive', 'Suspended', 'Archived') NOT NULL DEFAULT 'Active',
  joining_date          DATE NOT NULL,
  last_login_at         DATETIME(3) NULL,
  created_at            DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at            DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  INDEX idx_employees_dept (department),
  INDEX idx_employees_project (assigned_project_id),
  CONSTRAINT fk_emp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_emp_role FOREIGN KEY (role_id) REFERENCES roles(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS admin_accounts (
  id                 VARCHAR(48) PRIMARY KEY,
  user_id            VARCHAR(48) NOT NULL UNIQUE,
  employee_id        VARCHAR(48) NOT NULL,
  department         VARCHAR(120) NOT NULL DEFAULT 'IT & Administration',
  designation        VARCHAR(120) NOT NULL DEFAULT 'System Administrator',
  admin_level        ENUM('Super Admin', 'Admin') NOT NULL DEFAULT 'Admin',
  status             ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active',
  created_by_user_id VARCHAR(48) NULL,
  created_at         DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at         DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_admin_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_admin_creator FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_permissions (
  id                 VARCHAR(128) PRIMARY KEY,
  user_id            VARCHAR(48) NOT NULL,
  module_id          VARCHAR(48) NOT NULL,
  permission_id      VARCHAR(48) NOT NULL,
  allowed            TINYINT(1) NOT NULL DEFAULT 0,
  granted_by_user_id VARCHAR(48) NULL,
  updated_at         DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_user_mod_perm (user_id, module_id, permission_id),
  INDEX idx_user_perms_user (user_id),
  CONSTRAINT fk_up_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_up_module FOREIGN KEY (module_id) REFERENCES modules(id) ON DELETE CASCADE,
  CONSTRAINT fk_up_perm FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE,
  CONSTRAINT fk_up_grantor FOREIGN KEY (granted_by_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS login_sessions (
  id             VARCHAR(64) PRIMARY KEY,
  user_id        VARCHAR(48) NOT NULL,
  portal         ENUM('erp', 'super_admin') NOT NULL DEFAULT 'erp',
  ip_address     VARCHAR(64) NOT NULL DEFAULT 'unknown',
  user_agent     VARCHAR(255) NOT NULL DEFAULT '',
  status         ENUM('Active', 'Logged Out', 'Revoked', 'Expired') NOT NULL DEFAULT 'Active',
  login_at       DATETIME(3) NOT NULL,
  last_active_at DATETIME(3) NOT NULL,
  logout_at      DATETIME(3) NULL,
  expires_at     DATETIME(3) NOT NULL,
  INDEX idx_sessions_user_status (user_id, status),
  CONSTRAINT fk_sess_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS login_attempts (
  id               VARCHAR(64) PRIMARY KEY,
  login_identifier VARCHAR(160) NOT NULL,
  portal           ENUM('erp', 'super_admin') NOT NULL DEFAULT 'erp',
  ip_address       VARCHAR(64) NOT NULL DEFAULT 'unknown',
  success          TINYINT(1) NOT NULL DEFAULT 0,
  failure_reason   VARCHAR(255) NULL,
  attempted_at     DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX idx_login_attempts_time (attempted_at DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
