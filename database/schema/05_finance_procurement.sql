-- ============================================================================
-- SAM'S Construction ERP — Finance, Accounts, RA Billing & Procurement
-- Target DBMS: MySQL 8.0+ (InnoDB / utf8mb4_unicode_ci)
-- ============================================================================

CREATE TABLE IF NOT EXISTS vendors (
  id              VARCHAR(64) PRIMARY KEY,
  vendor_code     VARCHAR(48) NOT NULL UNIQUE,
  name            VARCHAR(180) NOT NULL,
  gstin           VARCHAR(20) NOT NULL,
  category        VARCHAR(80) NOT NULL,
  rating          DECIMAL(3, 2) NOT NULL DEFAULT 4.50,
  status          ENUM('Approved', 'Under Review', 'Blacklisted') NOT NULL DEFAULT 'Approved'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS material_requisitions (
  id              VARCHAR(64) PRIMARY KEY,
  project_id      VARCHAR(64) NOT NULL,
  mr_number       VARCHAR(48) NOT NULL UNIQUE,
  material_desc   VARCHAR(200) NOT NULL,
  quantity        DECIMAL(12, 3) NOT NULL,
  unit            VARCHAR(24) NOT NULL,
  required_by     DATE NOT NULL,
  requested_by    VARCHAR(48) NULL,
  status          ENUM('Pending Approval', 'Approved', 'PO Issued', 'Rejected') NOT NULL DEFAULT 'Pending Approval',
  CONSTRAINT fk_mr_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE,
  CONSTRAINT fk_mr_user FOREIGN KEY (requested_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS purchase_orders (
  id              VARCHAR(64) PRIMARY KEY,
  project_id      VARCHAR(64) NOT NULL,
  vendor_id       VARCHAR(64) NOT NULL,
  po_number       VARCHAR(48) NOT NULL UNIQUE,
  gross_amount    DECIMAL(16, 2) NOT NULL,
  gst_amount      DECIMAL(16, 2) NOT NULL,
  total_amount    DECIMAL(16, 2) AS (gross_amount + gst_amount) STORED,
  issued_date     DATE NOT NULL,
  status          ENUM('Draft', 'Issued', 'Partially Received', 'Closed') NOT NULL DEFAULT 'Issued',
  CONSTRAINT fk_po_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE,
  CONSTRAINT fk_po_vendor FOREIGN KEY (vendor_id) REFERENCES vendors(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS grn_records (
  id              VARCHAR(64) PRIMARY KEY,
  project_id      VARCHAR(64) NOT NULL,
  po_id           VARCHAR(64) NOT NULL,
  grn_number      VARCHAR(48) NOT NULL UNIQUE,
  received_date   DATE NOT NULL,
  qc_release_status ENUM('Quarantine', 'Released', 'Rejected') NOT NULL DEFAULT 'Quarantine',
  CONSTRAINT fk_grn_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE,
  CONSTRAINT fk_grn_po FOREIGN KEY (po_id) REFERENCES purchase_orders(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS subcontract_work_orders (
  id              VARCHAR(64) PRIMARY KEY,
  project_id      VARCHAR(64) NOT NULL,
  vendor_id       VARCHAR(64) NOT NULL,
  wo_number       VARCHAR(48) NOT NULL UNIQUE,
  scope_summary   VARCHAR(220) NOT NULL,
  contract_value  DECIMAL(16, 2) NOT NULL,
  retention_pct   DECIMAL(5, 2) NOT NULL DEFAULT 5.00,
  status          ENUM('Active', 'Completed', 'Terminated') NOT NULL DEFAULT 'Active',
  CONSTRAINT fk_wo_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE,
  CONSTRAINT fk_wo_vendor FOREIGN KEY (vendor_id) REFERENCES vendors(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ra_bills (
  id              VARCHAR(64) PRIMARY KEY,
  project_id      VARCHAR(64) NOT NULL,
  bill_number     VARCHAR(48) NOT NULL UNIQUE,
  contractor_name VARCHAR(160) NOT NULL,
  gross_amount    DECIMAL(16, 2) NOT NULL,
  tds_194c_amount DECIMAL(16, 2) NOT NULL DEFAULT 0.00,
  gst_amount      DECIMAL(16, 2) NOT NULL DEFAULT 0.00,
  retention_held  DECIMAL(16, 2) NOT NULL DEFAULT 0.00,
  net_payable     DECIMAL(16, 2) NOT NULL,
  bill_date       DATE NOT NULL,
  status          ENUM('Draft', 'QS Certified', 'Approved', 'Paid') NOT NULL DEFAULT 'Draft',
  CONSTRAINT fk_ra_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS measurement_book_entries (
  id              VARCHAR(64) PRIMARY KEY,
  project_id      VARCHAR(64) NOT NULL,
  ra_bill_id      VARCHAR(64) NULL,
  mb_book_no      VARCHAR(48) NOT NULL,
  boq_ref         VARCHAR(48) NOT NULL,
  measured_qty    DECIMAL(14, 3) NOT NULL,
  recorded_date   DATE NOT NULL,
  CONSTRAINT fk_mb_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE CASCADE,
  CONSTRAINT fk_mb_ra FOREIGN KEY (ra_bill_id) REFERENCES ra_bills(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS gst_returns (
  id              VARCHAR(64) PRIMARY KEY,
  period_label    VARCHAR(32) NOT NULL,
  return_type     ENUM('GSTR-1', 'GSTR-3B', 'TDS-26Q') NOT NULL,
  taxable_value   DECIMAL(16, 2) NOT NULL,
  tax_payable     DECIMAL(16, 2) NOT NULL,
  status          ENUM('Prepared', 'Filed', 'Reconciled') NOT NULL DEFAULT 'Prepared'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS assets (
  id              VARCHAR(64) PRIMARY KEY,
  asset_code      VARCHAR(48) NOT NULL UNIQUE,
  name            VARCHAR(160) NOT NULL,
  project_id      VARCHAR(64) NULL,
  category        VARCHAR(80) NOT NULL,
  book_value_inr  DECIMAL(16, 2) NOT NULL DEFAULT 0.00,
  status          ENUM('Deployed', 'Yard', 'Maintenance', 'Retired') NOT NULL DEFAULT 'Deployed',
  CONSTRAINT fk_asset_project FOREIGN KEY (project_id) REFERENCES projects_registry(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
