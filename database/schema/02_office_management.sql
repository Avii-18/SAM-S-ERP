-- ============================================================================
-- SAM'S Construction ERP — Office Management (Estimation, Contracts, PAN/RCM, Docs)
-- Target DBMS: MySQL 8.0+ (InnoDB / utf8mb4_unicode_ci)
-- ============================================================================

CREATE TABLE IF NOT EXISTS boq_items (
  id              VARCHAR(64) PRIMARY KEY,
  project_id      VARCHAR(64) NOT NULL,
  item_code       VARCHAR(48) NOT NULL,
  category        VARCHAR(80) NOT NULL,
  description     TEXT NOT NULL,
  unit            VARCHAR(24) NOT NULL,
  boq_qty         DECIMAL(14, 3) NOT NULL DEFAULT 0.000,
  executed_qty    DECIMAL(14, 3) NOT NULL DEFAULT 0.000,
  unit_rate_inr   DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
  total_amount    DECIMAL(16, 2) AS (boq_qty * unit_rate_inr) STORED,
  updated_at      DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_boq_proj_code (project_id, item_code),
  CONSTRAINT fk_boq_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tender_bids (
  id              VARCHAR(64) PRIMARY KEY,
  project_id      VARCHAR(64) NOT NULL,
  package_name    VARCHAR(180) NOT NULL,
  bidder_name     VARCHAR(160) NOT NULL,
  quoted_amount   DECIMAL(16, 2) NOT NULL,
  status          ENUM('Evaluated', 'L1 Recommended', 'Awarded', 'Rejected') NOT NULL DEFAULT 'Evaluated',
  submitted_date  DATE NOT NULL,
  CONSTRAINT fk_tender_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS variation_orders (
  id              VARCHAR(64) PRIMARY KEY,
  project_id      VARCHAR(64) NOT NULL,
  vo_number       VARCHAR(48) NOT NULL,
  title           VARCHAR(200) NOT NULL,
  reason          TEXT NOT NULL,
  financial_delta DECIMAL(16, 2) NOT NULL DEFAULT 0.00,
  schedule_days   INT NOT NULL DEFAULT 0,
  status          ENUM('Draft', 'Submitted', 'Approved', 'Rejected') NOT NULL DEFAULT 'Submitted',
  requested_by    VARCHAR(48) NULL,
  created_at      DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_vo_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE,
  CONSTRAINT fk_vo_requester FOREIGN KEY (requested_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pan_rcm_approvals (
  id              VARCHAR(64) PRIMARY KEY,
  project_id      VARCHAR(64) NOT NULL,
  approval_code   VARCHAR(48) NOT NULL,
  name            VARCHAR(200) NOT NULL,
  authority       VARCHAR(140) NOT NULL,
  department      VARCHAR(100) NOT NULL,
  stage           VARCHAR(80) NOT NULL,
  status          ENUM('Pending', 'Under Scrutiny', 'Approved', 'Renewal Due', 'Rejected') NOT NULL DEFAULT 'Pending',
  due_date        DATE NULL,
  remarks         TEXT NULL,
  updated_at      DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_panrcm_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pan_rcm_challans (
  id              VARCHAR(64) PRIMARY KEY,
  project_id      VARCHAR(64) NOT NULL,
  challan_no      VARCHAR(64) NOT NULL UNIQUE,
  tax_section     VARCHAR(48) NOT NULL,
  amount_inr      DECIMAL(16, 2) NOT NULL,
  paid_date       DATE NULL,
  status          ENUM('Pending', 'Paid', 'Verified') NOT NULL DEFAULT 'Pending',
  CONSTRAINT fk_challan_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS contract_clauses (
  id              VARCHAR(64) PRIMARY KEY,
  project_id      VARCHAR(64) NOT NULL,
  clause_ref      VARCHAR(48) NOT NULL,
  title           VARCHAR(180) NOT NULL,
  governing_std   VARCHAR(100) NOT NULL DEFAULT 'FIDIC India / CPWD',
  summary         TEXT NOT NULL,
  risk_rating     ENUM('Low', 'Medium', 'High', 'Critical') NOT NULL DEFAULT 'Medium',
  CONSTRAINT fk_clause_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS erp_documents (
  id              VARCHAR(64) PRIMARY KEY,
  project_id      VARCHAR(64) NULL,
  module_key      VARCHAR(64) NOT NULL,
  doc_code        VARCHAR(64) NOT NULL,
  title           VARCHAR(200) NOT NULL,
  category        VARCHAR(80) NOT NULL,
  revision        VARCHAR(24) NOT NULL DEFAULT 'R0',
  file_url        VARCHAR(512) NULL,
  uploaded_by     VARCHAR(48) NULL,
  status          ENUM('Active', 'Superseded', 'Archived') NOT NULL DEFAULT 'Active',
  created_at      DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_doc_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE SET NULL,
  CONSTRAINT fk_doc_uploader FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
