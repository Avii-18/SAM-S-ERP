-- ============================================================================
-- SAM'S Construction ERP — Site Management (Site Ops, Engineering, QA/QC, HSE)
-- Target DBMS: MySQL 8.0+ (InnoDB / utf8mb4_unicode_ci)
-- ============================================================================

CREATE TABLE IF NOT EXISTS daily_progress_reports (
  id               VARCHAR(64) PRIMARY KEY,
  project_id       VARCHAR(64) NOT NULL,
  dpr_date         DATE NOT NULL,
  weather          VARCHAR(64) NOT NULL DEFAULT 'Clear',
  workforce_count  INT UNSIGNED NOT NULL DEFAULT 0,
  concrete_poured_cum DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  summary          TEXT NOT NULL,
  submitted_by     VARCHAR(48) NULL,
  created_at       DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_dpr_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE,
  CONSTRAINT fk_dpr_user FOREIGN KEY (submitted_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS equipment_logs (
  id              VARCHAR(64) PRIMARY KEY,
  project_id      VARCHAR(64) NOT NULL,
  equipment_name  VARCHAR(140) NOT NULL,
  hours_operated  DECIMAL(7, 2) NOT NULL DEFAULT 0.00,
  fuel_liters     DECIMAL(8, 2) NOT NULL DEFAULT 0.00,
  log_date        DATE NOT NULL,
  status          ENUM('Operational', 'Maintenance', 'Idle') NOT NULL DEFAULT 'Operational',
  CONSTRAINT fk_eq_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS jmr_records (
  id              VARCHAR(64) PRIMARY KEY,
  project_id      VARCHAR(64) NOT NULL,
  jmr_number      VARCHAR(48) NOT NULL UNIQUE,
  contractor_name VARCHAR(160) NOT NULL,
  verified_qty    DECIMAL(14, 3) NOT NULL,
  unit            VARCHAR(24) NOT NULL,
  status          ENUM('Draft', 'Jointly Signed', 'Billed') NOT NULL DEFAULT 'Draft',
  recorded_at     DATE NOT NULL,
  CONSTRAINT fk_jmr_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS shop_drawings (
  id              VARCHAR(64) PRIMARY KEY,
  project_id      VARCHAR(64) NOT NULL,
  drawing_no      VARCHAR(64) NOT NULL,
  title           VARCHAR(200) NOT NULL,
  discipline      VARCHAR(64) NOT NULL,
  revision        VARCHAR(16) NOT NULL DEFAULT 'R0',
  status          ENUM('IFC Issued', 'Under Review', 'Approved', 'Revise & Resubmit') NOT NULL DEFAULT 'Under Review',
  updated_at      DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_draw_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS rfis (
  id              VARCHAR(64) PRIMARY KEY,
  project_id      VARCHAR(64) NOT NULL,
  rfi_number      VARCHAR(48) NOT NULL UNIQUE,
  subject         VARCHAR(220) NOT NULL,
  discipline      VARCHAR(64) NOT NULL,
  raised_by       VARCHAR(48) NULL,
  status          ENUM('Open', 'Responded', 'Closed') NOT NULL DEFAULT 'Open',
  due_date        DATE NULL,
  created_at      DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_rfi_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE,
  CONSTRAINT fk_rfi_user FOREIGN KEY (raised_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS material_submittals (
  id              VARCHAR(64) PRIMARY KEY,
  project_id      VARCHAR(64) NOT NULL,
  submittal_code  VARCHAR(48) NOT NULL UNIQUE,
  material_name   VARCHAR(180) NOT NULL,
  manufacturer    VARCHAR(140) NOT NULL,
  status          ENUM('Submitted', 'Approved', 'Approved with Comments', 'Rejected') NOT NULL DEFAULT 'Submitted',
  updated_at      DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_sub_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS qaqc_wirs (
  id              VARCHAR(64) PRIMARY KEY,
  project_id      VARCHAR(64) NOT NULL,
  wir_no          VARCHAR(48) NOT NULL UNIQUE,
  activity_name   VARCHAR(200) NOT NULL,
  floor_zone      VARCHAR(80) NOT NULL,
  inspection_date DATE NOT NULL,
  result          ENUM('Pending', 'Approved', 'Approved with Snags', 'Rejected') NOT NULL DEFAULT 'Pending',
  CONSTRAINT fk_wir_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS qaqc_mirs (
  id              VARCHAR(64) PRIMARY KEY,
  project_id      VARCHAR(64) NOT NULL,
  mir_no          VARCHAR(48) NOT NULL UNIQUE,
  material_desc   VARCHAR(200) NOT NULL,
  batch_no        VARCHAR(80) NOT NULL,
  status          ENUM('Pending', 'Passed', 'Quarantined') NOT NULL DEFAULT 'Pending',
  inspected_at    DATE NOT NULL,
  CONSTRAINT fk_mir_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS qaqc_ncrs (
  id              VARCHAR(64) PRIMARY KEY,
  project_id      VARCHAR(64) NOT NULL,
  ncr_no          VARCHAR(48) NOT NULL UNIQUE,
  title           VARCHAR(200) NOT NULL,
  severity        ENUM('Minor', 'Major', 'Critical') NOT NULL DEFAULT 'Major',
  root_cause      TEXT NULL,
  status          ENUM('Open', 'Corrective Action', 'Closed') NOT NULL DEFAULT 'Open',
  raised_at       DATE NOT NULL,
  CONSTRAINT fk_ncr_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS qaqc_cube_tests (
  id              VARCHAR(64) PRIMARY KEY,
  project_id      VARCHAR(64) NOT NULL,
  sample_code     VARCHAR(48) NOT NULL UNIQUE,
  grade           VARCHAR(32) NOT NULL DEFAULT 'M40',
  age_days        TINYINT UNSIGNED NOT NULL DEFAULT 28,
  strength_mpa    DECIMAL(6, 2) NOT NULL,
  result          ENUM('Pass', 'Fail', 'Pending') NOT NULL DEFAULT 'Pass',
  tested_date     DATE NOT NULL,
  CONSTRAINT fk_cube_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS hse_ptws (
  id              VARCHAR(64) PRIMARY KEY,
  project_id      VARCHAR(64) NOT NULL,
  permit_no       VARCHAR(48) NOT NULL UNIQUE,
  work_type       VARCHAR(120) NOT NULL,
  location_zone   VARCHAR(120) NOT NULL,
  issued_date     DATE NOT NULL,
  status          ENUM('Active', 'Suspended', 'Closed') NOT NULL DEFAULT 'Active',
  CONSTRAINT fk_ptw_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS hse_toolbox_talks (
  id              VARCHAR(64) PRIMARY KEY,
  project_id      VARCHAR(64) NOT NULL,
  topic           VARCHAR(200) NOT NULL,
  attendees_count INT UNSIGNED NOT NULL DEFAULT 0,
  conducted_by    VARCHAR(120) NOT NULL,
  talk_date       DATE NOT NULL,
  CONSTRAINT fk_tbt_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS hse_safety_audits (
  id              VARCHAR(64) PRIMARY KEY,
  project_id      VARCHAR(64) NOT NULL,
  audit_code      VARCHAR(48) NOT NULL UNIQUE,
  standard_ref    VARCHAR(80) NOT NULL DEFAULT 'BOCW / ISO 45001',
  score_pct       TINYINT UNSIGNED NOT NULL DEFAULT 95,
  findings_count  INT UNSIGNED NOT NULL DEFAULT 0,
  audit_date      DATE NOT NULL,
  CONSTRAINT fk_hse_audit_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
