# SAM'S Construction ERP — Complete System Architecture

> **Audit Scope & Fidelity Note**: This architecture specification is reverse-engineered directly from the existing **SAM'S Construction ERP** codebase (`server.ts`, `backend/src/`, `frontend/src/`, `src/db/`, `package.json`, `frontend/package.json`). No source files were modified to produce this document, and every component, table, endpoint, and gap reflects the actual implementation.

---

## 1. Executive Technical Summary

**SAM'S Construction ERP** (`SAM'S Solution India ERP`) is a monolithic-hosted, modular React + Express + PostgreSQL (Google Cloud SQL) enterprise resource planning, construction execution, real estate CRM, bulk Excel/CSV ingestion, AI engineering, and 3D BIM workspace application.

| Layer | Implemented Technology Stack | Entry Points & Key Files |
| :--- | :--- | :--- |
| **Runtime & Server** | Node.js + `tsx` + Express 4 (`0.0.0.0:3000`) | `server.ts`, `backend/src/app.ts`, `backend/src/routes/index.ts` |
| **Frontend SPA** | React 19, TypeScript 7 (`vite` 8.3), Tailwind CSS v4, Motion (`motion/react`), Lucide Icons | `frontend/src/App.tsx`, `frontend/src/context/ERPContext.tsx` |
| **Visualization & Maps** | `three` 0.187, `@react-three/fiber` 9.8, `@react-three/drei` 10.7, `chart.js`, `d3`, `@vis.gl/react-google-maps` | `frontend/src/components/bim3d/*`, `frontend/src/components/location/*` |
| **Database & ORM** | PostgreSQL (`pg` pool) via Drizzle ORM (`drizzle-orm` 0.45.4 + `drizzle-kit`), 92 tables | `src/db/index.ts`, `src/db/schema.ts`, `src/db/bootstrap.ts`, `src/db/drizzle.config.ts` |
| **Authentication** | Custom HMAC-SHA256 JWT + HttpOnly `sams_session` cookie + PBKDF2 password hashing + Firebase Auth (Google Sign-In / ID Token verification via `firebase-admin` + Google OAuth 2.0) | `backend/src/auth/authService.ts`, `backend/src/controllers/authController.ts`, `backend/src/middleware/authMiddleware.ts` |
| **AI Services** | Google GenAI TypeScript SDK (`@google/genai` 3.6.0, model `'gemini-4-hydrogen'`, server-side only) | `backend/src/modules/ai-tools/aiController.ts`, `backend/src/modules/office-management/drawingAnalyzerService.ts` |
| **Bulk Ingestion** | `multer` (memory buffer), `xlsx` (SheetJS), custom `csvParser` / validation / Postgres `SAVEPOINT` importer across 48 entity registries | `backend/src/services/importService.ts`, `importConfigRegistry.ts`, `validationService.ts` |
| **File Storage** | Local disk storage under `DATA_DIR/uploads/` (`projects/`, `photos/`, `imports/`) | `projectHubController.ts`, `erpRoutes.ts`, `importService.ts` |

### High-Level Deployment & Request Flow

```mermaid
flowchart TB
    subgraph Browser["Client Browser (SPA on Port 3000)"]
        UI["React 19 + Tailwind v4 UI<br/>(ERPShell & SuperAdminPortal)"]
        Ctx["ERPContext.tsx (Monolithic State + Hydrator)"]
        R3F["Three.js / @react-three/fiber 3D Canvas"]
        GMap["@vis.gl/react-google-maps"]
        FBClient["Firebase Client SDK (Google Auth)"]
        ApiClient["services/api.ts (apiFetch + Bearer/Cookie)"]
    end

    subgraph Server["Node.js + Express Server (server.ts -> backend/src/app.ts)"]
        ViteMW["Dev: Vite Middleware Mode (HMR disabled)<br/>Prod: Express Static (frontend/dist)"]
        CORS["corsMiddleware + trust proxy 1 + JSON 25MB"]
        ReadyMW["ensureDatabaseReady() Gate"]
        AuthMW["authMiddleware (JWT / Cookie / Firebase ID Token / CSRF / RBAC)"]

        subgraph Routers["REST API Routers (/api/*)"]
            RAuth["/api/auth & /auth/google/callback"]
            RSA["/api/super-admin & /api/erp (RBAC)"]
            RErp["/api/erp (Unified Hub & Operational CRUD)"]
            RProj["/api/projects (Hub, Docs, Tasks, DPR, MR)"]
            RBim["/api/bim (3D Store, Analysis, Snapshots)"]
            RCrm["/api/crm (Full Real Estate & RERA Lifecycle)"]
            RMaps["/api/maps (Geocoding, Routes, Geofence)"]
            RAi["/api/ai (Gemini Chat, Drawing, BOQ, WBS, OCR)"]
            RImp["/api/imports (Preview, Execute, Sync, History)"]
        end

        Disk[("Local Disk<br/>DATA_DIR/uploads/{projects,photos,imports}")]
    end

    subgraph External["Managed External Services"]
        CloudSQL[("Cloud SQL PostgreSQL<br/>(92 Drizzle Tables)")]
        Gemini["Google Gemini API<br/>(gemini-4-hydrogen)"]
        GoogleMaps["Google Maps Platform APIs<br/>(Geocoding + Routes v2)"]
        GoogleAuth["Firebase Auth / Google OAuth 2.0"]
    end

    UI --> Ctx
    UI --> R3F
    UI --> GMap
    UI --> FBClient
    Ctx --> ApiClient
    ApiClient -->|"HTTP /api/* (Cookie + Bearer)"| CORS
    CORS --> ViteMW
    CORS --> ReadyMW --> AuthMW --> Routers
    Routers -->|"Drizzle ORM + pg Pool"| CloudSQL
    RProj & RErp & RImp --> Disk
    RAi & RBim --> Gemini
    RMaps --> GoogleMaps
    FBClient & RAuth --> GoogleAuth
```

---

## 2. Frontend Architecture

The frontend lives in `/frontend/src` (independent `frontend/package.json` & `frontend/vite.config.ts`) and uses a **state-driven workspace shell** rather than URL-per-module routing:

- **URL Routing Scope (`frontend/src/utils/navigation.ts` & `App.tsx`)**:
  - Only **two top-level browser routes** exist:
    1. `/` (Main ERP Shell: renders `AuthShowcasePortal` when unauthenticated, `ProfilePage` when `profileOpen`, or `Sidebar` + `Header` + `Breadcrumbs` + `ERPWorkspaceRouter` when authenticated).
    2. `/super-admin` (`SuperAdminRouteHost`: verifies `isSuperAdmin || canonicalRole === 'SUPER_ADMIN'` and mounts `SuperAdminPortal`).
  - Inside the ERP shell, all 21 submodules (`SubmoduleId` in `types/erp.ts`) switch via React state (`activeCategory`, `activeSubmodule`, `activeCrmTab`, `activeApprovalTab`) in `ERPContext.tsx` and are rendered by `ERPWorkspaceRouter` in `App.tsx`.
- **Module Gatekeeping (`App.tsx:getRequiredModuleKey`)**:
  - Checks `isModuleAccessible(requiredKey)` against effective permissions hydrated from `GET /api/erp/my-permissions`. `executive-dashboard` requires no module key (`null`).
- **Central State & Synchronization (`ERPContext.tsx` + `utils/dbSyncMapper.ts`)**:
  - **Monolithic Context (`~4,909` lines)**: Holds initial/seed state (`initialData.ts`, `panrcmData.ts`, `bim3dData.ts`) and overlays live PostgreSQL data fetched at login/mount from `/api/imports/erp-data`, `/api/bim/store`, `/api/erp/my-permissions`, and `/api/crm/workspace`.
  - **Persistence Split (Critical Architectural Finding)**:
    - *Fully DB-backed flows*: Auth/Profile, Super Admin Portal, Projects/Documents/Tasks, 3D BIM store/models/phases/progress/snapshots/drawing-analysis, Site DPR & MRs (via `/api/projects/:id/*`), QA/QC, HSE, Site Photos, Procurement MRs/POs/Vendors, Invoices, Payments, Approvals, Real Estate CRM (`/api/crm/*`), Google Maps Geofence/Tracking (`/api/maps/*`), AI Tools (`/api/ai/*`), Bulk Imports (`/api/imports/*`), and PMO Milestone/Phase sync.
    - *Partially Local / Seed-Only React State*: Several specialized office sub-tabs (`HRAdminWorkspace` attendance/payroll/leaves mutations triggered outside bulk import, `AssetManagementWorkspace` maintenance logs, `EstimationCommercialWorkspace` manual tender/VO edits, `SiteOperationsWorkspace` local equipment/workforce modals) mutate React state inside `ERPContext` unless ingested via Excel Bulk Import (`/api/imports/execute`), because dedicated POST/PATCH endpoints for those sub-ledgers do not yet exist in `erpRoutes.ts`.
- **Component Domains**:
  - `auth/`: `AuthShowcasePortal`, `LoginPage`, `SignUpPage`, `CreateAccountPage`, `GoogleSignInButton`, `SamsBrandLogo`
  - `superadmin/`: `SuperAdminPortal`, `SuperAdminAuthScreen`, `SuperAdminDashboardTab`, `SuperAdminAdminsTab`, `SuperAdminUsersTab`, `SuperAdminRolesModulesTab`, `SuperAdminActivitiesTab`, `SuperAdminAuditSystemTab`
  - `layout/`: `Sidebar`, `Header`, `Breadcrumbs`, `GlobalSearchModal`, `NotificationsDrawer`
  - `executive/`: `ExecutiveDashboard`
  - `office/`: `PMOWorkspace`, `PMOMilestoneTimeline`, `PANRCMApprovalsWorkspace`, `EstimationCommercialWorkspace`, `ProcurementWorkspace`, `FinanceAccountsWorkspace`, `HRAdminWorkspace`, `ContractsWorkspace`, `VendorSupplierWorkspace`, `DocumentManagementWorkspace`, `AssetManagementWorkspace`, `ReportsAnalyticsWorkspace`
  - `site/`: `SiteOperationsWorkspace`, `EngineeringTechnicalWorkspace`, `QAQCWorkspace`, `HSEWorkspace`
  - `bim3d/`: `Project3DIntelligenceWorkspace`, `BuildingModel3D`, `TownshipScene3D`, `CameraRig3D`, `DrawingTo3DModal`, `ProjectCard3DPreview`, `ProjectComparisonView`, `ProjectFormModal`, `ProjectGanttBottomPanel`, `ProjectTasksScheduler`, `SamsConstructionIntelligencePanel`
  - `location/`: `ProjectLocationMapWorkspace`
  - `crm/`: `CRMWorkspace`, `CRMDashboardView`, `crmUtils`
  - `ai/`: `AIToolsWorkspace`, `DrawingToBOQTool`, `BOQToWBSTool`, `ScannerTool`, `ImageConverterTool`
  - `import/` & `pages/`: `ImportButton`, `ImportModal`, `FileUploader`, `ColumnMapper`, `DataPreview`, `ValidationSummary`, `ImportProgress`, `SyncedDbLedgerSection`, `ImportHistory`
  - `profile/` & `ui/`: `ProfilePage`, shared UI primitives (`DataTable`, `KpiCard`, `ModalShell`, `StatusBadge`, `SectionCard`, `FormFields`, `ErpButton`, `PageHeader`, `EmptyState`, `LoadingState`)

---

## 3. Backend Architecture

The Express backend (`backend/src/`) follows a layered Controller/Router/Service structure with Drizzle ORM:

1. **Bootstrap & Middleware (`backend/src/app.ts`)**:
   - `trust proxy = 1` (supports X-Forwarded-Proto behind Cloud Run / AI Studio reverse proxy).
   - `corsMiddleware` (`backend/src/middleware/cors.ts`) and `express.json({ limit: '25mb' })` (needed for base64 document/drawing image payloads sent to Gemini & Maps).
   - `ensureDatabaseReady()` middleware (`backend/src/routes/index.ts`) lazily verifies PostgreSQL connectivity, bootstraps core RBAC roles/modules/permissions/departments/projects/CRM defaults, and enforces a single-flight initialization lock.
2. **Router Mounting (`/api` in `backend/src/routes/index.ts`)**:
   - `/api/health` -> DB readiness ping.
   - `/api/auth` & root `/auth/google/callback` -> `authRouter`, `oauthCallbackRouter`.
   - `/api/super-admin` -> `superAdminRouter`.
   - `/api/erp` -> `erpRbacRouter` (`/my-permissions`, `/activity`) + `erpRouter` (unified project details, departments, budgets, buildings, floors, milestones, DPR, expenses, QA/QC, HSE, photos, procurement, POs, vendors, materials, invoices, payments, approvals, CRM contracts/comms, BIM component progress, analytics).
   - `/api/bim` -> `bimRouter` (3D store, projects, progress, phases, models, drawing analysis, snapshots).
   - `/api/projects` -> `projectHubRouter` (centralized project CRUD, physical file upload/download, tasks CRUD, DPR-with-BIM sync, site MR).
   - `/api/maps` -> `mapsRouter` (Google Maps key config, auto-geocode, geocode/reverse-geocode, site pin/geofence update, ComputeRoutes v2, GPS tracking logs).
   - `/api/ai` -> `aiRouter` (Gemini chat, executive analysis, BIM intelligence, SVG drawing generator, drawing-to-BOQ, BOQ-to-WBS, OCR document scanner).
   - `/api/imports` -> `importRouter` (config, Excel template download, preview/type-detection, bulk execute, PMO Excel sync, job history/errors/file download, full DB snapshot, dashboard summary).
   - `/api/crm` -> `crmRouter` (complete real estate workspace, statutory config, project rates, units, leads + AI qualification, tasks/followups, quotes + conversion, bookings + milestone demand, loans, buyer KYC, collections + escrow verification, handover 4-gate check, DLP service tickets).

---

## 4. API Architecture

- **Protocol & Format**: JSON over REST (`/api/*`), plus `multipart/form-data` (`multer` memory or disk storage) for file uploads (`importRoutes`, `projectHubRoutes`, `bimRoutes`, `erpRoutes` photos) and binary/XLSX/CSV responses for downloads.
- **Standardized Response Envelopes**:
  - Success payloads typically include `{ ok: true, ... }` (e.g., `{ ok: true, items, pagination }` in `erpRoutes.ts` using `paginateSlice` + `rowsToSnake`, or domain objects like `{ ok: true, workspace }` in `crmController.ts`).
  - Errors return HTTP `400` / `401` / `403` / `404` / `409` / `422` / `429` / `500` / `503` with `{ error: string }`.
- **Database Serialization**: `backend/src/config/database.ts` exports `toSnakeRow()` / `rowsToSnake()` to translate Drizzle camelCase TypeScript fields to canonical snake_case API payloads expected by `dbSyncMapper.ts`.
- **Rate / Payload Safeguards**:
  - `express.json({ limit: '25mb' })`
  - Multer limits: Imports `15 MB` (`fileParserService.ts`), Site Photos `15 MB` x 5 files, Drawings `25 MB`, Project Docs `25 MB` x 10 files.

---

## 5. Database Architecture

- **Engine & Driver**: Google Cloud SQL PostgreSQL connected via `pg.Pool` (`src/db/index.ts`, max 10 connections, SSL support, `DATABASE_URL` or Cloud SQL Unix socket `/cloudsql/<instance>`).
- **ORM & Schema**: Drizzle ORM (`src/db/schema.ts`, 2,212 lines) defining **92 PostgreSQL tables** and **9 explicit Drizzle relation definitions**.
- **Centralized Project Integration**: Nearly all operational tables reference `projects.id` via foreign keys (with `ON DELETE CASCADE` for tightly owned project children like `project_buildings`, `daily_progress_reports`, `bim_models`, `tasks`, and `ON DELETE SET NULL` for cross-project registries like `clients`, `vendors`, `payments`, `approvals`, `erp_crm_*`).
- **Bootstrap & Seeding (`src/db/bootstrap.ts`)**: Seeds 15 ERP modules, 7 permission actions, 8 system roles + default role-permission matrix, 9 departments, 7 flagship construction projects, project buildings/floors/BIM models, CRM statutory rates, and approval workflows. Also contains legacy `node:sqlite` (`sams_erp.db`) migration helper code for older local setups.

---

## 6. Authentication & RBAC Architecture

- **Dual Authentication Modes**:
  1. **Native Credential Auth**: PBKDF2-SHA512 password hashing (`100,000` iterations, 16-byte random salt, timing-safe comparison in `utils/crypto.ts`). Supports login via Email, Username, or Employee Code across `users` + `employees`.
  2. **Firebase / Google OAuth 2.0**: Client-side Firebase Sign-In (`GoogleSignInButton.tsx` -> `POST /api/auth/firebase-login` verified via `firebase-admin`) and server-assisted Google OAuth 2.0 callback (`/api/auth/google/url` -> `/auth/google/callback`).
- **Session & CSRF Model**:
  - Custom HS256 JWT (`SUB`, `JTI` = `user_sessions.id`, `portal`: `'erp' | 'super_admin'`).
  - Dual transport: `HttpOnly` `sams_session` cookie (`Secure; SameSite=None; Partitioned` over HTTPS) AND in-memory Bearer token (`api.ts`).
  - Cookie-authenticated mutating requests (`POST/PUT/PATCH/DELETE`) must pass `verifyCookieCsrf` (Origin/Referer host validation or `X-Requested-With: XMLHttpRequest`).
- **RBAC Resolution (`permissions/rbacService.ts`)**:
  - **15 Modules** x **7 Actions** (`view`, `create`, `edit`, `delete`, `approve`, `export`, `manage`) = **105 granular permissions**.
  - Resolution order: `Super Admin` (all `true` when `isSuperAdmin === 1`) -> `role_permissions` baseline -> `user_permissions` explicit per-user overrides -> `modules.isActive === 1` global kill-switch check.

---

## 7. AI Services Architecture

- **Strict Server-Side Key Isolation**: All Gemini calls execute exclusively on the Express backend using `@google/genai` (`aiController.ts` and `drawingAnalyzerService.ts`) with model `'gemini-4-hydrogen'`.
- **Supported AI Workflows**:
  1. **Executive ERP Copilot (`/api/ai/chat`)**: Context-injected JSON summary of active projects, milestones, approvals, and financials.
  2. **Module Deep-Dive Briefs (`/api/ai/analyze`)**: Targeted risk/cashflow/compliance analysis (`PMO`, `FINANCE`, `CRM`, `PANRCM`, `APPROVAL_DOC`).
  3. **BIM Structural & Risk Intelligence (`/api/ai/bim-intelligence`)**: Evaluates active 3D structure telemetry, floors, tasks, and MRs.
  4. **2D CAD/SVG Blueprint Synthesis (`/api/ai/generate-drawing`)**: Prompts Gemini for architectural/structural SVG markup, then runs a regex XSS sanitizer (strips `<script>`, `on*=` attributes, `javascript:` URLs).
  5. **Multimodal Drawing-to-BOQ (`/api/ai/drawing-to-boq`)** & **BOQ-to-WBS (`/api/ai/boq-to-wbs`)**: Extracts structured Indian IS-1200 BOQ tables and CPM WBS task schedules.
  6. **Invoice/Challan OCR Scanner (`/api/ai/scan-document`)**: Extracts GSTIN, invoice totals, vendor metadata, and HSN/SAC line items from uploaded PDFs/images.
  7. **Multimodal Drawing-to-3D Extraction (`drawingAnalyzerService.ts`)**: Uses Gemini Vision for PDF/PNG/JPG architectural plans alongside deterministic ASCII DXF and IFC STEP parsers.
  8. **CRM Lead AI Qualification (`crmController.ts:aiQualifyLead`)**: Note—currently implemented as a **deterministic scoring + TRAI NCPR DND check** (`dnd === 'DND Active'` compliance guard), NOT an LLM call.

---

## 8. 3D BIM Architecture

- **Rendering Engine**: `Three.js` + `@react-three/fiber` `<Canvas>` + `@react-three/drei` (`OrbitControls`, `Grid`, `ContactShadows`, `Html`, `Line`) wrapped in `CanvasErrorBoundary` with explicit `webglcontextlost` recovery and React fallback UI.
- **Scene Modes (`Project3DIntelligenceWorkspace.tsx`)**:
  - `BuildingModel3D`: Single high-rise / residential / commercial / hospital parametric structural tower (basement levels, columns, slabs, core shear wall, curtain glazing, animated `TowerCrane3D`, MEP risers, interior floor slab highlighting, horizontal/vertical section clipping planes, optional `.glb`/`.gltf` + `DRACOLoader` custom asset mount).
  - `TownshipScene3D`: Multi-zone 158m x 108m township masterplan (6 high-rise towers, 12 villas with pitched roofs, clubhouse, instanced trees, streetlights, internal roads, utility STP/substation).
  - `DrawingGeneratedScene3D`: Dynamic 3D structural twin reconstructed from parsed CAD/IFC/PDF drawing JSON (`bim_buildings`, `bim_floors`, `bim_components`).
- **Two-Way ERP Synchronization**: Clicking a building, floor, or element in 3D filters/creates Tasks, DPRs (which increment floor & project progress + record `bim_progress_snapshots`), and Material Requisitions.

---

## 9. File Management Architecture

All persistent binary uploads are currently stored on the local server filesystem under `DATA_DIR/uploads/` (`env.ts` -> `/app/applet/data/uploads` or configured `DATA_DIR`) and tracked by metadata rows in PostgreSQL:

| Domain | Upload Middleware | Allowed Formats / Limits | Storage Path Pattern | DB Metadata Table |
| :--- | :--- | :--- | :--- | :--- |
| **Project Documents** | `multer.diskStorage` (`projectHubRoutes.ts`) | `.pdf, .dwg, .dxf, .ifc, .png, .jpg, .jpeg, .xlsx, .xls, .csv, .doc, .docx` (25MB x 10) | `uploads/projects/<safeProjectId>/<ts>_<name>` | `project_documents` |
| **Site Photographs** | `multer.memoryStorage` -> `fsp.writeFile` (`erpRoutes.ts`) | `.jpg, .jpeg, .png, .webp` (15MB x 5) | `uploads/photos/<safeProjectId>/<ts>_<name>` | `site_photographs` |
| **3D / CAD Drawings** | `multer.memoryStorage` -> disk (`drawingAnalyzerService.ts`) | `.dxf, .ifc, .dwg, .pdf, .png, .jpg, .jpeg, .webp` (25MB x 1) | `uploads/drawings/` (or project uploads) | `uploaded_drawings`, `bim_models` |
| **Bulk Excel/CSV Imports** | `multer.memoryStorage` -> `fsp.writeFile` (`importService.ts`) | `.xlsx, .xls, .csv` (15MB x 1) | `uploads/imports/<jobId>_<name>` | `import_jobs` |

*(Gap Note: Local disk storage is ephemeral on stateless container platforms like Cloud Run; Google Cloud Storage migration is documented in `SYSTEM_GAP_ANALYSIS.md`.)*

---

## 10. External Integrations

| External System | Integration Pattern | Purpose | Configuration / Env Vars |
| :--- | :--- | :--- | :--- |
| **Google Cloud SQL (PostgreSQL)** | `pg.Pool` + Drizzle ORM (`src/db/index.ts`) | Primary relational persistence across all 92 ERP tables | `DATABASE_URL`, `PG*`, or `CLOUD_SQL_CONNECTION_NAME` |
| **Google Gemini API (`@google/genai`)** | Server-side SDK (`gemini-4-hydrogen`) | AI Copilot, BOQ/WBS generation, OCR, CAD/PDF drawing parsing | `GEMINI_API_KEY` |
| **Google Maps Platform** | Server-side REST proxy (`mapsRoutes.ts`) + `@vis.gl/react-google-maps` | Address geocoding, reverse geocoding, Routes API v2 traffic routing, geofence site check-ins | `GOOGLE_MAPS_API_KEY` / `VITE_GOOGLE_MAPS_API_KEY` |
| **Firebase Auth & Admin SDK** | Client Firebase SDK + server `firebase-admin` (`authController.ts`) | Google Sign-In ID token verification & user auto-provisioning | `VITE_FIREBASE_*`, `FIREBASE_PROJECT_ID` / service account |
| **Google OAuth 2.0 (Direct)** | Server redirect URL + token exchange (`authController.ts`) | Alternate Google sign-in flow when configured | `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `APP_URL` |
| **Optional `dwg2dxf` / LibreCAD CLI** | `execFile` subprocess (`drawingAnalyzerService.ts`) | Binary `.dwg` to ASCII `.dxf` conversion if installed in OS PATH | Host OS binary (`dwg2dxf`) |
