-- ============================================================================
-- SAM'S Construction ERP — Real Estate CRM & MahaRERA Escrow Schema
-- Target DBMS: MySQL 8.0+ (InnoDB / utf8mb4_unicode_ci)
-- ============================================================================

CREATE TABLE IF NOT EXISTS crm_leads (
  id              VARCHAR(64) PRIMARY KEY,
  project_id      VARCHAR(64) NOT NULL,
  lead_code       VARCHAR(48) NOT NULL UNIQUE,
  prospect_name   VARCHAR(140) NOT NULL,
  phone           VARCHAR(40) NOT NULL,
  email           VARCHAR(160) NULL,
  source          VARCHAR(80) NOT NULL DEFAULT 'Direct Walk-In',
  budget_lakhs    DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  stage           ENUM('New', 'Site Visit Scheduled', 'Negotiation', 'Booked', 'Lost') NOT NULL DEFAULT 'New',
  assigned_to     VARCHAR(48) NULL,
  created_at      DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_lead_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE,
  CONSTRAINT fk_lead_owner FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS crm_clients (
  id              VARCHAR(64) PRIMARY KEY,
  client_code     VARCHAR(48) NOT NULL UNIQUE,
  full_name       VARCHAR(140) NOT NULL,
  email           VARCHAR(160) NOT NULL,
  phone           VARCHAR(40) NOT NULL,
  kyc_verified    TINYINT(1) NOT NULL DEFAULT 0,
  pan_status      ENUM('Pending', 'Verified') NOT NULL DEFAULT 'Pending',
  created_at      DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tower_units (
  id              VARCHAR(64) PRIMARY KEY,
  project_id      VARCHAR(64) NOT NULL,
  unit_code       VARCHAR(48) NOT NULL,
  tower_name      VARCHAR(48) NOT NULL,
  floor_number    SMALLINT NOT NULL,
  configuration   VARCHAR(48) NOT NULL DEFAULT '3 BHK',
  rera_carpet_sqft DECIMAL(10, 2) NOT NULL,
  base_price_inr  DECIMAL(16, 2) NOT NULL,
  status          ENUM('Available', 'Reserved', 'Booked', 'Handed Over') NOT NULL DEFAULT 'Available',
  UNIQUE KEY uq_proj_unit (project_id, unit_code),
  CONSTRAINT fk_unit_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS crm_quotations (
  id              VARCHAR(64) PRIMARY KEY,
  project_id      VARCHAR(64) NOT NULL,
  lead_id         VARCHAR(64) NULL,
  unit_id         VARCHAR(64) NOT NULL,
  quoted_total    DECIMAL(16, 2) NOT NULL,
  gst_amount      DECIMAL(16, 2) NOT NULL,
  valid_until     DATE NOT NULL,
  status          ENUM('Draft', 'Sent', 'Accepted', 'Expired') NOT NULL DEFAULT 'Sent',
  CONSTRAINT fk_quot_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE,
  CONSTRAINT fk_quot_unit FOREIGN KEY (unit_id) REFERENCES tower_units(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS crm_bookings (
  id              VARCHAR(64) PRIMARY KEY,
  project_id      VARCHAR(64) NOT NULL,
  client_id       VARCHAR(64) NOT NULL,
  unit_id         VARCHAR(64) NOT NULL,
  booking_number  VARCHAR(48) NOT NULL UNIQUE,
  agreement_value DECIMAL(16, 2) NOT NULL,
  booking_date    DATE NOT NULL,
  rera_reg_no     VARCHAR(80) NULL,
  status          ENUM('Active', 'Allotted', 'Cancelled', 'Handed Over') NOT NULL DEFAULT 'Active',
  CONSTRAINT fk_book_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE,
  CONSTRAINT fk_book_client FOREIGN KEY (client_id) REFERENCES crm_clients(id),
  CONSTRAINT fk_book_unit FOREIGN KEY (unit_id) REFERENCES tower_units(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS crm_collections (
  id              VARCHAR(64) PRIMARY KEY,
  project_id      VARCHAR(64) NOT NULL,
  booking_id      VARCHAR(64) NOT NULL,
  demand_ref      VARCHAR(48) NOT NULL UNIQUE,
  milestone_label VARCHAR(140) NOT NULL,
  amount_due      DECIMAL(16, 2) NOT NULL,
  amount_paid     DECIMAL(16, 2) NOT NULL DEFAULT 0.00,
  due_date        DATE NOT NULL,
  status          ENUM('Pending', 'Partial', 'Cleared to RERA Escrow', 'Overdue') NOT NULL DEFAULT 'Pending',
  CONSTRAINT fk_col_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE,
  CONSTRAINT fk_col_booking FOREIGN KEY (booking_id) REFERENCES crm_bookings(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS crm_followups (
  id              VARCHAR(64) PRIMARY KEY,
  project_id      VARCHAR(64) NOT NULL,
  lead_id         VARCHAR(64) NULL,
  client_id       VARCHAR(64) NULL,
  followup_type   ENUM('Call', 'Site Visit', 'Payment Reminder', 'Handover Snag') NOT NULL,
  scheduled_at    DATETIME(3) NOT NULL,
  assigned_to     VARCHAR(48) NULL,
  notes           TEXT NULL,
  status          ENUM('Scheduled', 'Completed', 'Missed') NOT NULL DEFAULT 'Scheduled',
  CONSTRAINT fk_fu_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE,
  CONSTRAINT fk_fu_owner FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS crm_handovers (
  id              VARCHAR(64) PRIMARY KEY,
  booking_id      VARCHAR(64) NOT NULL UNIQUE,
  inspection_date DATE NOT NULL,
  snag_count      INT UNSIGNED NOT NULL DEFAULT 0,
  keys_handed_at  DATE NULL,
  status          ENUM('Scheduled', 'Snag Rectification', 'Completed') NOT NULL DEFAULT 'Scheduled',
  CONSTRAINT fk_ho_booking FOREIGN KEY (booking_id) REFERENCES crm_bookings(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS crm_tickets (
  id              VARCHAR(64) PRIMARY KEY,
  project_id      VARCHAR(64) NOT NULL,
  booking_id      VARCHAR(64) NOT NULL,
  ticket_no       VARCHAR(48) NOT NULL UNIQUE,
  subject         VARCHAR(200) NOT NULL,
  category        ENUM('DLP Snag', 'Billing', 'Documentation', 'Possession') NOT NULL,
  status          ENUM('Open', 'In Progress', 'Resolved') NOT NULL DEFAULT 'Open',
  created_at      DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_tkt_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE,
  CONSTRAINT fk_tkt_booking FOREIGN KEY (booking_id) REFERENCES crm_bookings(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
