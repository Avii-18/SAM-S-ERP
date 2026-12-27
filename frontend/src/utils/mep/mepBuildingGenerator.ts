import rawConfig from '../../../../config/building.json';
import {
  AABB,
  BuildingConfig,
  MEPBuildingModel,
  MEPDiscipline,
  MEPElementRecord,
  MEPServiceId,
  PriorityBandId,
  Vec3,
} from './mepTypes';
import { deterministicGuid } from './mepDeterministic';
import { computeBuildingServiceSizing } from './mepSizing';
import { VoxelOccupancyGrid } from './mepVoxelRouter';
import { evaluateVerificationGates, runClashDetection } from './mepClashEngine';

export const DEFAULT_BUILDING_CONFIG = rawConfig as BuildingConfig;

function boxFromCenter(center: Vec3, dims: Vec3): AABB {
  return {
    minX: Number((center.x - dims.x / 2).toFixed(4)),
    minY: Number((center.y - dims.y / 2).toFixed(4)),
    minZ: Number((center.z - dims.z / 2).toFixed(4)),
    maxX: Number((center.x + dims.x / 2).toFixed(4)),
    maxY: Number((center.y + dims.y / 2).toFixed(4)),
    maxZ: Number((center.z + dims.z / 2).toFixed(4)),
  };
}

function addSegment(
  elements: MEPElementRecord[],
  floor: number,
  semanticSuffix: string,
  name: string,
  type: MEPElementRecord['type'],
  discipline: MEPDiscipline,
  system: MEPServiceId,
  p0: Vec3,
  p1: Vec3,
  widthM: number,
  heightM: number,
  shape: 'box' | 'cylinder',
  extras: Partial<MEPElementRecord> = {}
): MEPElementRecord {
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const dz = p1.z - p0.z;
  const length = Math.max(0.05, Math.hypot(dx, dy, dz));

  const isX = Math.abs(dx) >= Math.abs(dz) && Math.abs(dx) >= Math.abs(dy);
  const isZ = Math.abs(dz) > Math.abs(dx) && Math.abs(dz) >= Math.abs(dy);

  const dims: Vec3 = isX
    ? { x: length, y: heightM, z: widthM }
    : isZ
    ? { x: widthM, y: heightM, z: length }
    : { x: widthM, y: length, z: heightM };

  const center: Vec3 = {
    x: (p0.x + p1.x) / 2,
    y: (p0.y + p1.y) / 2,
    z: (p0.z + p1.z) / 2,
  };

  const semanticPath = `floor${floor}/${system}/${semanticSuffix}`;
  const rec: MEPElementRecord = {
    guid: deterministicGuid(semanticPath),
    semanticPath,
    name,
    type,
    discipline,
    system,
    floor,
    box: boxFromCenter(center, dims),
    shape,
    center,
    dims,
    lengthM: Number(length.toFixed(3)),
    ...extras,
  };
  elements.push(rec);
  return rec;
}

function addPlacedBox(
  elements: MEPElementRecord[],
  floor: number,
  semanticSuffix: string,
  name: string,
  type: MEPElementRecord['type'],
  discipline: MEPDiscipline,
  system: MEPServiceId,
  center: Vec3,
  dims: Vec3,
  extras: Partial<MEPElementRecord> = {}
): MEPElementRecord {
  const semanticPath = `floor${floor}/${system}/${semanticSuffix}`;
  const rec: MEPElementRecord = {
    guid: deterministicGuid(semanticPath),
    semanticPath,
    name,
    type,
    discipline,
    system,
    floor,
    box: boxFromCenter(center, dims),
    shape: 'box',
    center,
    dims,
    lengthM: Number(Math.max(dims.x, dims.y, dims.z).toFixed(3)),
    ...extras,
  };
  elements.push(rec);
  return rec;
}

/**
 * Generates the complete, config-driven, clash-free multi-storey 3D MEP BIM model.
 * Strictly obeys Priority Band Slicing, Leader–Follower Parallel Racks, Voxel Densification,
 * SHA-256 deterministic GUIDs, and buildable sanitary/column-face drops.
 */
export function generateMEPBuildingModel(
  config: BuildingConfig = DEFAULT_BUILDING_CONFIG,
  options?: { mode?: 'priority' | 'uncoordinated'; floorCountOverride?: number }
): MEPBuildingModel {
  const tStart = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const mode = options?.mode || 'priority';
  const floorCount = Math.max(1, Math.min(25, options?.floorCountOverride ?? config.building.floors));

  // Shared leaf-to-root cumulative load sizing BEFORE geometry generation
  const sizing = computeBuildingServiceSizing(config, floorCount);

  const elements: MEPElementRecord[] = [];
  let totalOccupiedVoxels = 0;

  const fw = config.building.footprintWidthM;
  const fd = config.building.footprintDepthM;
  const f2f = config.building.floorToFloorM;
  const slabT = config.building.slabThicknessM;
  const colSize = config.building.columnSizeM;
  const beamSoffit = config.building.beamSoffitZ;
  const beamD = config.building.beamDepthM;
  const partH = config.building.partitionHeightM;
  const partT = config.building.partitionThicknessM;

  const core = config.core;
  const bands = config.priorityBands;
  const uncoord = mode === 'uncoordinated';

  for (let floor = 1; floor <= floorCount; floor++) {
    const yBase = (floor - 1) * f2f;
    const grid = new VoxelOccupancyGrid(
      {
        minX: 0,
        minY: yBase + slabT,
        minZ: 0,
        maxX: fw,
        maxY: yBase + f2f - 0.1,
        maxZ: fd,
      },
      config
    );

    // ---------------------------------------------------------
    // 1. ARCHITECTURAL STRUCTURE & CORE (per floor)
    // ---------------------------------------------------------
    addPlacedBox(
      elements,
      floor,
      'slab',
      `Floor ${floor} Structural Slab (200mm)`,
      'slab',
      'arch',
      'structure',
      { x: fw / 2, y: yBase + slabT / 2, z: fd / 2 },
      { x: fw, y: slabT, z: fd }
    );

    // Structural Columns on 7.5 m × 7.75 m grid
    for (let xi = 0; xi < config.building.columnGridX.length; xi++) {
      for (let zi = 0; zi < config.building.columnGridZ.length; zi++) {
        const cx = config.building.columnGridX[xi];
        const cz = config.building.columnGridZ[zi];
        const col = addPlacedBox(
          elements,
          floor,
          `col_${xi}_${zi}`,
          `Column C${xi + 1}-${zi + 1} (450mm)`,
          'column',
          'arch',
          'structure',
          { x: cx, y: yBase + (slabT + beamSoffit) / 2, z: cz },
          { x: colSize, y: beamSoffit - slabT, z: colSize }
        );
        grid.claimBox(col.box, 0.04);
      }
    }

    // Primary Grid Beams (soffit at 3.40 m)
    for (let zi = 0; zi < config.building.columnGridZ.length; zi++) {
      const cz = config.building.columnGridZ[zi];
      const beam = addPlacedBox(
        elements,
        floor,
        `beam_x_${zi}`,
        `Primary Beam BX-${zi + 1}`,
        'beam',
        'arch',
        'structure',
        { x: fw / 2, y: yBase + beamSoffit + beamD / 2, z: cz },
        { x: fw, y: beamD, z: 0.35 }
      );
      grid.claimBox(beam.box, 0.02);
    }

    // Core structural walls (stairs + lifts + shaft strip with explicit plenum knockouts on east/south)
    addPlacedBox(
      elements,
      floor,
      'core_north',
      'Core North Wall',
      'core',
      'arch',
      'structure',
      { x: core.originX + core.widthM / 2, y: yBase + beamSoffit / 2, z: core.originZ },
      { x: core.widthM, y: beamSoffit - slabT, z: core.wallThicknessM }
    );
    addPlacedBox(
      elements,
      floor,
      'core_west',
      'Core West Wall',
      'core',
      'arch',
      'structure',
      { x: core.originX, y: yBase + beamSoffit / 2, z: core.originZ + core.depthM / 2 },
      { x: core.wallThicknessM, y: beamSoffit - slabT, z: core.depthM }
    );
    // Core south wall capped at ceiling height (2.50 m) to leave explicit plenum knockout (2.52..3.58 m)
    addPlacedBox(
      elements,
      floor,
      'core_south_below_ko',
      'Core South Wall (Below Plenum Knockout)',
      'wall',
      'arch',
      'structure',
      { x: core.originX + core.widthM / 2, y: yBase + partH / 2, z: core.originZ + core.depthM },
      { x: core.widthM, y: partH, z: core.wallThicknessM }
    );
    // Toilet ceiling-height internal partitions (2.50 m)
    addPlacedBox(
      elements,
      floor,
      'toilet_partition_n',
      'Toilet North Partition (2.50m)',
      'wall',
      'arch',
      'structure',
      { x: core.toilets.x + core.toilets.widthM / 2, y: yBase + partH / 2, z: core.toilets.z },
      { x: core.toilets.widthM, y: partH, z: partT }
    );
    // Stair & lift boxes inside core
    addPlacedBox(
      elements,
      floor,
      'stairs_core',
      'Fire Staircase Flight',
      'core',
      'arch',
      'structure',
      { x: core.stairs.x + core.stairs.widthM / 2, y: yBase + (f2f - slabT) / 2, z: core.stairs.z + core.stairs.depthM / 2 },
      { x: core.stairs.widthM - 0.3, y: f2f - slabT - 0.1, z: core.stairs.depthM - 0.3 }
    );
    addPlacedBox(
      elements,
      floor,
      'lifts_core',
      'Passenger Lift Core (2 Cars)',
      'core',
      'arch',
      'structure',
      { x: core.lifts.x + core.lifts.widthM / 2, y: yBase + (f2f - slabT) / 2, z: core.lifts.z + core.lifts.depthM / 2 },
      { x: core.lifts.widthM - 0.3, y: f2f - slabT - 0.1, z: core.lifts.depthM - 0.3 }
    );

    // ---------------------------------------------------------
    // 2. VERTICAL RISERS INSIDE SHAFT FOOTPRINTS (tagged as penetration)
    // ---------------------------------------------------------
    const ductShaft = core.shafts.duct;
    const wetShaft = core.shafts.wet;
    const elecShaft = core.shafts.electrical;

    addSegment(
      elements,
      floor,
      'riser_supply',
      'Supply Air Vertical Riser',
      'duct',
      'hvac',
      'supply_air',
      { x: ductShaft.x + 0.9, y: yBase, z: ductShaft.z + 1.65 },
      { x: ductShaft.x + 0.9, y: yBase + f2f, z: ductShaft.z + 1.65 },
      0.45,
      0.35,
      'box',
      { isVerticalRiser: true, shaftId: 'duct', band: 'duct', nominalSize: '450×350 mm' }
    );
    addSegment(
      elements,
      floor,
      'riser_return',
      'Return Air Vertical Riser',
      'duct',
      'hvac',
      'return_air',
      { x: ductShaft.x + 0.9, y: yBase, z: ductShaft.z + 0.65 },
      { x: ductShaft.x + 0.9, y: yBase + f2f, z: ductShaft.z + 0.65 },
      0.4,
      0.3,
      'box',
      { isVerticalRiser: true, shaftId: 'duct', band: 'duct', nominalSize: '400×300 mm' }
    );
    addSegment(
      elements,
      floor,
      'riser_drainage',
      'DN110 Drainage Soil Stack',
      'pipe',
      'plumbing',
      'drainage',
      { x: wetShaft.x + 0.35, y: yBase, z: wetShaft.z + 0.45 },
      { x: wetShaft.x + 0.35, y: yBase + f2f, z: wetShaft.z + 0.45 },
      sizing.drainagePipe.outerDiameterM,
      sizing.drainagePipe.outerDiameterM,
      'cylinder',
      { isVerticalRiser: true, shaftId: 'wet', band: 'drainage', nominalSize: `DN${sizing.drainagePipe.dnMm}` }
    );
    addSegment(
      elements,
      floor,
      'riser_vent',
      'DN50 Relief Vent Stack',
      'pipe',
      'plumbing',
      'vent',
      { x: wetShaft.x + 0.65, y: yBase, z: wetShaft.z + 0.45 },
      { x: wetShaft.x + 0.65, y: yBase + f2f, z: wetShaft.z + 0.45 },
      sizing.ventPipe.outerDiameterM,
      sizing.ventPipe.outerDiameterM,
      'cylinder',
      { isVerticalRiser: true, shaftId: 'wet', band: 'drainage', nominalSize: `DN${sizing.ventPipe.dnMm}` }
    );
    addSegment(
      elements,
      floor,
      'riser_dcw',
      'DCW Vertical Riser',
      'pipe',
      'plumbing',
      'dcw',
      { x: wetShaft.x + 1.0, y: yBase, z: wetShaft.z + 0.45 },
      { x: wetShaft.x + 1.0, y: yBase + f2f, z: wetShaft.z + 0.45 },
      sizing.dcwPipe.outerDiameterM,
      sizing.dcwPipe.outerDiameterM,
      'cylinder',
      { isVerticalRiser: true, shaftId: 'wet', band: 'pressurised', nominalSize: `DN${sizing.dcwPipe.dnMm}` }
    );
    addSegment(
      elements,
      floor,
      'riser_dhw',
      'DHW Vertical Riser',
      'pipe',
      'plumbing',
      'dhw',
      { x: wetShaft.x + 1.25, y: yBase, z: wetShaft.z + 0.45 },
      { x: wetShaft.x + 1.25, y: yBase + f2f, z: wetShaft.z + 0.45 },
      sizing.dhwPipe.outerDiameterM,
      sizing.dhwPipe.outerDiameterM,
      'cylinder',
      { isVerticalRiser: true, shaftId: 'wet', band: 'pressurised', nominalSize: `DN${sizing.dhwPipe.dnMm}` }
    );
    addSegment(
      elements,
      floor,
      'riser_sprinkler',
      'Fire Sprinkler Wet Riser',
      'pipe',
      'fire',
      'sprinkler',
      { x: wetShaft.x + 1.5, y: yBase, z: wetShaft.z + 1.05 },
      { x: wetShaft.x + 1.5, y: yBase + f2f, z: wetShaft.z + 1.05 },
      sizing.sprinklerPipe.outerDiameterM,
      sizing.sprinklerPipe.outerDiameterM,
      'cylinder',
      { isVerticalRiser: true, shaftId: 'wet', band: 'pressurised', nominalSize: `DN${sizing.sprinklerPipe.dnMm}` }
    );
    addSegment(
      elements,
      floor,
      'riser_tray',
      'Main Electrical Busbar & Tray Riser',
      'tray',
      'electrical',
      'cable_tray',
      { x: elecShaft.x + 0.9, y: yBase, z: elecShaft.z + 0.65 },
      { x: elecShaft.x + 0.9, y: yBase + f2f, z: elecShaft.z + 0.65 },
      0.32,
      0.12,
      'box',
      { isVerticalRiser: true, shaftId: 'electrical', band: 'containment', nominalSize: '300×120 mm' }
    );

    // ---------------------------------------------------------
    // 3. PRIORITY ORDER #1 — DUCT BAND (3.07 – 3.56 m)
    //    Supply Air leader -> Return Air follower (offset 0.80 m)
    // ---------------------------------------------------------
    const supW = sizing.ductSupply.widthM;
    const supH = sizing.ductSupply.heightM;
    const retW = sizing.ductReturn.widthM;
    const retH = sizing.ductReturn.heightM;
    const ductY = yBase + 3.24; // [3.09..3.39], clears 3.40 m beams!

    const supplyMain: Vec3[] = [
      { x: 2.8, y: ductY, z: 9.45 },
      { x: 27.4, y: ductY, z: 9.45 },
    ];
    addSegment(
      elements,
      floor,
      'main_trunk',
      'Supply Air Main Trunk',
      'duct',
      'hvac',
      'supply_air',
      supplyMain[0],
      supplyMain[1],
      supW,
      supH,
      'box',
      {
        band: 'duct',
        nominalSize: `${Math.round(supW * 1000)}×${Math.round(supH * 1000)} mm`,
        velocityMps: sizing.ductSupply.velocityMps,
      }
    );
    grid.claimPolyline(supplyMain, supW / 2, supH / 2);

    // Feeder exits duct shaft EAST through ko_shaft_east plenum knockout, then runs south at x=19.95m (completely clear of wet & electrical shafts!)
    const koExitX = core.plenumKnockouts[0].x + core.plenumKnockouts[0].widthM + 0.35;
    addSegment(
      elements,
      floor,
      'shaft_feed_east',
      'Supply Air East Knockout Exit',
      'duct',
      'hvac',
      'supply_air',
      { x: ductShaft.x + 1.13, y: ductY, z: ductShaft.z + 1.65 },
      { x: koExitX, y: ductY, z: ductShaft.z + 1.65 },
      supW * 0.65,
      supH,
      'box',
      { band: 'duct', nominalSize: `${Math.round(supW * 650)}×${Math.round(supH * 1000)} mm` }
    );
    addSegment(
      elements,
      floor,
      'shaft_feed_south',
      'Supply Air Plenum Header Leg',
      'duct',
      'hvac',
      'supply_air',
      { x: koExitX, y: ductY, z: ductShaft.z + 1.65 },
      { x: koExitX, y: ductY, z: 9.45 - supW / 2 - 0.01 },
      supW * 0.65,
      supH,
      'box',
      { band: 'duct', nominalSize: `${Math.round(supW * 650)}×${Math.round(supH * 1000)} mm` }
    );

    // Return Air follows Supply Air at configured 0.80 m offset
    const returnOffset = config.parallelRacks.return_air.offsetM;
    const returnPath = grid.buildFollowerPath(
      supplyMain,
      returnOffset,
      supW / 2,
      retW / 2,
      yBase + bands.duct.yMin,
      yBase + bands.duct.yMax
    );
    // In uncoordinated mode, intentionally drop return_air into pressurised band to create verifiable clash!
    const returnY = uncoord ? yBase + 2.74 : ductY;
    const retStart = { x: returnPath[0].x, y: returnY, z: uncoord ? 8.6 : returnPath[0].z };
    const retEnd = { x: returnPath[returnPath.length - 1].x, y: returnY, z: uncoord ? 8.6 : returnPath[returnPath.length - 1].z };
    addSegment(
      elements,
      floor,
      'main_trunk',
      'Return Air Parallel Trunk',
      'duct',
      'hvac',
      'return_air',
      retStart,
      retEnd,
      retW,
      retH,
      'box',
      {
        band: 'duct',
        nominalSize: `${Math.round(retW * 1000)}×${Math.round(retH * 1000)} mm`,
        velocityMps: sizing.ductReturn.velocityMps,
      }
    );
    grid.claimPolyline([retStart, retEnd], retW / 2, retH / 2);

    // ---------------------------------------------------------
    // 4. PRIORITY ORDER #2 — DRAINAGE BAND (2.81 – 3.07 m)
    //    Gravity drainage @ 1:80 -> Vent follower (offset 0.28 m)
    // ---------------------------------------------------------
    const drainD = sizing.drainagePipe.outerDiameterM;
    const ventD = sizing.ventPipe.outerDiameterM;
    const drainZ = 4.9;
    const drainRunStart: Vec3 = { x: 9.6, y: yBase + 2.98, z: drainZ };
    const drainRunEnd: Vec3 = { x: wetShaft.x + 0.15, y: yBase + 2.89, z: drainZ };
    addSegment(
      elements,
      floor,
      'branch_header',
      'DN110 Gravity Drainage Header (1:80)',
      'pipe',
      'plumbing',
      'drainage',
      drainRunStart,
      drainRunEnd,
      drainD,
      drainD,
      'cylinder',
      {
        band: 'drainage',
        slope: config.sizing.drainageSlope,
        nominalSize: `DN${sizing.drainagePipe.dnMm}`,
      }
    );
    grid.claimPolyline([drainRunStart, drainRunEnd], drainD / 2, drainD / 2);

    const ventPath = grid.buildFollowerPath(
      [drainRunStart, drainRunEnd],
      config.parallelRacks.vent.offsetM,
      drainD / 2,
      ventD / 2,
      yBase + bands.drainage.yMin,
      yBase + bands.drainage.yMax
    );
    addSegment(
      elements,
      floor,
      'vent_header',
      'DN50 Relief Vent Header',
      'pipe',
      'plumbing',
      'vent',
      { x: ventPath[0].x, y: yBase + 2.98, z: ventPath[0].z },
      { x: ventPath[ventPath.length - 1].x, y: yBase + 2.98, z: ventPath[ventPath.length - 1].z },
      ventD,
      ventD,
      'cylinder',
      { band: 'drainage', nominalSize: `DN${sizing.ventPipe.dnMm}` }
    );

    // ---------------------------------------------------------
    // 5. PRIORITY ORDER #3 — CONFINED TOILET PIPE GROUPS & PRESSURISED BAND (2.65 – 2.81 m)
    // ---------------------------------------------------------
    const dcwD = sizing.dcwPipe.outerDiameterM;
    const dhwD = sizing.dhwPipe.outerDiameterM;
    const gasD = sizing.gasPipe.outerDiameterM;
    const wallTightZ = core.toilets.z + core.toilets.wallTightOffsetM + 0.08;

    // DCW (leader) -> DHW (follower @ 0.26 m) strictly confined to toilet room!
    const dcwPts: Vec3[] = [
      { x: 9.8, y: yBase + 2.74, z: wallTightZ },
      { x: wetShaft.x + 0.8, y: yBase + 2.74, z: wallTightZ },
    ];
    addSegment(
      elements,
      floor,
      'toilet_header',
      'DCW Toilet Header',
      'pipe',
      'plumbing',
      'dcw',
      dcwPts[0],
      dcwPts[1],
      dcwD,
      dcwD,
      'cylinder',
      { band: 'pressurised', nominalSize: `DN${sizing.dcwPipe.dnMm}`, velocityMps: sizing.dcwPipe.velocityMps }
    );
    grid.claimPolyline(dcwPts, dcwD / 2, dcwD / 2);

    const dhwZ = wallTightZ + config.parallelRacks.dhw.offsetM;
    addSegment(
      elements,
      floor,
      'toilet_header',
      'DHW Insulated Toilet Header',
      'pipe',
      'plumbing',
      'dhw',
      { x: 10.6, y: yBase + 2.74, z: dhwZ },
      { x: wetShaft.x + 1.05, y: yBase + 2.74, z: dhwZ },
      dhwD,
      dhwD,
      'cylinder',
      { band: 'pressurised', nominalSize: `DN${sizing.dhwPipe.dnMm}`, velocityMps: sizing.dhwPipe.velocityMps }
    );

    // Gas utility branch (confined east shaft strip)
    addSegment(
      elements,
      floor,
      'gas_branch',
      'Gas Utility Branch',
      'pipe',
      'plumbing',
      'gas',
      { x: wetShaft.x + 1.6, y: yBase + 2.75, z: 3.4 },
      { x: 22.8, y: yBase + 2.75, z: 3.4 },
      gasD,
      gasD,
      'cylinder',
      { band: 'pressurised', nominalSize: `DN${sizing.gasPipe.dnMm}` }
    );

    // Sanitary fixtures + wall-tight drops to angle stop valves (Basin 1.05 m, WC 0.32 m) + P-traps!
    const wcPositionsX = [10.4, 12.6];
    wcPositionsX.forEach((wx, idx) => {
      // WC pan
      addPlacedBox(
        elements,
        floor,
        `wc_${idx + 1}`,
        `WC Pan #${idx + 1} (Stop Valve 0.32m)`,
        'fixture',
        'plumbing',
        'sanitary_fixtures',
        { x: wx, y: yBase + 0.42, z: wallTightZ + 0.34 },
        { x: 0.42, y: 0.44, z: 0.62 }
      );
      // Wall-tight DCW drop to WC stop valve at 0.32 m
      addSegment(
        elements,
        floor,
        `wc_drop_${idx + 1}`,
        `WC #${idx + 1} Wall-Tight DCW Drop`,
        'pipe',
        'plumbing',
        'dcw',
        { x: wx, y: yBase + core.toilets.wcStopValveHeightM, z: wallTightZ },
        { x: wx, y: yBase + 2.70, z: wallTightZ },
        0.025,
        0.025,
        'cylinder',
        { band: 'pressurised' }
      );
    });

    const basinPositionsX = [14.6, 16.0];
    basinPositionsX.forEach((bx, idx) => {
      addPlacedBox(
        elements,
        floor,
        `basin_${idx + 1}`,
        `Wash Basin #${idx + 1} (Stop Valve 1.05m)`,
        'fixture',
        'plumbing',
        'sanitary_fixtures',
        { x: bx, y: yBase + 0.85, z: wallTightZ + 0.25 },
        { x: 0.55, y: 0.2, z: 0.45 }
      );
      // Immediate P-trap below basin
      addPlacedBox(
        elements,
        floor,
        `ptrap_${idx + 1}`,
        `Basin #${idx + 1} P-Trap`,
        'fixture',
        'plumbing',
        'sanitary_fixtures',
        { x: bx, y: yBase + 0.62, z: wallTightZ + 0.14 },
        { x: 0.08, y: 0.18, z: 0.14 }
      );
      // Wall-tight DCW drop to basin stop valve at 1.05 m
      addSegment(
        elements,
        floor,
        `basin_drop_${idx + 1}`,
        `Basin #${idx + 1} Wall-Tight DCW Drop`,
        'pipe',
        'plumbing',
        'dcw',
        { x: bx - 0.08, y: yBase + core.toilets.basinStopValveHeightM, z: wallTightZ },
        { x: bx - 0.08, y: yBase + 2.70, z: wallTightZ },
        0.022,
        0.022,
        'cylinder',
        { band: 'pressurised' }
      );
    });

    // CHW-F (leader) -> CHW-R (follower @ 0.30 m) inside pressurised band (2.65..2.81 m)
    const chwD = sizing.chwPipe.outerDiameterM;
    const chwZ = 7.4; // clear of beams, south of core wall
    const chwFlowPts: Vec3[] = [
      { x: 4.0, y: yBase + 2.74, z: chwZ },
      { x: 26.2, y: yBase + 2.74, z: chwZ },
    ];
    addSegment(
      elements,
      floor,
      'chw_trunk',
      'CHW Flow Header (Leader)',
      'pipe',
      'hvac',
      'chw_flow',
      chwFlowPts[0],
      chwFlowPts[1],
      chwD,
      chwD,
      'cylinder',
      { band: 'pressurised', nominalSize: `DN${sizing.chwPipe.dnMm}`, velocityMps: sizing.chwPipe.velocityMps }
    );
    grid.claimPolyline(chwFlowPts, chwD / 2, chwD / 2);

    const chwRetZ = uncoord ? 8.6 : chwZ + config.parallelRacks.chw_return.offsetM;
    addSegment(
      elements,
      floor,
      'chw_trunk',
      'CHW Return Header (Follower)',
      'pipe',
      'hvac',
      'chw_return',
      { x: 4.0, y: yBase + 2.74, z: chwRetZ },
      { x: 26.2, y: yBase + 2.74, z: chwRetZ },
      chwD,
      chwD,
      'cylinder',
      { band: 'pressurised', nominalSize: `DN${sizing.chwPipe.dnMm}`, velocityMps: sizing.chwPipe.velocityMps }
    );

    // Fire Sprinkler main distribution (separate Z zone in pressurised band, zero clash in priority mode!)
    const spkD = sizing.sprinklerPipe.outerDiameterM;
    const spkZ = uncoord ? 8.6 : 11.45;
    addSegment(
      elements,
      floor,
      'sprinkler_main',
      'Fire Sprinkler Main Header',
      'pipe',
      'fire',
      'sprinkler',
      { x: 2.6, y: yBase + 2.72, z: spkZ },
      { x: 27.6, y: yBase + 2.72, z: spkZ },
      spkD,
      spkD,
      'cylinder',
      {
        band: 'pressurised',
        nominalSize: `DN${sizing.sprinklerPipe.dnMm}`,
        velocityMps: sizing.sprinklerPipe.velocityMps,
      }
    );
    // Sprinkler branch legs north/south
    for (const bx of [5.5, 11.5, 17.5, 23.5]) {
      addSegment(
        elements,
        floor,
        `sprinkler_branch_${bx}`,
        `Sprinkler Range Pipe X=${bx}m`,
        'pipe',
        'fire',
        'sprinkler',
        { x: bx, y: yBase + 2.72, z: spkZ + spkD / 2 + 0.02 },
        { x: bx, y: yBase + 2.72, z: 14.3 },
        0.032,
        0.032,
        'cylinder',
        { band: 'pressurised', nominalSize: 'DN25' }
      );
    }

    // ---------------------------------------------------------
    // 6. PRIORITY ORDER #4 — CONTAINMENT / CABLE TRAY LAST (2.55 – 2.65 m)
    // ---------------------------------------------------------
    const trayW = sizing.tray.widthM;
    const trayH = sizing.tray.heightM;
    const trayY = yBase + 2.60; // [2.57..2.63], above 2.50 m partitions!
    const trayZ = 12.65;

    addSegment(
      elements,
      floor,
      'main_tray',
      'Main Ladder Cable Tray (300×60mm)',
      'tray',
      'electrical',
      'cable_tray',
      { x: 2.8, y: trayY, z: trayZ },
      { x: 27.2, y: trayY, z: trayZ },
      trayW,
      trayH,
      'box',
      {
        band: 'containment',
        nominalSize: `${Math.round(trayW * 1000)}×${Math.round(trayH * 1000)} mm`,
        fillPct: sizing.tray.fillPct,
      }
    );

    // Small Power Drops running TIGHT DOWN nearest structural column faces to outlet boxes (never floating!)
    const powerCols = [
      { cx: 7.5, cz: 7.75 },
      { cx: 15.0, cz: 7.75 },
      { cx: 22.5, cz: 7.75 },
    ];
    powerCols.forEach((pc, idx) => {
      const faceZ = pc.cz + colSize / 2 + 0.02;
      addSegment(
        elements,
        floor,
        `col_drop_${idx + 1}`,
        `Small Power Column-Face Drop C${idx + 2}`,
        'pipe',
        'electrical',
        'small_power',
        { x: pc.cx, y: yBase + 0.45, z: faceZ },
        { x: pc.cx, y: yBase + 2.55, z: faceZ },
        0.025,
        0.025,
        'cylinder',
        { band: 'containment', nominalSize: '25 mm Conduit' }
      );
      addPlacedBox(
        elements,
        floor,
        `outlet_${idx + 1}`,
        `Twin 13A Column Outlet Box #${idx + 1}`,
        'equipment',
        'electrical',
        'small_power',
        { x: pc.cx, y: yBase + 0.45, z: faceZ + 0.03 },
        { x: 0.16, y: 0.1, z: 0.06 }
      );
    });

    // Commercial Luminaires + Flexible Whips off cable tray (no dedicated lighting conduit rack!)
    const lumXs = [4.5, 9.5, 14.5, 19.5, 24.5];
    lumXs.forEach((lx, idx) => {
      addPlacedBox(
        elements,
        floor,
        `lum_${idx + 1}`,
        `600×600 LED Panel Luminaire #${idx + 1}`,
        'luminaire',
        'electrical',
        'luminaires',
        { x: lx, y: yBase + 2.48, z: 13.55 },
        { x: 0.6, y: 0.04, z: 0.6 }
      );
      // Flexible whip straight to tray edge (never crosses other services)
      addSegment(
        elements,
        floor,
        `whip_${idx + 1}`,
        `Luminaire #${idx + 1} Flexible Whip`,
        'whip',
        'electrical',
        'luminaires',
        { x: lx, y: yBase + 2.52, z: trayZ + trayW / 2 + 0.01 },
        { x: lx, y: yBase + 2.52, z: 13.24 },
        0.018,
        0.018,
        'cylinder'
      );
    });

    // Plant / Equipment per floor
    addPlacedBox(
      elements,
      floor,
      'ahu_unit',
      `Floor ${floor} AHU Handling Unit`,
      'equipment',
      'hvac',
      'plant_equipment',
      { x: 20.6, y: yBase + 1.1, z: 1.8 },
      { x: 1.6, y: 1.4, z: 1.1 }
    );
    addPlacedBox(
      elements,
      floor,
      'db_panel',
      `Floor ${floor} Sub-DB Electrical Panel`,
      'equipment',
      'electrical',
      'plant_equipment',
      { x: elecShaft.x + 0.9, y: yBase + 1.45, z: 6.18 },
      { x: 0.75, y: 0.95, z: 0.22 }
    );

    // Supports / Hangers (threaded rods under main duct & tray)
    for (const sx of [6.0, 12.0, 18.0, 24.0]) {
      addSegment(
        elements,
        floor,
        `hanger_duct_${sx}`,
        `Trapeze Hanger Duct X=${sx}m`,
        'support',
        'hvac',
        'supports',
        { x: sx, y: yBase + 3.07, z: 9.45 },
        { x: sx, y: yBase + 3.6, z: 9.45 },
        0.016,
        0.016,
        'cylinder'
      );
      addSegment(
        elements,
        floor,
        `hanger_tray_${sx}`,
        `Cable Tray Hanger Rod X=${sx}m`,
        'support',
        'electrical',
        'supports',
        { x: sx, y: yBase + 2.57, z: trayZ },
        { x: sx, y: yBase + 3.6, z: trayZ },
        0.014,
        0.014,
        'cylinder'
      );
    }

    totalOccupiedVoxels += grid.occupiedCount;
  }

  const clashReport = runClashDetection(elements, config, mode);
  const gates = evaluateVerificationGates(elements, sizing.results, clashReport, config);
  const uniqueGuidsVerified = new Set(elements.map((e) => e.guid)).size === elements.length;
  const tEnd = typeof performance !== 'undefined' ? performance.now() : Date.now();

  return {
    config,
    mode,
    floorCount,
    elements,
    sizingResults: sizing.results,
    clashReport,
    gates,
    stats: {
      totalElements: elements.length,
      routedServices: config.services.length,
      occupiedVoxels: totalOccupiedVoxels,
      uniqueGuidsVerified,
      generationMs: Math.max(1, Math.round(tEnd - tStart)),
    },
  };
}

export const BAND_ORDER: PriorityBandId[] = ['duct', 'drainage', 'pressurised', 'containment'];
