-- ============================================================================
-- Seed 02: Core ERP Departments & Initial Construction Project Portfolio
-- ============================================================================

INSERT IGNORE INTO departments (id, name, code, head_name, description) VALUES
  ('DEPT-EXEC', 'Executive & PMO',            'EXEC',  'Rajesh Sharma',         'Portfolio governance, PMO controls & strategic oversight'),
  ('DEPT-ENG',  'Engineering & Technical',    'ENG',   'Sandeep Kulkarni',      'Structural engineering, IFC drawings, RFIs & BIM'),
  ('DEPT-SITE', 'Site Operations',            'SITE',  'Anil Deshpande',        'Field construction execution, Mivan cycles & DPRs'),
  ('DEPT-COMM', 'Commercial & Estimation',    'COMM',  'Suresh Menon',          'BOQ estimation, tenders, variation orders & QS'),
  ('DEPT-FIN',  'Finance & Accounts',         'FIN',   'CA Neha Chawla',        'RA billing, GST 18%, TDS 194C & escrow treasury'),
  ('DEPT-PROC', 'Procurement & Supply Chain', 'PROC',  'Vikramjit Bedi',        'MRs, POs, GRN lab release & vendor compliance'),
  ('DEPT-QHSE', 'QA/QC & HSE',                'QHSE',  'Dr. Kavita Joshi',      'Concrete lab testing, NCR closure & BOCW safety'),
  ('DEPT-CRM',  'Real Estate CRM',            'CRM',   'Meenakshi Iyer',        'Unit inventory, bookings, RERA collections & handover'),
  ('DEPT-IT',   'IT & Administration',        'ITADM', 'System Administration', 'ERP access governance, security & RBAC controls');

INSERT IGNORE INTO projects_registry
  (id, code, name, city, location, site_name, status, progress, workforce_count, pending_approvals_count, is_custom)
VALUES
  ('PRJ-MUM-WORLI-200', 'PRJ-WORLI-01',  'Worli Crest Residence Tower',                       'Mumbai',      'Worli Sea Face Road, Lower Parel, Mumbai, Maharashtra',          'Worli Sea Face Site · Zone A',             'On Track', 42, 220, 4, 0),
  ('PRJ-MUM-BANDRA-01', 'PRJ-BANDRA-01', 'Bandra Seafront Luxurious Residence',               'Mumbai',      'Bandstand Waterfront Promenade, Bandra West, Mumbai, Maharashtra', 'Bandstand Waterfront Tower Site',          'On Track', 78, 486, 3, 0),
  ('PRJ-DEL-DLF-02',    'PRJ-GGR-02',    'CyberHub Commercial Complex',                       'Gurugram',    'DLF Cyber City Phase III, Gurugram, Haryana',                     'Cyber City Phase III Commercial Site',     'On Track', 65, 340, 2, 0),
  ('PRJ-BLR-WHT-03',    'PRJ-BLR-03',    'Whitefield Lakeview Residences',                    'Bengaluru',   'ITPL Main Road, Whitefield, Bengaluru, Karnataka',                'Whitefield Twin Towers Site',              'On Track', 82, 215, 1, 0),
  ('PRJ-PUN-HIN-04',    'PRJ-PUN-04',    'Hinjewadi Commercial & Medical Hub',                'Pune',        'Phase II Infotech Park, Hinjewadi, Pune, Maharashtra',            'Hinjewadi Phase II Medical Hub Site',      'At Risk',  40, 158, 3, 0),
  ('PRJ-TAL-HUB',       'YARD-MH-05',    'Taloja Central Logistics, Formwork & Batching Hub', 'Navi Mumbai', 'Plot G-42, Taloja MIDC Industrial Area, Navi Mumbai',             'Taloja MIDC Batching & Yard Site',         'On Track', 91, 94,  1, 0);
