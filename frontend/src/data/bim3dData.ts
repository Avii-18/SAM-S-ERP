import { Project } from '../types/erp';
import {
  BIMModelVersion,
  BIMVisualState,
  BuildingElement,
  BuildingFloor,
  BuildingType,
  ConstructionActivity,
  ConstructionPhase15,
  ElementCategory,
  Project3DConfig,
  ProjectBIMBundle,
  ProgressAuditRecord,
} from '../types/bim3d';
import {
  deriveVisualState,
  recomputeFloorsFromElements,
} from '../utils/bimAnalytics';

export const STANDARD_15_PHASES: Array<{
  phaseNumber: number;
  name: string;
  weightPct: number;
  dependencies: number[];
  defaultTeam: string;
}> = [
  { phaseNumber: 1, name: 'Project Planning and Site Preparation', weightPct: 4, dependencies: [], defaultTeam: 'PMO & Survey Cell' },
  { phaseNumber: 2, name: 'Excavation and Earthwork', weightPct: 6, dependencies: [1], defaultTeam: 'Geotech & Earthworks Crew' },
  { phaseNumber: 3, name: 'Foundation and Substructure', weightPct: 10, dependencies: [2], defaultTeam: 'Piling & Raft Civil Team' },
  { phaseNumber: 4, name: 'Basement Construction', weightPct: 8, dependencies: [3], defaultTeam: 'Substructure RCC Team' },
  { phaseNumber: 5, name: 'Structural Framework', weightPct: 12, dependencies: [3, 4], defaultTeam: 'Superstructure Core Crew' },
  { phaseNumber: 6, name: 'Columns, Beams and Slabs', weightPct: 14, dependencies: [5], defaultTeam: 'Mivan / Formwork & Rebar Gang' },
  { phaseNumber: 7, name: 'Masonry and Wall Construction', weightPct: 8, dependencies: [6], defaultTeam: 'AAC Block & Masonry Contractors' },
  { phaseNumber: 8, name: 'Electrical and Plumbing', weightPct: 9, dependencies: [6, 7], defaultTeam: 'MEP First-Fix & Riser Team' },
  { phaseNumber: 9, name: 'HVAC and Fire Safety Systems', weightPct: 7, dependencies: [7, 8], defaultTeam: 'HVAC & Fire Fighting Engineers' },
  { phaseNumber: 10, name: 'Waterproofing', weightPct: 5, dependencies: [7], defaultTeam: 'Specialist Waterproofing Agency' },
  { phaseNumber: 11, name: 'Internal and External Finishing', weightPct: 7, dependencies: [8, 10], defaultTeam: 'Facade, Marble & Painting Team' },
  { phaseNumber: 12, name: 'Doors, Windows and Fixtures', weightPct: 4, dependencies: [11], defaultTeam: 'Glazing & Joinery Installers' },
  { phaseNumber: 13, name: 'External Development and Landscaping', weightPct: 2, dependencies: [10], defaultTeam: 'Hardscape & Utilities Crew' },
  { phaseNumber: 14, name: 'Inspection and Quality Control', weightPct: 2, dependencies: [9, 11, 12], defaultTeam: 'QA/QC & Statutory Inspectors' },
  { phaseNumber: 15, name: 'Final Handover', weightPct: 2, dependencies: [13, 14], defaultTeam: 'Commissioning & Handover Cell' },
];

export function inferBuildingType(project: Project): BuildingType {
  if (project.isTownship) return 'Township';
  const combined = `${project.type} ${project.name} ${project.configuration}`.toLowerCase();
  if (combined.includes('township') || combined.includes('colony') || (project.numBuildings && project.numBuildings >= 3))
    return 'Township';
  if (combined.includes('mixed-use') || combined.includes('mixed use')) return 'Mixed-Use';
  if (combined.includes('road') || combined.includes('bridge') || combined.includes('infrastructure'))
    return 'Infrastructure';
  if (combined.includes('institutional') || combined.includes('hospital') || combined.includes('school'))
    return 'Institutional';
  if (combined.includes('villa') || combined.includes('bungalow')) return 'Villa';
  if (combined.includes('industrial') || combined.includes('yard') || combined.includes('warehouse') || combined.includes('factory'))
    return 'Industrial';
  if (combined.includes('office') || combined.includes('it ') || combined.includes('infotech'))
    return 'Office';
  if (combined.includes('commercial') || combined.includes('medical') || combined.includes('retail'))
    return 'Commercial';
  if (combined.includes('residential') || combined.includes('residence') || combined.includes('tower') || combined.includes('apartment'))
    return 'Residential';
  return 'Custom';
}

export function parseFloorSpecsFromConfig(project: Project, buildingType: BuildingType): {
  basements: number;
  aboveGroundFloors: number;
  widthM: number;
  depthM: number;
  floorHeightM: number;
  structuralSystem: Project3DConfig['structuralSystem'];
} {
  const cfg = project.configuration || '';
  const basementMatch = cfg.match(/(\d+)\s*B/i);
  const basements = project.basements ?? (basementMatch ? Math.min(4, Number(basementMatch[1])) : /\bB\+/i.test(cfg) ? 1 : buildingType === 'Villa' || buildingType === 'Industrial' ? 0 : 1);

  const floorsMatch = cfg.match(/G\+(\d+)/i) || cfg.match(/(\d+)\s*Floors/i);
  let aboveGroundFloors = project.floors ?? (floorsMatch ? Number(floorsMatch[1]) + 1 : 12);
  if (buildingType === 'Villa') aboveGroundFloors = Math.min(aboveGroundFloors, 3);
  if (buildingType === 'Industrial') aboveGroundFloors = Math.min(aboveGroundFloors, 2);
  aboveGroundFloors = Math.max(1, Math.min(60, aboveGroundFloors));

  const areaPerFloorSqM = Math.max(180, project.buaSqM / Math.max(1, aboveGroundFloors + basements));
  const aspect = buildingType === 'Industrial' ? 1.85 : buildingType === 'Commercial' || buildingType === 'Office' ? 1.35 : 1.15;
  const widthM = Math.round(Math.max(14, Math.min(54, Math.sqrt(areaPerFloorSqM * aspect))));
  const depthM = Math.round(Math.max(12, Math.min(42, areaPerFloorSqM / widthM)));

  const floorHeightM =
    buildingType === 'Industrial' ? 6.5 : buildingType === 'Commercial' || buildingType === 'Office' ? 4.0 : 3.3;

  const structuralSystem: Project3DConfig['structuralSystem'] =
    buildingType === 'Industrial'
      ? 'Precast Industrial Portal'
      : buildingType === 'Office' || buildingType === 'Commercial'
      ? 'Composite Steel Frame'
      : aboveGroundFloors >= 16
      ? 'Mivan Aluminium Monolithic'
      : 'RCC Moment Frame + Shear Core';

  return { basements, aboveGroundFloors, widthM, depthM, floorHeightM, structuralSystem };
}

function addMonthsToDate(isoDate: string, months: number): string {
  const d = new Date(isoDate || '2026-01-01');
  if (Number.isNaN(d.getTime())) return '2026-12-31';
  d.setMonth(d.getMonth() + Math.round(months));
  return d.toISOString().slice(0, 10);
}

/**
 * Generates a full parametric BIM bundle for ANY project dynamically (supports 6, 20, 50+ projects).
 */
export function createProjectBIMBundle(
  project: Project,
  overrides?: Partial<Project3DConfig>
): ProjectBIMBundle {
  const buildingType = overrides?.buildingType || inferBuildingType(project);
  const parsed = parseFloorSpecsFromConfig(project, buildingType);

  const basements = overrides?.basements ?? parsed.basements;
  const totalFloors = overrides?.totalFloors ?? parsed.aboveGroundFloors;
  const footprintWidthM = overrides?.footprintWidthM ?? parsed.widthM;
  const footprintDepthM = overrides?.footprintDepthM ?? parsed.depthM;
  const floorHeightM = overrides?.floorHeightM ?? parsed.floorHeightM;
  const structuralSystem = overrides?.structuralSystem ?? parsed.structuralSystem;

  const modelId = `MOD-${project.code}-V1`;

  const config: Project3DConfig = {
    projectId: project.id,
    buildingType,
    totalFloors,
    basements,
    footprintWidthM,
    footprintDepthM,
    floorHeightM,
    structuralSystem,
    activeModelId: modelId,
    isTownship: buildingType === 'Township' || Boolean(project.isTownship),
    numBuildings: project.numBuildings ?? (buildingType === 'Township' ? 6 : 1),
    numVillas: project.numVillas ?? (buildingType === 'Township' ? 12 : 0),
  };

  // Build Floor List: Foundation (-99), Basements (-B..-1), Ground (0), Upper Floors (1..N-1), Roof (999)
  interface FloorSeed {
    floorNumber: number;
    name: string;
    elevationMeters: number;
    heightMeters: number;
    isFoundation?: boolean;
    isRoof?: boolean;
  }

  const floorSeeds: FloorSeed[] = [];
  floorSeeds.push({
    floorNumber: -99,
    name: 'Foundation & Raft',
    elevationMeters: -(basements * floorHeightM + 2.2),
    heightMeters: 2.2,
    isFoundation: true,
  });

  for (let b = basements; b >= 1; b--) {
    floorSeeds.push({
      floorNumber: -b,
      name: basements === 1 ? 'Basement' : `Basement B${b}`,
      elevationMeters: -b * floorHeightM,
      heightMeters: floorHeightM,
    });
  }

  for (let f = 0; f < totalFloors; f++) {
    floorSeeds.push({
      floorNumber: f,
      name: f === 0 ? 'Ground Floor / Podium' : `Level ${f} (${f === 1 ? '1st' : f === 2 ? '2nd' : f === 3 ? '3rd' : `${f}th`} Floor)`,
      elevationMeters: f * floorHeightM,
      heightMeters: floorHeightM,
    });
  }

  floorSeeds.push({
    floorNumber: 999,
    name: 'Roof, Terrace & Crown MEP',
    elevationMeters: totalFloors * floorHeightM,
    heightMeters: buildingType === 'Villa' ? 2.6 : 3.2,
    isRoof: true,
  });

  // Compute realistic bottom-up progress curve calibrated to project.progress
  const targetPct = Math.max(0, Math.min(100, project.progress));
  const totalFloorSlots = floorSeeds.length;
  // How far up the tower active work sits:
  const activeFrontIdx = Math.max(1, (targetPct / 100) * (totalFloorSlots - 0.3));

  const elements: BuildingElement[] = [];
  const rawFloors: BuildingFloor[] = [];
  const activities: ConstructionActivity[] = [];

  const contractors = {
    civil: project.consultant.includes('L&T') ? 'L&T Heavy Civil JV' : 'Shapoorji & Sam Civil Guild',
    mep: 'Voltas & Sterling MEP Solutions',
    facade: 'Schüco India Facade Partners',
    finishing: 'Asian Interior & Marble Craft',
  };

  floorSeeds.forEach((seed, idx) => {
    const floorId = `${project.id}-FL-${seed.floorNumber}`;
    const relPos = activeFrontIdx - idx;

    // Determine realistic structural vs MEP/finishing completion for this floor
    const structBase =
      relPos >= 1.8
        ? 100
        : relPos >= 0.4
        ? Math.min(95, Math.max(25, Math.round(((relPos - 0.2) / 1.6) * 100)))
        : relPos > -0.35
        ? Math.max(10, Math.round((relPos + 0.35) * 45))
        : 0;

    const mepBase =
      relPos >= 2.8
        ? 100
        : relPos >= 1.0
        ? Math.min(90, Math.max(10, Math.round(((relPos - 0.9) / 1.9) * 100)))
        : 0;

    const finishBase =
      relPos >= 3.6
        ? 100
        : relPos >= 1.8
        ? Math.min(85, Math.max(0, Math.round(((relPos - 1.7) / 1.9) * 100)))
        : 0;

    // Inject realistic delay / critical flags for At Risk / Delayed projects or active front floors
    const isAtRiskProject = project.status === 'At Risk' || project.status === 'Delayed';
    const isActiveFrontier = structBase > 0 && structBase < 100;
    const isCriticalFloor = isAtRiskProject && isActiveFrontier && idx === Math.floor(activeFrontIdx);
    const isDelayedFloor =
      (isAtRiskProject && mepBase > 0 && mepBase < 65) ||
      (project.id === 'PRJ-MUM-WORLI-200' && seed.floorNumber === 11);

    const floorCategories: Array<{
      cat: ElementCategory;
      label: string;
      pct: number;
      weight: number;
      unit: string;
      qty: number;
      contractor: string;
      phaseNo: number;
      delayed?: boolean;
      critical?: boolean;
      criticalNote?: string;
    }> = seed.isFoundation
      ? [
          {
            cat: 'Foundation',
            label: 'Piling, Shoring & M60 Raft Slab',
            pct: Math.max(structBase, targetPct > 5 ? 100 : structBase),
            weight: 16,
            unit: 'm³',
            qty: Math.round(footprintWidthM * footprintDepthM * 1.4),
            contractor: contractors.civil,
            phaseNo: 3,
          },
        ]
      : seed.isRoof
      ? [
          {
            cat: 'Slab',
            label: 'Terrace Parapet & Roof Slab',
            pct: structBase,
            weight: 5,
            unit: 'm³',
            qty: Math.round(footprintWidthM * footprintDepthM * 0.25),
            contractor: contractors.civil,
            phaseNo: 10,
          },
          {
            cat: 'HVAC',
            label: 'Rooftop Chiller, Solar & Fire Tanks',
            pct: mepBase,
            weight: 4,
            unit: 'Sets',
            qty: 4,
            contractor: contractors.mep,
            phaseNo: 9,
          },
        ]
      : [
          {
            cat: 'Columns',
            label: `${seed.name} RCC Columns & Core`,
            pct: Math.min(100, Math.round(structBase * 1.05)),
            weight: 3.5,
            unit: 'm³',
            qty: Math.round(footprintWidthM * footprintDepthM * 0.08),
            contractor: contractors.civil,
            phaseNo: 6,
            critical: isCriticalFloor,
            criticalNote: isCriticalFloor ? '28-day IS 516 cube strength verification hold' : undefined,
          },
          {
            cat: 'Beams',
            label: `${seed.name} Beams & Spandrels`,
            pct: structBase,
            weight: 3.0,
            unit: 'm³',
            qty: Math.round(footprintWidthM * footprintDepthM * 0.09),
            contractor: contractors.civil,
            phaseNo: 6,
          },
          {
            cat: 'Slab',
            label: `${seed.name} Structural Deck Slab`,
            pct: structBase,
            weight: 4.5,
            unit: 'sq.m',
            qty: Math.round(footprintWidthM * footprintDepthM),
            contractor: contractors.civil,
            phaseNo: 6,
          },
          {
            cat: 'Walls',
            label: `${seed.name} AAC Masonry & Partitions`,
            pct: Math.min(100, Math.round((structBase * 0.4 + mepBase * 0.6))),
            weight: 2.2,
            unit: 'sq.m',
            qty: Math.round((footprintWidthM + footprintDepthM) * 2.4),
            contractor: contractors.civil,
            phaseNo: 7,
          },
          {
            cat: 'Facade',
            label: `${seed.name} Glazing & Cladding Envelope`,
            pct: finishBase,
            weight: 2.4,
            unit: 'sq.m',
            qty: Math.round((footprintWidthM + footprintDepthM) * 2 * floorHeightM),
            contractor: contractors.facade,
            phaseNo: 11,
          },
          {
            cat: 'Electrical',
            label: `${seed.name} Conduiting & DB Risers`,
            pct: mepBase,
            weight: 2.0,
            unit: 'Pts',
            qty: 140,
            contractor: contractors.mep,
            phaseNo: 8,
            delayed: isDelayedFloor,
          },
          {
            cat: 'Plumbing',
            label: `${seed.name} PHE Shaft & Hydrotest`,
            pct: Math.max(0, mepBase - 5),
            weight: 1.8,
            unit: 'm',
            qty: 95,
            contractor: contractors.mep,
            phaseNo: 8,
          },
          {
            cat: 'Finishing',
            label: `${seed.name} Flooring, Doors & Paint`,
            pct: finishBase,
            weight: 2.6,
            unit: 'sq.m',
            qty: Math.round(footprintWidthM * footprintDepthM * 0.85),
            contractor: contractors.finishing,
            phaseNo: 11,
          },
        ];

    const plannedDate = addMonthsToDate(
      project.startDate,
      Math.max(2, ((idx + 1) / totalFloorSlots) * project.durationMonths)
    );

    floorCategories.forEach((item, cIdx) => {
      const elementId = `${floorId}-EL-${item.cat.toUpperCase()}`;
      const delayDays = item.delayed ? 9 : item.critical ? 5 : 0;
      const status: BIMVisualState = deriveVisualState(item.pct, delayDays, Boolean(item.critical));

      elements.push({
        id: elementId,
        projectId: project.id,
        floorId,
        bimGuid: `BIM-${project.code}-F${seed.floorNumber}-${item.cat.toUpperCase()}`,
        name: item.label,
        category: item.cat,
        progressPct: item.pct,
        weightQty: item.weight,
        plannedQty: item.qty,
        completedQty: Math.round((item.pct / 100) * item.qty),
        unit: item.unit,
        status,
        delayDays,
        criticalIssueNote: item.criticalNote,
        assignedContractor: item.contractor,
        lastUpdated: '2026-11-18',
      });

      if (cIdx < 3) {
        const actStart = addMonthsToDate(project.startDate, (idx / totalFloorSlots) * (project.durationMonths * 0.85));
        const actEnd = plannedDate;
        activities.push({
          id: `${project.id}-ACT-${seed.floorNumber}-${item.cat}`,
          projectId: project.id,
          phaseNumber: item.phaseNo,
          floorId,
          elementId,
          code: `ACT-${seed.floorNumber < 0 ? `B${Math.abs(seed.floorNumber)}` : `L${seed.floorNumber}`}-${item.cat.slice(0, 3).toUpperCase()}`,
          title: item.label,
          startDate: actStart,
          endDate: actEnd,
          progressPct: item.pct,
          weightQty: item.weight,
          status,
          delayDays,
          assignedContractor: item.contractor,
          dependencies: idx > 0 ? [`${project.id}-ACT-${floorSeeds[idx - 1].floorNumber}-Slab`] : [],
          criticalNote: item.criticalNote,
        });
      }
    });

    rawFloors.push({
      id: floorId,
      projectId: project.id,
      floorNumber: seed.floorNumber,
      name: seed.name,
      elevationMeters: Number(seed.elevationMeters.toFixed(2)),
      heightMeters: seed.heightMeters,
      completionPct: structBase,
      slabProgress: structBase,
      columnProgress: structBase,
      beamProgress: structBase,
      wallProgress: Math.round((structBase + mepBase) / 2),
      electricalProgress: mepBase,
      plumbingProgress: mepBase,
      flooringProgress: finishBase,
      finishingProgress: finishBase,
      assignedContractor: contractors.civil,
      workforceCount: Math.max(8, Math.round(project.workforceCount / Math.max(4, totalFloors * 0.45))),
      plannedCompletionDate: plannedDate,
      pendingActivitiesCount: 0,
      status: deriveVisualState(structBase, isDelayedFloor ? 6 : 0, isCriticalFloor),
      hasCriticalIssue: isCriticalFloor,
    });
  });

  const floors = recomputeFloorsFromElements(rawFloors, elements, activities);

  // Build 15 Configurable Construction Phases tailored to Building Type
  const phases: ConstructionPhase15[] = STANDARD_15_PHASES.map((template) => {
    const isApplicable =
      template.phaseNumber === 4 && basements === 0
        ? false
        : template.phaseNumber === 9 && buildingType === 'Villa'
        ? false
        : true;

    // Derive phase completion from matching activities/floors
    const phaseActs = activities.filter((a) => a.phaseNumber === template.phaseNumber);
    let completionPct = 0;

    if (!isApplicable) {
      completionPct = 100;
    } else if (phaseActs.length > 0) {
      const totalW = phaseActs.reduce((s, a) => s + a.weightQty, 0);
      completionPct =
        totalW > 0
          ? Math.round(phaseActs.reduce((s, a) => s + a.progressPct * a.weightQty, 0) / totalW)
          : 0;
    } else {
      // Map early/late phases smoothly relative to project.progress
      const thresholdStart = ((template.phaseNumber - 1) / 15) * 90;
      const thresholdEnd = (template.phaseNumber / 15) * 100;
      if (targetPct >= thresholdEnd) completionPct = 100;
      else if (targetPct > thresholdStart) {
        completionPct = Math.round(((targetPct - thresholdStart) / Math.max(1, thresholdEnd - thresholdStart)) * 100);
      } else {
        completionPct = 0;
      }
    }

    const hasCrit = phaseActs.some((a) => a.status === 'Critical');
    const maxDel = phaseActs.reduce((m, a) => Math.max(m, a.delayDays), 0);
    const delayDays = !isApplicable ? 0 : maxDel || (project.status === 'At Risk' && completionPct > 0 && completionPct < 100 ? 7 : 0);
    const status: BIMVisualState = !isApplicable
      ? 'Completed'
      : deriveVisualState(completionPct, delayDays, hasCrit);

    const plannedStartDate = addMonthsToDate(
      project.startDate,
      ((template.phaseNumber - 1) / 15) * project.durationMonths
    );
    const plannedEndDate = addMonthsToDate(
      project.startDate,
      (template.phaseNumber / 15) * project.durationMonths
    );

    return {
      id: `${project.id}-PH-${template.phaseNumber}`,
      projectId: project.id,
      phaseNumber: template.phaseNumber,
      name: template.name,
      isApplicable,
      status,
      completionPct: isApplicable ? completionPct : 0,
      weightPct: template.weightPct,
      plannedStartDate,
      actualStartDate: completionPct > 0 ? plannedStartDate : undefined,
      plannedEndDate,
      actualEndDate: completionPct >= 100 && isApplicable ? plannedEndDate : undefined,
      assignedTeam: template.defaultTeam,
      dependencies: template.dependencies,
      pendingActivitiesCount: phaseActs.filter((a) => a.progressPct < 100).length,
      delayDays,
      qualityInspectionStatus: !isApplicable
        ? 'Not Scheduled'
        : hasCrit
        ? 'Hold / Re-Inspect'
        : completionPct >= 100
        ? 'Passed'
        : completionPct > 0
        ? 'Pending Inspection'
        : 'Not Scheduled',
    };
  });

  const initialHistory: ProgressAuditRecord[] = [
    {
      id: `AUD-${project.code}-01`,
      projectId: project.id,
      floorId: floors[0]?.id,
      targetLabel: `${floors[0]?.name || 'Foundation'} — Structural Verification`,
      previousProgress: 85,
      updatedProgress: floors[0]?.completionPct ?? 100,
      previousStatus: 'In Progress',
      updatedStatus: floors[0]?.status ?? 'Completed',
      updatedBy: 'Rajesh Sharma (Director)',
      timestamp: '2026-11-12 16:40 IST',
      supportingEvidence: 'WIR & IS 516 28-Day Cube Test Verified',
      approvalStatus: 'Approved by PM',
    },
    {
      id: `AUD-${project.code}-02`,
      projectId: project.id,
      floorId: floors.find((f) => f.completionPct > 0 && f.completionPct < 100)?.id || floors[1]?.id,
      targetLabel: `${
        floors.find((f) => f.completionPct > 0 && f.completionPct < 100)?.name || 'Active Superstructure'
      } — Cycle Update`,
      previousProgress: Math.max(0, (floors.find((f) => f.completionPct > 0 && f.completionPct < 100)?.completionPct ?? 40) - 12),
      updatedProgress: floors.find((f) => f.completionPct > 0 && f.completionPct < 100)?.completionPct ?? 40,
      previousStatus: 'In Progress',
      updatedStatus: floors.find((f) => f.completionPct > 0 && f.completionPct < 100)?.status ?? 'In Progress',
      updatedBy: 'Anil Deshpande (Site Lead)',
      timestamp: '2026-11-17 18:15 IST',
      supportingEvidence: 'DPR Shift Log & Rebar Inspection Checklist',
      approvalStatus: 'Approved by PM',
    },
  ];

  const initialModel: BIMModelVersion = {
    id: modelId,
    projectId: project.id,
    version: 'v1.0',
    fileName: `${project.code}_Parametric_Conceptual.bim`,
    format: 'Parametric',
    isConceptual: true,
    uploadedBy: 'SAMS Parametric BIM Engine',
    uploadedAt: project.startDate,
    fileSizeKB: 0,
    notes: `Automatically generated conceptual ${buildingType} representation (${basements}B + ${totalFloors} floors, ${footprintWidthM}m × ${footprintDepthM}m footprint). Not a verified construction drawing.`,
    elementMapping: Object.fromEntries(elements.slice(0, 24).map((e) => [e.bimGuid, e.id])),
  };

  return {
    config,
    floors,
    elements,
    phases,
    activities,
    progressHistory: initialHistory,
    modelVersions: [initialModel],
    recommendationApprovals: {},
  };
}

export function buildInitialBIMRegistry(projects: Project[]): Record<string, ProjectBIMBundle> {
  const registry: Record<string, ProjectBIMBundle> = {};
  for (const p of projects) {
    registry[p.id] = createProjectBIMBundle(p);
  }
  return registry;
}
