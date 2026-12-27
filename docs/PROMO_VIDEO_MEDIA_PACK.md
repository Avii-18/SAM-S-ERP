# SAM'S Construction ERP — Office Image Pack & Promotional Video Media Guide

This media guide organizes every image asset available in the workspace for **office presentations, brochures, internal training decks, and promotional video production**, mapped across **every module and page** of **SAM'S Construction ERP**.

> **Note:** No ERP application source code was modified. All promotional assets live outside the running ERP UI routes.

---

## 1. Widescreen (16:9) Promotional ERP UI Showcase Images

Six studio-rendered widescreen (`16:9`) UI showcase visuals matching the official **SAM'S Solution** brand palette (`#062B23` Deep Emerald, `#F4EEE4` Warm Ivory, `#B99A65` Champagne Gold) are available in `/src/assets/images/`:

| # | Image File (`/src/assets/images/...`) | Modules & Pages Covered | Best Video / Office Use |
|---|---|---|---|
| **1** | `erp_executive_overview_1796990458769.jpg` | **Executive Dashboard** (`executive-dashboard`), Project Portfolio Hero Banner, WBS Progress Bars, Budget Burn vs. S-Curve, Cost Breakdown Donut, KPI Cards | Opening hero shot, boardroom overview slide, portfolio KPI highlight |
| **2** | `office_management_suite_1796990460443.jpg` | **Office Management Suite** (`office-pmo`, `office-estimation`, `office-procurement`, `office-finance`, `office-hr`, `office-contracts`, `office-vendors`, `office-documents`, `office-assets`, `office-reports`, `office-imports`) | Multi-panel showcase of PMO Gantt, Master IS-1200 BOQ, POs & GRN, RA Billing / GST / TDS, HR Payroll, and Excel/CSV Bulk Import |
| **3** | `site_qaqc_hse_maps_1796990461516.jpg` | **Site Management Suite** (`site-operations`, `project-location-map`, `site-engineering`, `site-qaqc`, `site-hse`) | Field execution scene: DPR Manpower & Work Logs, Material Consumption Gauges, QA/QC Concrete Cube IS-516 & NCRs, HSE PTW Checklist, Google Maps 350m GPS Geofence |
| **4** | `bim_3d_intelligence_1796990461852.jpg` | **3D BIM Intelligence & Engineering** (`3d-intelligence`, `site-engineering`) | Hero tech centerpiece: Interactive Three.js WebGL Multi-Tower Digital Twin, Floor Completion Heatmap, Wireframe/CAD Overlay, Floor Inspector, Gantt Timeline Scrubber |
| **5** | `realestate_crm_rera_1796990463435.jpg` | **Real Estate CRM & MahaRERA** (`crm-workspace` — all 13 tabs) | Sales & Finance scene: Tower Unit Inventory Grid, Lead Conversion Funnel, Indian Stamp Duty & GST Cost Sheet, MahaRERA 70% Escrow Ledger, OC & Possession 4-Gate Checklist, 5-Yr DLP Snags |
| **6** | `ai_approvals_superadmin_1796990464357.jpg` | **PANRCM Approvals (6 tabs), Gemini AI Tools (5 tabs) & Super Admin Portal (`/super-admin`)** | Closing governance & AI power slide: Statutory Approval Kanban, Gemini Drawing-to-BOQ & Invoice OCR, Dark-Emerald Super Admin 15×7 RBAC Matrix & Audit Logs |

---

## 2. Existing Official Office, Project & Branding Photos

Already stored in `/frontend/src/assets/images/` and `/frontend/public/assets/aistudio/` (used directly inside the live ERP):

| Asset Name | Workspace File Path | Subject / Recommended Office & Video Role |
|---|---|---|
| **SAM Construction ERP Official Logo** | `/frontend/public/assets/aistudio/image_acf7db01.png` | Official **SAM'S SOLUTION — Integrates & Empowers** high-res logo (`2.0 MB`) for video intro/outro bumpers, letterheads, and watermarks |
| **Mumbai Skyline Hero** | `/frontend/src/assets/images/hero_mumbai_skyline_1795011992544.jpg` | Executive Dashboard & Login backdrop — opening aerial skyline establishing shot |
| **Worli Crest Residential Tower** | `/frontend/src/assets/images/worli_crest_tower_1795011993558.jpg` | Luxury high-rise project card (`PRJ-01`) — Real Estate CRM & sales backdrop |
| **Bandra Seafront Commercial** | `/frontend/src/assets/images/bandra_seafront_tower_1795011993740.jpg` | Commercial tower project card — corporate client & leasing showcase |
| **Tower Crane Active Site** | `/frontend/src/assets/images/tower_crane_site_1795011994839.jpg` | Construction crane silhouette & site backdrop — transition B-roll before Site Operations |
| **Cyberhub Gurugram Tower** | `/frontend/src/assets/images/cyberhub_gurugram_tower_1795013210569.jpg` | Commercial IT hub tower — multi-city portfolio montage |
| **Whitefield Lakeview Bengaluru** | `/frontend/src/assets/images/whitefield_lakeview_bengaluru_1795013210687.jpg` | Residential campus — multi-city portfolio montage |
| **Hinjewadi Medical Tower Pune** | `/frontend/src/assets/images/hinjewadi_medical_pune_1795013212053.jpg` | Institutional / hospital project — multi-city portfolio montage |
| **Taloja Industrial Logistics Yard** | `/frontend/src/assets/images/taloja_logistics_yard_1795013211687.jpg` | Warehouse / industrial supply yard — Procurement & Plant/Assets backdrop |
| **Bandra Curtainwall Facade Site** | `/frontend/src/assets/images/bandra_curtainwall_site_1795013211624.jpg` | Facade installation & engineering progress — QA/QC & Engineering B-roll |
| **Executive / Director Avatar** | `/frontend/src/assets/images/avatar_rajesh_sharma_1795011994741.jpg` | Leadership profile portrait for testimonial / executive walkthrough callout |

---

## 3. Complete Page-by-Page Module Mapping

Every page and tab in `Sidebar.tsx` and `App.tsx` mapped to its visual asset:

| Division | Module / Page Name | Route / Submodule Key | Visual Asset Reference |
|---|---|---|---|
| **Authentication** | Login & Workspace Access Portal | `AuthShowcasePortal` | `image_acf7db01.png` + `hero_mumbai_skyline_1795011992544.jpg` |
| **Executive** | Executive Dashboard | `executive-dashboard` | `erp_executive_overview_1796990458769.jpg` |
| **Approval & NOC** | Approvals Dashboard, Rule Engine & Rules, Master Register (47), Approval Stages (Kanban), AI Compliance Risk, Fee & Expiry Ledger | `approval-workspace` (6 PANRCM tabs) | `ai_approvals_superadmin_1796990464357.jpg` |
| **Office Management** | PMO & Controls | `office-pmo` | `office_management_suite_1796990460443.jpg` |
| **Office Management** | Estimation & BOQ (IS-1200) | `office-estimation` | `office_management_suite_1796990460443.jpg` |
| **Office Management** | Procurement & GRN | `office-procurement` | `office_management_suite_1796990460443.jpg` + `taloja_logistics_yard_1795013211687.jpg` |
| **Office Management** | Finance, MB & GST | `office-finance` | `office_management_suite_1796990460443.jpg` |
| **Office Management** | HR, Camp & Payroll | `office-hr` | `office_management_suite_1796990460443.jpg` |
| **Office Management** | Contracts & Claims | `office-contracts` | `office_management_suite_1796990460443.jpg` |
| **Office Management** | Vendor Directory | `office-vendors` | `office_management_suite_1796990460443.jpg` |
| **Office Management** | Documents & NOCs | `office-documents` | `office_management_suite_1796990460443.jpg` |
| **Office Management** | Plant & Assets | `office-assets` | `office_management_suite_1796990460443.jpg` + `tower_crane_site_1795011994839.jpg` |
| **Office Management** | P&L & Cashflow | `office-reports` | `erp_executive_overview_1796990458769.jpg` + `office_management_suite_1796990460443.jpg` |
| **Office Management** | Excel / CSV Import Hub | `office-imports` | `office_management_suite_1796990460443.jpg` |
| **Site Management** | Site Operations (DPR, Manpower, Materials) | `site-operations` | `site_qaqc_hse_maps_1796990461516.jpg` |
| **Site Management** | Project Location & GPS (350m Geofence) | `project-location-map` | `site_qaqc_hse_maps_1796990461516.jpg` |
| **Site Management** | Engineering & Technical + 3D BIM Workspace | `site-engineering` / `3d-intelligence` | `bim_3d_intelligence_1796990461852.jpg` + `bandra_curtainwall_site_1795013211624.jpg` |
| **Site Management** | Quality Control (QAQC) | `site-qaqc` | `site_qaqc_hse_maps_1796990461516.jpg` |
| **Site Management** | HSE (Health, Safety, Environment) | `site-hse` | `site_qaqc_hse_maps_1796990461516.jpg` |
| **Real Estate CRM** | CRM Overview, Leads, Follow-ups, Unit Grid, Cost Sheets & GST, Bookings & AFS, Home Loans, Customers 360°, RERA Escrow, OC & Possession, 5-Yr DLP Snags, RERA Rates, Sales MIS | `crm-workspace` (13 tabs) | `realestate_crm_rera_1796990463435.jpg` + `worli_crest_tower_1795011993558.jpg` |
| **AI Tools** | PMO Risk & Contract AI, Drawing & BOQ AI, BOQ to WBS Planner, Document Scanner, Image Converter | `ai-workspace` (5 tabs) | `ai_approvals_superadmin_1796990464357.jpg` |
| **Administration** | User Profile & Security + Super Admin Control Center | `ProfilePage` & `/super-admin` | `ai_approvals_superadmin_1796990464357.jpg` |

---

## 4. Ready-to-Use 75-Second Promotional Video Storyboard

Designed for **1920×1080 (16:9)** landscape editing (Premiere Pro, DaVinci Resolve, CapCut, or Canva Video):

| Scene | Time | Visual Asset(s) | On-Screen Headline / Lower Third | Motion & Transition |
|---|---|---|---|---|
| **1. Brand Open** | `0:00 – 0:06` | `hero_mumbai_skyline_1795011992544.jpg` → overlay `image_acf7db01.png` | **SAM'S Construction ERP** — *Integrates & Empowers* | Slow zoom-in on skyline, gold light-sweep into logo |
| **2. Portfolio Command** | `0:06 – 0:15` | `erp_executive_overview_1796990458769.jpg` | **One Unified Command Center** · Real-Time Portfolio Budget, S-Curve & WBS Tracking | Smooth pan across KPI row and S-curve chart |
| **3. Office & Commercial** | `0:15 – 0:26` | `office_management_suite_1796990460443.jpg` + cutaways of `taloja_logistics_yard_1795013211687.jpg` | **Complete Office Control** · IS-1200 BOQ, Procurement GRN, GST/TDS Billing & Excel Import | Split-reveal across PMO Gantt, BOQ, and Finance ledgers |
| **4. Site, QAQC & GPS** | `0:26 – 0:38` | `tower_crane_site_1795011994839.jpg` → `site_qaqc_hse_maps_1796990461516.jpg` | **Field-to-Office Sync** · Daily DPR, Concrete Cube QA/QC, HSE Permits & 350m GPS Geofence | Cross-dissolve from real crane photo into live site dashboard |
| **5. 3D BIM Digital Twin** | `0:38 – 0:49` | `bim_3d_intelligence_1796990461852.jpg` + `bandra_curtainwall_site_1795013211624.jpg` | **Live 3D BIM Intelligence** · Interactive Structural Digital Twin & Floor Progress Mapping | Dramatic dark-emerald push-in on 3D high-rise model |
| **6. Real Estate CRM & RERA** | `0:49 – 0:60` | `worli_crest_tower_1795011993558.jpg` → `realestate_crm_rera_1796990463435.jpg` | **End-to-End Real Estate CRM** · Unit Matrix, Automated Cost Sheets & 70% MahaRERA Escrow | Slide transition from tower exterior to unit inventory grid |
| **7. Statutory, AI & Admin** | `0:60 – 0:70` | `ai_approvals_superadmin_1796990464357.jpg` | **AI Copilot, PANRCM Approvals & RBAC Security** · Drawing-to-BOQ & Enterprise Access Control | Three-panel showcase sweep highlighting AI & Admin matrix |
| **8. Closing CTA** | `0:70 – 0:75` | `cyberhub_gurugram_tower_1795013210569.jpg`, `whitefield_lakeview_bengaluru_1795013210687.jpg`, `hinjewadi_medical_pune_1795013212053.jpg` + `image_acf7db01.png` | **Build Smarter Across Every Site** · SAM'S Construction ERP | Fast 3-city montage ending on clean SAM'S Solution logo lockup |

---

## 5. Capturing Additional Live Screens (Optional)

If you want exact live-data screenshots showing your company's custom entries for specific sub-tabs:
1. Open the running application in Chrome/Edge at **1920×1080** (`F11` fullscreen).
2. Switch through each sidebar item in **Approval & NOC**, **Office Management**, **Site Management**, **Real Estate CRM**, **AI Tools**, and `/super-admin`.
3. Pair those screen recordings directly alongside the `16:9` showcase slides and real site photography listed above.
