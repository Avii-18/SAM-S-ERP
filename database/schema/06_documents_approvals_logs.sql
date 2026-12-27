-- ============================================================================
-- SAM'S Construction ERP — Approval Workflows, Activity History & Immutable Audit Logs
-- Target DBMS: MySQL 8.0+ (InnoDB / utf8mb4_unicode_ci)
-- ============================================================================

CREATE TABLE IF NOT EXISTS approval_workflows (
  id               VARCHAR(64) PRIMARY KEY,
  project_id       VARCHAR(64) NULL,
  module_key       VARCHAR(64) NOT NULL,
  entity_type      VARCHAR(64) NOT NULL,
  entity_id        VARCHAR(64) NOT NULL,
  title            VARCHAR(220) NOT NULL,
  requested_by     VARCHAR(48) NULL,
  approver_user_id VARCHAR(48) NULL,
  status           ENUM('Pending', 'Approved', 'Rejected', 'Recalled') NOT NULL DEFAULT 'Pending',
  decision_notes   TEXT NULL,
  requested_at     DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  decided_at       DATETIME(3) NULL,
  INDEX idx_app_status (status, module_key),
  CONSTRAINT fk_app_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE SET NULL,
  CONSTRAINT fk_app_requester FOREIGN KEY (requested_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_app_approver FOREIGN KEY (approver_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_activity_logs (
  id           VARCHAR(64) PRIMARY KEY,
  user_id      VARCHAR(48) NOT NULL,
  username     VARCHAR(80) NOT NULL,
  user_name    VARCHAR(140) NOT NULL,
  employee_id  VARCHAR(48) NOT NULL DEFAULT '',
  module_key   VARCHAR(64) NOT NULL,
  module_name  VARCHAR(120) NOT NULL,
  action_type  VARCHAR(48) NOT NULL,
  description  TEXT NOT NULL,
  project_id   VARCHAR(64) NULL,
  project_name VARCHAR(180) NULL,
  site_name    VARCHAR(180) NULL,
  record_id    VARCHAR(64) NULL,
  ip_address   VARCHAR(64) NOT NULL DEFAULT 'unknown',
  created_at   DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX idx_act_user_time (user_id, created_at DESC),
  INDEX idx_act_module (module_key, created_at DESC),
  INDEX idx_act_project (project_id, created_at DESC),
  CONSTRAINT fk_act_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_logs (
  id             VARCHAR(64) PRIMARY KEY,
  actor_user_id  VARCHAR(48) NULL,
  actor_username VARCHAR(80) NOT NULL,
  action         VARCHAR(100) NOT NULL,
  module         VARCHAR(100) NOT NULL,
  record_id      VARCHAR(120) NULL,
  previous_value JSON NULL,
  updated_value  JSON NULL,
  result         ENUM('Success', 'Denied', 'Failed') NOT NULL DEFAULT 'Success',
  ip_address     VARCHAR(64) NOT NULL DEFAULT 'unknown',
  created_at     DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  INDEX idx_audit_time (created_at DESC),
  INDEX idx_audit_actor (actor_username, created_at DESC),
  CONSTRAINT fk_audit_actor FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DELIMITER $$
CREATE TRIGGER prevent_audit_logs_update
BEFORE UPDATE ON audit_logs
FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Audit logs are immutable and cannot be modified.';
END$$

CREATE TRIGGER prevent_audit_logs_delete
BEFORE DELETE ON audit_logs
FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Audit logs are immutable and cannot be deleted.';
END$$
DELIMITER ;
