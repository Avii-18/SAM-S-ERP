-- ============================================================================
-- SAM'S Construction ERP — Projects, Construction Sites, Geolocation & 3D BIM
-- Target DBMS: MySQL 8.0+ (InnoDB / utf8mb4_unicode_ci)
-- ============================================================================

CREATE TABLE IF NOT EXISTS projects_registry (
  id                      VARCHAR(64) PRIMARY KEY,
  code                    VARCHAR(48) NOT NULL UNIQUE,
  name                    VARCHAR(180) NOT NULL,
  city                    VARCHAR(80) NOT NULL,
  location                VARCHAR(255) NOT NULL,
  site_name               VARCHAR(180) NOT NULL,
  project_type            VARCHAR(80) NOT NULL DEFAULT 'High-Rise Residential',
  contract_type           VARCHAR(100) NOT NULL DEFAULT 'Item Rate / CPWD',
  baseline_budget_cr      DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  certified_work_cr       DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  actual_cost_cr          DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  retention_amount_cr     DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  status                  ENUM('On Track', 'At Risk', 'Delayed', 'Completed') NOT NULL DEFAULT 'On Track',
  progress                TINYINT UNSIGNED NOT NULL DEFAULT 0,
  workforce_count         INT UNSIGNED NOT NULL DEFAULT 0,
  pending_approvals_count INT UNSIGNED NOT NULL DEFAULT 0,
  is_custom               TINYINT(1) NOT NULL DEFAULT 0,
  latitude                DECIMAL(10, 7) NULL,
  longitude               DECIMAL(10, 7) NULL,
  formatted_address       VARCHAR(255) NULL,
  place_id                VARCHAR(160) NULL,
  geofence_radius_m       INT UNSIGNED NOT NULL DEFAULT 350,
  geocoded_at             DATETIME(3) NULL,
  updated_at              DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS construction_sites (
  id                VARCHAR(64) PRIMARY KEY,
  project_id        VARCHAR(64) NOT NULL,
  site_code         VARCHAR(48) NOT NULL UNIQUE,
  site_name         VARCHAR(180) NOT NULL,
  zone_label        VARCHAR(100) NOT NULL DEFAULT 'Zone A',
  site_incharge_id  VARCHAR(48) NULL,
  latitude          DECIMAL(10, 7) NULL,
  longitude         DECIMAL(10, 7) NULL,
  geofence_radius_m INT UNSIGNED NOT NULL DEFAULT 350,
  status            ENUM('Active', 'Suspended', 'Completed') NOT NULL DEFAULT 'Active',
  created_at        DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at        DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_site_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE,
  CONSTRAINT fk_site_incharge FOREIGN KEY (site_incharge_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS project_location_logs (
  id                    VARCHAR(64) PRIMARY KEY,
  project_id            VARCHAR(64) NOT NULL,
  project_name          VARCHAR(180) NOT NULL,
  user_id               VARCHAR(48) NOT NULL,
  username              VARCHAR(80) NOT NULL,
  full_name             VARCHAR(140) NOT NULL,
  employee_id           VARCHAR(48) NOT NULL DEFAULT '',
  event_type            ENUM('GPS_CHECKIN', 'LIVE_PING', 'SITE_PIN_UPDATE', 'DISPATCH_ROUTE') NOT NULL,
  latitude              DECIMAL(10, 7) NOT NULL,
  longitude             DECIMAL(10, 7) NOT NULL,
  accuracy_m            INT NULL,
  distance_from_site_m  INT NULL,
  inside_geofence       TINYINT(1) NOT NULL DEFAULT 0,
  resolved_address      VARCHAR(255) NULL,
  notes                 TEXT NULL,
  tracked_at            DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX idx_loc_project_time (project_id, tracked_at DESC),
  CONSTRAINT fk_loc_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE,
  CONSTRAINT fk_loc_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS wbs_phases (
  id             VARCHAR(64) PRIMARY KEY,
  project_id     VARCHAR(64) NOT NULL,
  phase_number   INT UNSIGNED NOT NULL,
  wbs_code       VARCHAR(32) NOT NULL,
  name           VARCHAR(160) NOT NULL,
  planned_pct    TINYINT UNSIGNED NOT NULL DEFAULT 0,
  actual_pct     TINYINT UNSIGNED NOT NULL DEFAULT 0,
  is_applicable  TINYINT(1) NOT NULL DEFAULT 1,
  delay_days     INT NOT NULL DEFAULT 0,
  status         ENUM('Completed', 'In Progress', 'Delayed', 'Critical', 'Not Started') NOT NULL DEFAULT 'Not Started',
  updated_at     DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_proj_phase (project_id, phase_number),
  CONSTRAINT fk_wbs_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS milestone_gates (
  id             VARCHAR(64) PRIMARY KEY,
  project_id     VARCHAR(64) NOT NULL,
  title          VARCHAR(180) NOT NULL,
  target_date    DATE NOT NULL,
  actual_date    DATE NULL,
  owner_role     VARCHAR(100) NOT NULL,
  status         ENUM('Achieved', 'On Schedule', 'At Risk', 'Delayed') NOT NULL DEFAULT 'On Schedule',
  CONSTRAINT fk_milestone_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS project_bim_models (
  id              VARCHAR(64) PRIMARY KEY,
  project_id      VARCHAR(64) NOT NULL,
  model_name      VARCHAR(160) NOT NULL,
  revision_tag    VARCHAR(32) NOT NULL,
  building_type   VARCHAR(64) NOT NULL DEFAULT 'Residential High-Rise',
  total_floors    SMALLINT UNSIGNED NOT NULL DEFAULT 24,
  basements       TINYINT UNSIGNED NOT NULL DEFAULT 2,
  config_json     JSON NOT NULL,
  elements_json   JSON NOT NULL,
  is_active       TINYINT(1) NOT NULL DEFAULT 1,
  uploaded_by     VARCHAR(48) NULL,
  updated_at      DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_bim_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE,
  CONSTRAINT fk_bim_uploader FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS project_tasks (
  id              VARCHAR(64) PRIMARY KEY,
  project_id      VARCHAR(64) NOT NULL,
  title           VARCHAR(200) NOT NULL,
  wbs_ref         VARCHAR(48) NULL,
  assignee_id     VARCHAR(48) NULL,
  priority        ENUM('Low', 'Medium', 'High', 'Critical') NOT NULL DEFAULT 'Medium',
  due_date        DATE NULL,
  status          ENUM('Open', 'In Progress', 'Blocked', 'Done') NOT NULL DEFAULT 'Open',
  updated_at      DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_task_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE,
  CONSTRAINT fk_task_assignee FOREIGN KEY (assignee_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
