export type MEPDiscipline = 'arch' | 'hvac' | 'plumbing' | 'fire' | 'electrical';

export type MEPServiceId =
  | 'supply_air'
  | 'return_air'
  | 'chw_flow'
  | 'chw_return'
  | 'drainage'
  | 'vent'
  | 'dcw'
  | 'dhw'
  | 'gas'
  | 'sprinkler'
  | 'cable_tray'
  | 'small_power'
  | 'luminaires'
  | 'sanitary_fixtures'
  | 'plant_equipment'
  | 'supports'
  | 'structure';

export type PriorityBandId = 'duct' | 'drainage' | 'pressurised' | 'containment';

export interface AABB {
  minX: number;
  minY: number;
  minZ: number;
  maxX: number;
  maxY: number;
  maxZ: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface BuildingConfig {
  schemaVersion: string;
  projectCode: string;
  units: {
    length: string;
    unitScale: number;
    angle: string;
    ifcUpAxis: string;
    gltfUpAxis: string;
    ifcToGltfRotationXRad: number;
  };
  building: {
    footprintWidthM: number;
    footprintDepthM: number;
    grossFloorAreaSqM: number;
    floors: number;
    floorToFloorM: number;
    slabThicknessM: number;
    ceilingHeightM: number;
    beamDepthM: number;
    beamSoffitZ: number;
    columnSizeM: number;
    columnGridX: number[];
    columnGridZ: number[];
    exteriorWallThicknessM: number;
    partitionHeightM: number;
    partitionThicknessM: number;
  };
  core: {
    widthM: number;
    depthM: number;
    originX: number;
    originZ: number;
    wallThicknessM: number;
    stairs: { x: number; z: number; widthM: number; depthM: number };
    lifts: { x: number; z: number; widthM: number; depthM: number };
    toilets: {
      x: number;
      z: number;
      widthM: number;
      depthM: number;
      wallTightOffsetM: number;
      basinStopValveHeightM: number;
      wcStopValveHeightM: number;
    };
    shafts: Record<'duct' | 'wet' | 'electrical', { x: number; z: number; widthM: number; depthM: number }>;
    plenumKnockouts: Array<{
      id: string;
      label: string;
      x: number;
      z: number;
      widthM: number;
      depthM: number;
      yMin: number;
      yMax: number;
    }>;
  };
  priorityBands: Record<PriorityBandId, { yMin: number; yMax: number; order: number; description: string }>;
  parallelRacks: Record<string, { leader: string; offsetM: number }>;
  voxel: {
    resolutionM: number;
    zMoveCost: number;
    turnPenalty: number;
    maxSearchIterations: number;
  };
  sizing: {
    maxDuctVelocityMps: number;
    maxDuctAspectRatio: number;
    ductIncrementMm: number;
    insulationThicknessM: number;
    maxChwVelocityMps: number;
    maxSprinklerVelocityMps: number;
    drainageSlope: number;
    drainageStackDnMm: number;
    maxDrainageStackFu: number;
    maxCableTrayFillPct: number;
    defaultTrayWidthM: number;
    defaultTrayHeightM: number;
    floorAirflowLpsPerSqM: number;
    floorCoolingKwPerSqM: number;
    chwDeltaTK: number;
  };
  clash: {
    hardToleranceM: number;
    clearanceM: number;
    clusterRadiusM: number;
  };
  colors: Record<MEPDiscipline | 'clash', string>;
  viewer: {
    minEdgeLengthM: number;
    backgroundColor: string;
    flatShading: boolean;
  };
  services: Array<{
    id: string;
    name: string;
    discipline: Exclude<MEPDiscipline, 'arch'>;
    band: PriorityBandId;
    routingOrder: number;
    shape: 'rect' | 'round' | 'tray';
  }>;
}

export interface MEPElementRecord {
  guid: string;
  semanticPath: string;
  name: string;
  type: 'duct' | 'pipe' | 'tray' | 'whip' | 'luminaire' | 'fixture' | 'equipment' | 'support' | 'slab' | 'column' | 'beam' | 'wall' | 'core';
  discipline: MEPDiscipline;
  system: MEPServiceId;
  floor: number; // 1..N
  box: AABB;
  shape: 'box' | 'cylinder' | 'line';
  center: Vec3;
  dims: Vec3; // width, height, depth (meters)
  lengthM: number;
  nominalSize?: string;
  velocityMps?: number;
  fillPct?: number;
  slope?: number;
  isVerticalRiser?: boolean;
  shaftId?: 'duct' | 'wet' | 'electrical';
  band?: PriorityBandId;
  colorOverride?: string;
  meta?: Record<string, string | number | boolean>;
}

export interface ServiceSizingResult {
  service: string;
  discipline: Exclude<MEPDiscipline, 'arch'>;
  designLoad: string;
  nominalSize: string;
  widthM: number;
  heightM: number;
  velocityMps: number;
  aspectRatio?: number;
  fillPct?: number;
  slopeFallM?: number;
  withinLimit: boolean;
  limitSummary: string;
}

export interface MEPClashRecord {
  id: string;
  classification: 'clash' | 'clearance' | 'penetration';
  severity: 'HARD' | 'CLEARANCE' | 'INFO';
  floor: number;
  elementAGuid: string;
  elementAName: string;
  elementADiscipline: MEPDiscipline;
  elementASystem: string;
  elementBGuid: string;
  elementBName: string;
  elementBDiscipline: MEPDiscipline;
  elementBSystem: string;
  penetrationDepthM: number;
  location: Vec3;
  box: AABB;
  reason: string;
}

export interface BCFTopic {
  guid: string;
  title: string;
  topicType: 'Clash' | 'Clearance' | 'Penetration';
  topicStatus: 'Open' | 'Resolved';
  priority: 'Critical' | 'High' | 'Info';
  floor: number;
  clashCount: number;
  clashIds: string[];
  description: string;
  viewpoint: {
    cameraPosition: Vec3;
    cameraTarget: Vec3;
    cameraUp: Vec3;
    fieldOfView: number;
  };
}

export interface ClashReport {
  generatedAt: string;
  mode: 'priority' | 'uncoordinated';
  toleranceM: number;
  clearanceM: number;
  clusterRadiusM: number;
  hardClashCount: number;
  clearanceViolationCount: number;
  penetrationCount: number;
  clashes: MEPClashRecord[];
  penetrations: MEPClashRecord[];
  bcfTopics: BCFTopic[];
}

export interface VerificationGateResult {
  id: string;
  name: string;
  passed: boolean;
  value: string;
  requirement: string;
  details?: string;
}

export interface MEPBuildingModel {
  config: BuildingConfig;
  mode: 'priority' | 'uncoordinated';
  floorCount: number;
  elements: MEPElementRecord[];
  sizingResults: ServiceSizingResult[];
  clashReport: ClashReport;
  gates: VerificationGateResult[];
  stats: {
    totalElements: number;
    routedServices: number;
    occupiedVoxels: number;
    uniqueGuidsVerified: boolean;
    generationMs: number;
  };
}

export interface TriangleRangeEntry {
  startTri: number;
  endTri: number; // inclusive
  element: MEPElementRecord;
}

export interface MergedMEPBatch {
  key: string; // `${discipline}|${system}|${floor}`
  discipline: MEPDiscipline;
  system: MEPServiceId;
  floor: number;
  color: string;
  elementCount: number;
  ranges: TriangleRangeEntry[];
}
