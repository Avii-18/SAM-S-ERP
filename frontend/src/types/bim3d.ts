export type BuildingType =
  | 'Residential'
  | 'Commercial'
  | 'Office'
  | 'Villa'
  | 'Industrial'
  | 'Township'
  | 'Infrastructure'
  | 'Institutional'
  | 'Mixed-Use'
  | 'Custom';

export type BIMVisualState =
  | 'Completed' // Green
  | 'In Progress' // Blue
  | 'Not Started' // Grey
  | 'Delayed' // Orange
  | 'Critical'; // Red

export type CameraPreset =
  | 'isometric'
  | 'top'
  | 'front'
  | 'rear'
  | 'left'
  | 'right'
  | 'ground'
  | 'orbit'
  | 'section'
  | 'floor'
  | 'exterior'
  | 'interior'
  | 'walkthrough';

export type ElementCategory =
  | 'Foundation'
  | 'Slab'
  | 'Columns'
  | 'Beams'
  | 'Walls'
  | 'Facade'
  | 'Electrical'
  | 'Plumbing'
  | 'HVAC'
  | 'Finishing';

export interface BuildingElement {
  id: string;
  projectId: string;
  floorId: string;
  bimGuid: string; // Stable element identifier (links GLB/IFC mesh name or parametric mesh)
  name: string;
  category: ElementCategory;
  progressPct: number; // 0 - 100
  weightQty: number; // Measured work weight (e.g., BOQ weighted units)
  plannedQty: number;
  completedQty: number;
  unit: string;
  status: BIMVisualState;
  delayDays: number;
  criticalIssueNote?: string;
  assignedContractor: string;
  lastUpdated: string;
}

export interface BuildingFloor {
  id: string;
  projectId: string;
  floorNumber: number; // -3..-1 Basements, 0 Ground, 1..N Upper Floors, 999 Roof
  name: string;
  elevationMeters: number;
  heightMeters: number;
  completionPct: number; // Weighted from floor elements
  slabProgress: number;
  columnProgress: number;
  beamProgress: number;
  wallProgress: number;
  electricalProgress: number;
  plumbingProgress: number;
  flooringProgress: number;
  finishingProgress: number;
  assignedContractor: string;
  workforceCount: number;
  plannedCompletionDate: string;
  actualCompletionDate?: string;
  pendingActivitiesCount: number;
  status: BIMVisualState;
  hasCriticalIssue: boolean;
}

export interface ConstructionPhase15 {
  id: string;
  projectId: string;
  phaseNumber: number; // 1..15
  name: string;
  isApplicable: boolean;
  status: BIMVisualState;
  completionPct: number;
  weightPct: number;
  plannedStartDate: string;
  actualStartDate?: string;
  plannedEndDate: string;
  actualEndDate?: string;
  assignedTeam: string;
  dependencies: number[]; // phaseNumber dependencies
  pendingActivitiesCount: number;
  delayDays: number;
  qualityInspectionStatus: 'Passed' | 'Pending Inspection' | 'Hold / Re-Inspect' | 'Not Scheduled';
}

export interface ConstructionActivity {
  id: string;
  projectId: string;
  phaseNumber: number;
  floorId: string;
  elementId?: string;
  code: string;
  title: string;
  startDate: string;
  endDate: string;
  progressPct: number;
  weightQty: number;
  status: BIMVisualState;
  delayDays: number;
  assignedContractor: string;
  dependencies: string[];
  criticalNote?: string;
}

export interface ProgressAuditRecord {
  id: string;
  projectId: string;
  activityId?: string;
  floorId?: string;
  elementId?: string;
  targetLabel: string;
  previousProgress: number;
  updatedProgress: number;
  previousStatus: BIMVisualState;
  updatedStatus: BIMVisualState;
  updatedBy: string;
  timestamp: string;
  supportingEvidence: string;
  approvalStatus: 'Pending Review' | 'Approved by PM' | 'Rejected';
}

export interface GeneratedWallSegment {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  heightM: number;
  thicknessM: number;
  layer?: string;
}

export interface GeneratedColumnPoint {
  x: number;
  z: number;
  sizeM: number;
}

export interface GeneratedZoneRect {
  label: string;
  kind: 'building' | 'garden' | 'parking' | 'road' | 'pool' | 'villa' | 'clubhouse' | 'utility';
  x: number;
  z: number;
  widthM: number;
  depthM: number;
  floors?: number;
}

export interface Generated3DSceneSpec {
  sourceFormat: 'DXF' | 'IFC' | 'DWG' | 'PDF' | 'IMAGE';
  buildingType: string;
  totalWidthM: number;
  totalDepthM: number;
  floors: number;
  floorHeightM: number;
  wallHeightM: number;
  walls: GeneratedWallSegment[];
  columns: GeneratedColumnPoint[];
  zones: GeneratedZoneRect[];
  detectedLabels: string[];
  hasRoads: boolean;
  hasGarden: boolean;
  hasParking: boolean;
}

export interface DrawingAnalysisResult {
  ok: boolean;
  fileName: string;
  detectedFormat: 'DXF' | 'IFC' | 'DWG' | 'PDF' | 'IMAGE';
  confidencePct: number;
  requiresConversion?: boolean;
  geminiMissing?: boolean;
  detectedVersion?: string;
  message: string;
  disclaimer: string;
  entitySummary: {
    lines: number;
    polylines: number;
    circles: number;
    blocks: number;
    texts: number;
    ifcWalls: number;
    ifcSlabs: number;
    ifcColumns: number;
    ifcStoreys: number;
  };
  assumptions: string[];
  warnings: string[];
  clarificationQuestions: Array<{
    id: string;
    question: string;
    defaultAnswer: string;
    fieldKey: 'floors' | 'floorHeightM' | 'totalWidthM' | 'totalDepthM' | 'buildingType';
  }>;
  generatedSceneSpec: Generated3DSceneSpec;
}

export interface BIMModelVersion {
  id: string;
  projectId: string;
  version: string;
  fileName: string;
  format: 'Parametric' | 'GLB' | 'GLTF' | 'IFC' | 'DXF' | 'Drawing3D';
  isConceptual: boolean;
  uploadedBy: string;
  uploadedAt: string;
  fileSizeKB: number;
  notes: string;
  modelUrl?: string; // Data URL or server URL for GLB/GLTF
  generatedScene?: Generated3DSceneSpec;
  ifcSummary?: {
    schema: string;
    storeys: Array<{ name: string; elevation: number }>;
    elementCounts: {
      walls: number;
      slabs: number;
      columns: number;
      beams: number;
      openings: number;
    };
    totalEntities: number;
    meshElements: Array<{
      guid: string;
      ifcType: string;
      name: string;
      storeyIndex: number;
    }>;
  };
  elementMapping: Record<string, string>; // meshName/guid -> floorId or elementId
}

export interface Project3DConfig {
  projectId: string;
  buildingType: BuildingType;
  totalFloors: number; // Above ground + ground
  basements: number;
  footprintWidthM: number;
  footprintDepthM: number;
  floorHeightM: number;
  structuralSystem: 'RCC Moment Frame + Shear Core' | 'Mivan Aluminium Monolithic' | 'Composite Steel Frame' | 'Precast Industrial Portal';
  activeModelId: string;
  isTownship?: boolean;
  numBuildings?: number;
  numVillas?: number;
}

export interface IntelligenceRecommendationItem {
  category:
    | 'Next Construction Phase'
    | 'Upcoming Activities'
    | 'Pre-Phase Prerequisites'
    | 'Potential Delays'
    | 'Resource Requirements'
    | 'Workforce Allocation'
    | 'Material Procurement'
    | 'Milestone Predictions'
    | 'Cost Overrun Risk'
    | 'Completion Forecast';
  title: string;
  summary: string;
  priority: 'Critical' | 'High' | 'Advisory' | 'Optimal';
  supportingRecords: string[];
  missingData?: string;
  requiresApproval: boolean;
  approvalState: 'Awaiting Personnel Review' | 'Acknowledged' | 'Deferred';
}

export interface ProjectBIMBundle {
  config: Project3DConfig;
  floors: BuildingFloor[];
  elements: BuildingElement[];
  phases: ConstructionPhase15[];
  activities: ConstructionActivity[];
  progressHistory: ProgressAuditRecord[];
  modelVersions: BIMModelVersion[];
  recommendationApprovals: Record<string, 'Awaiting Personnel Review' | 'Acknowledged' | 'Deferred'>;
}

// ---------- Floor-Wise & Flat-Wise Interior BIM + MEPEA Types ----------

export type BIMViewScope = 'building' | 'floor' | 'flat';

export type MEPEALayerKey = 'A' | 'M' | 'E' | 'P' | 'E2';

export type MEPEADiscipline =
  | 'Architectural'
  | 'Electrical'
  | 'Plumbing'
  | 'Mechanical / HVAC'
  | 'Electronics and Fire Safety';

export type MEPEAComponentStatus = 'Pending' | 'In Progress' | 'Installed';

export interface FlatRoomDef {
  id: string;
  name: string;
  kind: 'living' | 'dining' | 'master_bedroom' | 'bedroom' | 'kitchen' | 'bathroom' | 'balcony' | 'foyer';
  x: number; // local X relative to flat center (meters)
  z: number; // local Z relative to flat center (meters)
  widthM: number;
  depthM: number;
  floorColor: string;
  accentColor: string;
}

export interface FlatWallSegment {
  id: string;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  thicknessM: number;
  heightM: number;
  isExterior: boolean;
  label?: string;
}

export interface FlatOpeningDef {
  id: string;
  kind: 'door' | 'window' | 'sliding_door';
  x: number;
  z: number;
  widthM: number;
  heightM: number;
  rotationY: number; // radians
  sillY: number;
  label: string;
}

export interface FlatMEPEAComponent {
  id: string;
  projectId: string;
  floorId: string;
  floorNumber: number;
  flatId: string;
  flatNumber: string;
  layer: MEPEALayerKey;
  kind: string;
  subtype?: string;
  name: string;
  room: string;
  x: number; // local X relative to flat center (meters)
  y: number; // elevation inside flat (meters)
  z: number; // local Z relative to flat center (meters)
  widthM: number;
  depthM: number;
  heightM: number;
  rotationY?: number;
  material: string;
  spec: string;
  boqCode: string;
  qty: number;
  unit: string;
  unitRateInr: number;
  pathPoints?: Array<{ x: number; y: number; z: number }>;
  source: 'Baseline-BIM' | 'AI-Drawing';
  drawingId?: string;
}

export interface FlatDrawingGeneratedComponent {
  id: string;
  layer: MEPEALayerKey;
  kind: string;
  name: string;
  room: string;
  xPct: number;
  zPct: number;
  yMeters: number;
  widthM: number;
  depthM: number;
  heightM: number;
  material: string;
  spec: string;
  boqCode: string;
  qty: number;
  unit: string;
  unitRateInr: number;
  subtype?: string;
  pathPoints?: Array<{ xPct: number; zPct: number; yMeters: number }>;
  source: 'AI-Drawing';
  drawingId: string;
}

export interface FlatDrawingRecord {
  id: string;
  projectId: string;
  floorId: string;
  floorNumber: number;
  flatId: string;
  flatNumber: string;
  discipline: MEPEADiscipline;
  layerKey: MEPEALayerKey;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  revision: string;
  analysisStatus: string;
  summary: string;
  assumptions: string[];
  warnings: string[];
  components: FlatDrawingGeneratedComponent[];
  uploadedBy: string;
  createdAt: string;
  updatedAt: string;
  hasFile: boolean;
}

export interface FlatComponentStatusEntry {
  status: MEPEAComponentStatus;
  note: string;
  updatedAt: string;
  updatedBy: string;
}

export interface FlatInteriorSpec {
  id: string;
  flatNumber: string;
  unitType: '2 BHK' | '3 BHK';
  facing: string;
  carpetAreaSqM: number;
  builtUpAreaSqM: number;
  offsetX: number; // world X relative to building center (meters)
  offsetZ: number; // world Z relative to building center (meters)
  widthM: number;
  depthM: number;
  heightM: number;
  orientationZ: 1 | -1; // 1 = faces +Z corridor, -1 = faces -Z corridor
  rooms: FlatRoomDef[];
  walls: FlatWallSegment[];
  openings: FlatOpeningDef[];
  components: FlatMEPEAComponent[];
}

export interface FloorLayoutSpec {
  floorId: string;
  floorNumber: number;
  floorName: string;
  elevationMeters: number;
  heightMeters: number;
  footprintWidthM: number;
  footprintDepthM: number;
  corridor: { x: number; z: number; widthM: number; depthM: number };
  liftCore: { x: number; z: number; widthM: number; depthM: number; cars: number };
  staircase: { x: number; z: number; widthM: number; depthM: number; steps: number };
  commonLobby: { x: number; z: number; widthM: number; depthM: number };
  flats: FlatInteriorSpec[];
}

export interface FlatBOQLineItem {
  key: string;
  boqCode: string;
  layer: MEPEALayerKey;
  name: string;
  unit: string;
  qty: number;
  unitRateInr: number;
  totalInr: number;
  installedQty: number;
  source: 'Baseline-BIM' | 'AI-Drawing' | 'Mixed';
}

