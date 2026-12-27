# SAM'S Construction ERP — Business Workflow Architecture

> **Verification Note**: Every workflow below traces the exact sequence of UI triggers, Express route handlers, PostgreSQL transactions, and cross-module side effects verified in the codebase.

---

## 1. Dual Authentication & Portal Routing Workflow

```mermaid
sequenceDiagram
    actor User as ERP User / Super Admin
    participant UI as AuthShowcasePortal / SuperAdminAuthScreen
    participant API as Express Auth / SuperAdmin API
    participant FB as Firebase Auth
    participant DB as PostgreSQL (users, roles, user_sessions)

    alt Standard ERP Login
        User->>UI: Enter email / username / empCode + password
        UI->>API: POST /api/auth/login
        API->>DB: Lookup user + verify PBKDF2-SHA512 + check status='Active'
        API->>DB: Insert user_sessions (portal='erp', 7d TTL) + login_attempts(1)
        API-->>UI: HttpOnly Cookie sams_session + JWT + user + effective permissions
    else Google / Firebase Sign-In
        User->>UI: Click GoogleSignInButton
        UI->>FB: signInWithPopup / signInWithRedirect
        FB-->>UI: Firebase ID Token
        UI->>API: POST /api/auth/firebase-login { idToken }
        API->>FB: admin.auth().verifyIdToken(idToken)
        API->>DB: Upsert user (default ROLE-EMPLOYEE if new) + signJwtToken
        API-->>UI: Cookie + JWT + user
    else Super Admin Portal (/super-admin)
        User->>UI: Visit /super-admin
        UI->>API: GET /api/super-admin/status
        alt superAdminCount == 0
            UI->>API: POST /api/super-admin/bootstrap (optional SETUP_CODE)
            API->>DB: Tx insert users(isSuperAdmin=1), employees, admin_accounts('Super Admin')
        else Already Initialized
            UI->>API: POST /api/super-admin/login
            API->>DB: verifyUserIsSuperAdminFromDb (users + roles + admin_accounts)
            API->>DB: Insert user_sessions (portal='super_admin', 8h TTL)
        end
        API-->>UI: Redirect to 7-tab SuperAdminPortal
    end
```

---

## 2. Centralized Project Lifecycle & Spatial Synchronization

```mermaid
flowchart LR
    Create["Create/Update Project<br/>POST /api/projects<br/>(ProjectFormModal)"] --> Tx["PostgreSQL Transaction<br/>(projectHubController.ts)"]
    Tx --> Proj["Upsert projects<br/>(Central Project ID)"]
    Tx --> Bldgs["Upsert project_buildings<br/>+ auto-create building_floors"]
    Tx --> BimSync["syncProjectBimBundleToPg()<br/>-> bim_models, bim_buildings, bim_floors"]
    Tx --> MapPin["Optional Geocoding<br/>POST /api/maps/geocode<br/>stores lat/lng/geofenceRadiusM"]

    Proj --> Select["User selects Project in any ERP Module"]
    Select --> Hydrate["GET /api/erp/project-details/:projectId<br/>& GET /api/imports/erp-data"]
    Hydrate --> Modules["PMO · Site · Procurement · Finance<br/>Approvals · CRM · 3D BIM · Tasks"]
```

---

## 3. Procurement, Approval Governance & Financial Settlement Workflow

```mermaid
sequenceDiagram
    actor SiteEng as Site Engineer
    actor ProcMgr as Procurement Manager
    actor Approver as Approving Authority
    actor FinAcc as Finance Accountant
    participant API as /api/projects & /api/erp
    participant DB as PostgreSQL

    SiteEng->>API: POST /api/projects/:id/material-request (or /api/erp/procurement)
    API->>DB: Tx: Insert procurement_requests('Pending Approval') + approvals('MATERIAL_REQUEST')
    Approver->>API: POST /api/erp/approvals/:id/decision { decision: 'Approved' }
    API->>DB: Tx: Update approvals + insert approval_history + approval_comments
    API->>DB: Propagate status -> procurement_requests = 'Approved'

    ProcMgr->>API: POST /api/erp/purchase-orders { projectId, vendorId, baseAmount, cgst/sgst }
    API->>DB: Tx: Insert purchase_orders('Pending Approval') + approvals('PURCHASE_ORDER')
    Approver->>API: POST /api/erp/approvals/:id/decision { decision: 'Approved' }
    API->>DB: Propagate status -> purchase_orders = 'Approved'

    FinAcc->>API: POST /api/erp/invoices { projectId, vendorId, poId, grossValue, retentionPct, gstPct, tdsPct }
    API->>DB: Insert invoices('Under QS Verification')
    FinAcc->>API: PATCH /api/erp/invoices/:id { status: 'Certified' }
    FinAcc->>API: POST /api/erp/payments { invoiceId, amount, paymentMode, referenceNo }
    API->>DB: Tx: Insert payments + post debit in financial_transactions('Project Escrow Account')
```

---

## 4. Site DPR -> Inventory -> 3D BIM Progress Synchronization

```mermaid
flowchart TD
    DPR["Site Engineer submits DPR<br/>(SiteOperationsWorkspace / Project3DIntelligenceWorkspace)<br/>POST /api/projects/:id/site-dpr"] --> Tx["PostgreSQL Transaction"]
    Tx --> InsDPR["Insert daily_progress_reports<br/>(manpower counts, qty, buildingId, floorId)"]
    Tx --> UpdFloor{"buildingId & floorId<br/>linked?"}
    UpdFloor -->|Yes| IncFloor["Increment building_floors.progress_pct<br/>& recalculate project_buildings.progress_pct"]
    IncFloor --> IncProj["Recalculate projects.progress"]
    IncProj --> Snap["Create bim_progress_snapshots<br/>or sync bim_floors via /api/bim/progress"]
    UpdFloor -->|No| Done["Commit & Log user_activity_logs"]
    IncProj --> Done

    StockImp["Stock Transaction Import<br/>(ISSUE / RETURN / TRANSFER / GRN)"] --> MatBal["importService.ts recalculates<br/>materials.central_yard_qty / site_a_qty / site_b_qty"]
```

---

## 5. QA/QC & HSE Compliance Workflow

```mermaid
flowchart LR
    subgraph QAQC["Quality Assurance / Quality Control (/api/erp/qaqc)"]
        WIR["WIR (Pour / Steel Check)"] --> Inspect["POST /api/erp/qaqc<br/>inserts quality_inspections"]
        MIR["MIR (Material Lab Test)"] --> Inspect
        Cube["IS 516 Concrete Cube Test"] --> Inspect
        Inspect --> Result{Defect Found?}
        Result -->|Yes| NCR["Raise NCR (Minor / Major / Critical)<br/>with rootCause"]
        NCR --> Close["PATCH /api/erp/qaqc/:id<br/>status -> Closed / Verified"]
        Result -->|No| Pass["Status -> Approved / Passed"]
    end

    subgraph HSE["Health, Safety & Environment (/api/erp/hse)"]
        PTW["Permit To Work (Height / Hot Work)"] --> SaveHSE["POST /api/erp/hse<br/>inserts hse_records"]
        TBT["Toolbox Talk / BOCW Safety Audit"] --> SaveHSE
        SaveHSE --> CloseHSE["PATCH /api/erp/hse/:id<br/>status -> Closed / Compliant"]
    end
```

---

## 6. Real Estate CRM, MahaRERA Compliance & 4-Gate Handover Workflow

```mermaid
flowchart TD
    Lead["Lead Capture<br/>POST /api/crm/leads"] --> DND{"POST /api/crm/leads/:id/ai-qualify<br/>Check TRAI NCPR DND"}
    DND -->|"dnd == 'DND Active'"| Blocked["Block outbound auto-call<br/>Score = 0 (TRAI Compliance)"]
    DND -->|"Consent given"| Score["Deterministic Lead Score + Stage Update"]

    Score --> Quote["Cost Sheet / Quotation<br/>POST /api/crm/quotes<br/>(Floor rise, Parking, GST, Gender Stamp Duty, Reg Cap)"]
    Quote --> Convert["Convert to Allotment<br/>POST /api/crm/quotes/:id/convert"]
    Convert --> TxBook["Tx: Insert erp_crm_bookings<br/>+ Mark erp_re_units = 'Booked'<br/>+ Insert initial Token Demand (erp_crm_transactions)"]

    TxBook --> Demand["Raise Milestone Demand<br/>POST /api/crm/bookings/:id/next-demand"]
    Demand --> ReraCheck{"MahaRERA Sec 13 Guard:<br/>Paid/AV > 10% AND AFS != 'Executed'?"}
    ReraCheck -->|Yes| ReraBlock["HTTP 400 Blocked:<br/>Execute & Register Agreement for Sale first"]
    ReraCheck -->|No| CreateDemand["Insert erp_crm_transactions ('Due')"]

    CreateDemand --> Collect["Record Payment & Escrow Verify<br/>POST /api/crm/collections + /verify"]
    Collect --> Recompute["Recompute erp_crm_bookings.paid ledger"]

    Recompute --> Handover["Possession Handover Gatekeeper<br/>POST /api/crm/handover"]
    Handover --> Gate4{"All 4 Gates Cleared?<br/>dues='Cleared' & oc='Received'<br/>& elec='Active' & fire='NOC Issued'"}
    Gate4 -->|No| Hold["HTTP 400 Rejected / Stay 'Not Ready'"]
    Gate4 -->|Yes| Release["Allow 'Handed Over' + keyHandoverDate<br/>-> Eligible for DLP Tickets (/api/crm/service)"]
```

---

## 7. AI Engineering & Drawing-to-3D Pipeline Workflow

```mermaid
flowchart LR
    Input["Upload CAD / BIM / Plan<br/>(.dxf, .ifc, .dwg, .pdf, .png, .jpg)"] --> DualPath{Target Workflow}

    DualPath -->|"3D Digital Twin"| Draw3D["POST /api/bim/drawings/analyze<br/>(drawingAnalyzerService.ts)"]
    Draw3D --> Extract3D["DXF / IFC Parser OR Gemini Vision<br/>Extract floors, grid, columns, walls"]
    Extract3D --> Persist3D["Tx: Insert uploaded_drawings,<br/>bim_models, bim_buildings, bim_floors,<br/>bim_components, model_versions"]
    Persist3D --> Render3D["DrawingGeneratedScene3D<br/>in Three.js Canvas"]

    DualPath -->|"BOQ & WBS Planning"| DrawBOQ["POST /api/ai/drawing-to-boq<br/>(Gemini gemini-4-hydrogen)"]
    DrawBOQ --> BOQTable["IS-1200 BOQ Items Table"]
    BOQTable --> WBS["POST /api/ai/boq-to-wbs"]
    WBS --> Tasks["Normalized WBS Phases & Tasks"]
```

---

## 8. Enterprise Bulk Excel / CSV Import Engine Workflow

```mermaid
sequenceDiagram
    actor User as Authorized Importer
    participant Modal as ImportModal (FileUploader -> ColumnMapper -> DataPreview)
    participant API as /api/imports
    participant Val as validationService.ts
    participant Imp as importService.ts
    participant DB as PostgreSQL

    User->>API: GET /api/imports/template/:entityKey
    API-->>User: Formatted .xlsx template (with instructions & sample row)
    User->>Modal: Upload .xlsx / .xls / .csv (<=15MB)
    Modal->>API: POST /api/imports/preview (multipart + duplicateStrategy)
    API->>Val: Parse sheet, detect types, auto-map columns, validate against Drizzle schema & FK/unique checks
    API-->>Modal: 20-row preview + missingRequiredFields + up to 300 validationErrors

    User->>Modal: Confirm Mapping & Commit Mode (SKIP_INVALID | ALL_OR_NOTHING)
    Modal->>API: POST /api/imports/execute
    API->>Imp: Save original file to DATA_DIR/uploads/imports/ (SHA-256)
    Imp->>DB: Insert import_jobs('Processing')
    loop Each Row inside Transaction
        Imp->>DB: SAVEPOINT sp_row_N
        Imp->>DB: Enforce enforcePendingApproval if configured
        Imp->>DB: Sanitize CSV formula cells + Upsert into target Drizzle table
        alt Row Error
            Imp->>DB: ROLLBACK TO SAVEPOINT sp_row_N
            Imp->>DB: Log import_validation_errors & import_job_items('FAILED')
            Note over Imp,DB: If commitMode == 'ALL_OR_NOTHING', abort & rollback entire job (HTTP 422)
        end
    end
    Imp->>DB: Update import_jobs summary + record audit_logs & user_activity_logs
    API-->>Modal: Import Execution Report + link to /history/:jobId/errors
```

---

## 9. Google Maps Geofenced Site Check-In & Routing Workflow

```mermaid
flowchart LR
    Load["Open ProjectLocationMapWorkspace"] --> Fetch["GET /api/maps/client-config<br/>& GET /api/maps/projects?autoGeocode=true"]
    Fetch --> GeocodeCache{"lat/lng present &<br/>geocodedAt < 30 days?"}
    GeocodeCache -->|No| GoogleGeo["Server calls Google Geocoding API<br/>updates projects lat/lng/placeId"]
    GeocodeCache -->|Yes| RenderPins["Render Google Map + Geofence Circles"]

    CheckIn["Site Engineer Clicks GPS Check-In<br/>(Browser Geolocation)"] --> PostTrack["POST /api/maps/track-location"]
    PostTrack --> Haversine["Server computes Haversine distance (m)<br/>vs projects.geofenceRadiusM (default 350m)"]
    Haversine --> SaveLog["Insert project_location_logs (insideGeofence: 0|1)<br/>+ user_activity_logs"]

    RouteReq["Dispatch / Material Route Request"] --> RoutesV2["POST /api/maps/route -> Google Routes API v2<br/>(TRAFFIC_AWARE encodedPolyline + duration)"]
```
