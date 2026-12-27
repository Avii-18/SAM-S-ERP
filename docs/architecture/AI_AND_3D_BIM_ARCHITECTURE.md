# SAM'S Construction ERP — AI & 3D BIM Architecture

> **Verified From**: `backend/src/modules/ai-tools/aiRoutes.ts`, `aiController.ts`, `backend/src/modules/office-management/bimRoutes.ts`, `bimController.ts`, `bimService.ts`, `drawingAnalyzerService.ts`, `frontend/src/utils/ifcParser.ts`, `frontend/src/components/ai/*`, and `frontend/src/components/bim3d/*`.

---

## 1. AI Services Architecture (`@google/genai`)

### 1.1 Configuration & Security Boundary
- **SDK**: `@google/genai` (`^3.6.0`), instantiated inside `aiController.ts` and `drawingAnalyzerService.ts` via `new GoogleGenAI({ apiKey: ENV.GEMINI_API_KEY })`.
- **Model Identifier**: `'gemini-4-hydrogen'` (consistent across all 7 `/api/ai/*` endpoints and Vision CAD extraction).
- **Strict Server-Side Execution**: The browser never receives `GEMINI_API_KEY` and never calls Gemini directly. All prompts and image/PDF base64 payloads traverse `/api/ai/*` or `/api/bim/drawings/analyze` protected by `requireAuth` + `requireModulePermission(...)` (`ai_tools` or `ai_reports` or `engineering`).

### 1.2 AI Pipeline Topology

```mermaid
flowchart LR
    subgraph ClientAI["Frontend AI & BIM Components"]
        AITools["AIToolsWorkspace<br/>(Chat & Executive Briefs)"]
        D2BOQ["DrawingToBOQTool<br/>(Sketch Gen + BOQ Extract)"]
        B2WBS["BOQToWBSTool<br/>(BOQ -> CPM WBS)"]
        OCR["ScannerTool<br/>(Document OCR)"]
        BimAI["SamsConstructionIntelligencePanel<br/>(3D Risk Copilot)"]
        D3D["DrawingTo3DModal<br/>(CAD / IFC / PDF -> 3D Twin)"]
    end

    subgraph BackendAI["Express AI & BIM Controllers"]
        AICtrl["aiController.ts<br/>(/api/ai/*)"]
        BIMCtrl["bimController.ts<br/>(/api/bim/drawings/analyze)"]
        Analyzer["drawingAnalyzerService.ts<br/>(DXF + IFC + DWG + Vision)"]
        SVG["SVG XSS Sanitizer<br/>(strips script/on*/js:)"]
    end

    Gemini["Google Gemini API<br/>(gemini-4-hydrogen)"]
    PG[("PostgreSQL<br/>(uploaded_drawings, bim_models,<br/>bim_buildings, bim_floors,<br/>bim_components, model_versions)")]

    AITools -->|"POST /api/ai/chat & /analyze"| AICtrl
    BimAI -->|"POST /api/ai/bim-intelligence"| AICtrl
    D2BOQ -->|"POST /api/ai/generate-drawing"| AICtrl --> SVG
    D2BOQ -->|"POST /api/ai/drawing-to-boq"| AICtrl
    B2WBS -->|"POST /api/ai/boq-to-wbs"| AICtrl
    OCR -->|"POST /api/ai/scan-document"| AICtrl
    D3D -->|"POST /api/bim/drawings/analyze"| BIMCtrl --> Analyzer
    AICtrl --> Gemini
    Analyzer -->|"PDF / PNG / JPG / Fallback"| Gemini
    Analyzer --> PG
```

### 1.3 Implemented `/api/ai/*` Capabilities

| Endpoint | Input Payload | Output Structure | Fallback / Guardrails |
| :--- | :--- | :--- | :--- |
| `POST /api/ai/chat` | `prompt`, `context` (active project, milestones, approvals, financial telemetry) | `{ text }` construction engineering guidance | Requires `ai_tools:view` |
| `POST /api/ai/analyze` | `mode` (`PMO`, `FINANCE`, `CRM`, `PANRCM`, `APPROVAL_DOC`), `context` | `{ text }` structured Indian construction brief (NBC, MahaRERA, IS codes, GST/TDS) | Requires `ai_reports:view` |
| `POST /api/ai/bim-intelligence` | Project 3D structure telemetry, floors, tasks, MRs, optional prompt | `{ text }` structural/schedule/procurement bottleneck assessment | Requires `ai_tools:view` |
| `POST /api/ai/generate-drawing` | `prompt` (architectural/structural brief), `drawingType` | `{ svg, summary }` | Server regex sanitizer strips `<script>`, `on*=`, `javascript:`, `<iframe>`; validates `<svg>` root |
| `POST /api/ai/drawing-to-boq` | `imageBase64` / `mimeType` / `projectType` / `notes` | `{ items[], summary }` (IS-1200 line items, unit, qty, INR rate) | Returns strict JSON schema from Gemini |
| `POST /api/ai/boq-to-wbs` | `boqItems[]`, `durationMonths`, `floors` | `{ wbsPackages[], tasks[] }` (dependencies, critical path flags, resource loading) | JSON parsing + normalization |
| `POST /api/ai/scan-document` | `imageBase64`, `mimeType`, `docType` | `{ vendorName, gstin, billNumber, subtotal, gstAmount, totalAmount, lineItems[] }` | Supports Tax Invoices, Challans, E-way bills, GRNs |

> **Important Note on CRM AI (`POST /api/crm/leads/:id/ai-qualify`)**: Implemented inside `crmController.ts` using deterministic rule-based propensity scoring (budget fit, NRI/Channel Partner source, stage) combined with a **TRAI NCPR DND compliance block** (`dnd === 'DND Active'`), rather than calling Gemini.

---

## 2. 3D BIM & Drawing-to-3D Architecture

### 2.1 Frontend 3D Stack (`frontend/src/components/bim3d/`)
- **Libraries**: `three@^0.187.0`, `@react-three/fiber@^9.8.2`, `@react-three/drei@^10.7.9`, `@types/three@^0.187.0`.
- **Resilience (`BuildingModel3D.tsx`)**:
  - React `CanvasErrorBoundary` wraps the `<Canvas>` so any WebGL crash degrades cleanly to an in-app fallback panel without crashing the ERP.
  - `Project3DIntelligenceWorkspace.tsx` listens for `webglcontextlost` / `webglcontextrestored` events on the WebGL canvas element and exposes an explicit WebGL fallback toggle.
- **Camera & Spatial Controls (`CameraRig3D.tsx`)**:
  - Supports perspective & top-down presets (`Hero`, `Overview`, `Top-Down`, `Elevation`, `Focus Selected Building`), smooth damped `OrbitControls`, and floor-elevation camera focus.
- **Section Clipping**: Supports real-time horizontal (floor cut) and vertical X/Z section planes synced to `gl.localClippingEnabled = true`.

### 2.2 Three 3D Scene Renderers

| Component | When Used | Geometry & Features |
| :--- | :--- | :--- |
| **`TownshipScene3D`** (`TownshipScene3D.tsx`) | Masterplan / township projects (`isTownship` or `SAMS Green Valley`) | 158m x 108m site, 6 residential towers, 12 pitched-roof villas, clubhouse & pool, internal roads, utility STP/substation, GPU-instanced trees and streetlights, floor-level color status overlay |
| **`BuildingModel3D`** (`BuildingModel3D.tsx`) | Standard single-tower / commercial / medical projects (`Worli Crest`, `Bandra`, `CyberHub`, etc.) | Parametric multi-storey RCC structure: excavation & basement levels, columns, beams, floor slabs, core shear wall, curtain glazing, MEP riser shafts, animated `TowerCrane3D`, interactive `BuildingElement` selection, custom `.glb`/`.gltf` model loader (`GLTFLoader` + `DRACOLoader`) |
| **`DrawingGeneratedScene3D`** (`TownshipScene3D.tsx`) | Projects with parsed DXF/IFC/DWG/PDF drawings or `3d` config | Reconstructs footprint walls, columns, slabs, roof decks, and floor levels directly from `drawingSummary` / `bim_components` JSON |

### 2.3 Server-Side & Client-Side Drawing Parsing Pipeline

```mermaid
flowchart TD
    Upload["User uploads CAD / BIM / Plan<br/>(.dxf, .ifc, .dwg, .pdf, .png, .jpg, .glb, .gltf)"] --> CheckExt{File Extension?}

    CheckExt -->|".glb / .gltf (Client)"| GLB["GLTFLoader + DRACOLoader<br/>in BuildingModel3D.tsx"]
    CheckExt -->|".ifc (Client preview)"| ClientIFC["utils/ifcParser.ts<br/>(Browser IFC STEP Parser)"]
    CheckExt -->|".dxf / .ifc / .dwg / .pdf / Image (Server)"| API["POST /api/bim/drawings/analyze<br/>(bimController.ts -> drawingAnalyzerService.ts)"]

    API --> Format{Format Router}
    Format -->|".dxf"| DXF["ASCII DXF Parser<br/>(LINE, LWPOLYLINE, POLYLINE, CIRCLE, INSERT -> walls/columns/bounds)"]
    Format -->|".ifc"| IFC["Server IFC STEP Parser<br/>(IFCBUILDINGSTOREY, IFCWALL, IFCCOLUMN, IFCSLAB, IFCBEAM)"]
    Format -->|".dwg"| DWG["DWG Header Check (AC10xx)<br/>-> Optional `dwg2dxf` CLI if installed<br/>-> Else parametric metadata fallback"]
    Format -->|".pdf / .png / .jpg"| Vision["Gemini Vision (gemini-4-hydrogen)<br/>-> Architectural floor & grid extraction<br/>-> Heuristic fallback if API unavailable"]

    DXF & IFC & DWG & Vision --> Normalize["Build normalized bimBuildings,<br/>bimFloors, bimComponents & model_versions"]
    Normalize --> DB[("PostgreSQL:<br/>uploaded_drawings, bim_models,<br/>bim_buildings, bim_floors,<br/>bim_components, model_versions")]
```

### 2.4 Live 3D <-> ERP Synchronization
- **Hydration**: `ERPContext.tsx` calls `GET /api/bim/store` on startup/login to load `projects`, `buildings`, `floors`, `components`, `phases`, `models`, and `snapshots`.
- **Two-Way Actions**:
  - **DPR -> 3D Sync**: Submitting a DPR for a building/floor (`POST /api/projects/:id/site-dpr` or `saveBimProgress`) updates `building_floors.progress_pct`, `project_buildings.progress_pct`, `bim_floors`, `projects.progress`, and appends a row in `bim_progress_snapshots`.
  - **3D Element -> Task / MR**: Selecting a slab, column, or MEP element in `BuildingModel3D` pre-populates building/floor/element IDs in `ProjectTasksScheduler` (`POST /api/projects/:id/tasks`) and Material Requisitions (`POST /api/projects/:id/material-request`).
  - **Time-Travel Snapshots**: `GET/POST /api/bim/snapshots/:projectId` persists and replays historical floor-by-floor completion states alongside S-curve planned-vs-actual percentages.
