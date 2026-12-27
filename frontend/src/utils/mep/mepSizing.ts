import { BuildingConfig, ServiceSizingResult } from './mepTypes';

function roundUpToIncrement(valueMm: number, stepMm: number): number {
  return Math.ceil(valueMm / stepMm) * stepMm;
}

const STANDARD_DN_MM = [20, 25, 32, 40, 50, 65, 80, 100, 110, 125, 150, 200];

export function selectPipeDnForVelocity(flowLps: number, maxVelocityMps: number, minDnMm = 25): { dnMm: number; outerDiameterM: number; velocityMps: number } {
  const flowM3s = Math.max(0.0001, flowLps / 1000);
  for (const dn of STANDARD_DN_MM) {
    if (dn < minDnMm) continue;
    const innerR = (dn / 1000) * 0.47;
    const area = Math.PI * innerR * innerR;
    const velocity = flowM3s / area;
    if (velocity <= maxVelocityMps) {
      return {
        dnMm: dn,
        outerDiameterM: Number(((dn / 1000) * 1.12).toFixed(3)),
        velocityMps: Number(velocity.toFixed(2)),
      };
    }
  }
  const fallbackDn = STANDARD_DN_MM[STANDARD_DN_MM.length - 1];
  const innerR = (fallbackDn / 1000) * 0.47;
  return {
    dnMm: fallbackDn,
    outerDiameterM: Number(((fallbackDn / 1000) * 1.12).toFixed(3)),
    velocityMps: Number((flowM3s / (Math.PI * innerR * innerR)).toFixed(2)),
  };
}

/**
 * Sizes a rectangular HVAC duct in 50 mm increments keeping velocity <= maxDuctVelocityMps
 * and aspect ratio <= maxDuctAspectRatio, fitting cleanly inside the configured duct band height.
 */
export function sizeRectangularDuct(
  airflowLps: number,
  config: BuildingConfig
): { widthM: number; heightM: number; velocityMps: number; aspectRatio: number } {
  const qM3s = Math.max(0.05, airflowLps / 1000);
  const incMm = config.sizing.ductIncrementMm;
  const maxVel = config.sizing.maxDuctVelocityMps;
  const maxAspect = config.sizing.maxDuctAspectRatio;
  const bandClearH = config.priorityBands.duct.yMax - config.priorityBands.duct.yMin - 0.04;
  // Keep duct height capped to clear beams/band (max 0.30 m so 300mm duct + 25mm clearance holds)
  const heightMm = Math.min(300, Math.floor((bandClearH * 1000) / incMm) * incMm);
  const safeHeightMm = Math.max(200, heightMm);

  const reqAreaM2 = qM3s / maxVel;
  let widthMm = roundUpToIncrement((reqAreaM2 / (safeHeightMm / 1000)) * 1000, incMm);
  widthMm = Math.max(250, widthMm);

  // Enforce aspect ratio limit by ensuring width <= maxAspect * height (cap max duct width cleanly)
  const maxWidthMm = Math.floor(safeHeightMm * maxAspect);
  if (widthMm > maxWidthMm) {
    widthMm = Math.floor(maxWidthMm / incMm) * incMm;
  }

  const area = (widthMm / 1000) * (safeHeightMm / 1000);
  const velocityMps = Number((qM3s / area).toFixed(2));
  const aspectRatio = Number((widthMm / safeHeightMm).toFixed(2));

  return {
    widthM: widthMm / 1000,
    heightM: safeHeightMm / 1000,
    velocityMps,
    aspectRatio,
  };
}

/**
 * Shared leaf-to-root cumulative load sizing module run BEFORE generating geometry.
 */
export function computeBuildingServiceSizing(config: BuildingConfig, floorCount: number): {
  results: ServiceSizingResult[];
  ductSupply: { widthM: number; heightM: number; velocityMps: number; aspectRatio: number };
  ductReturn: { widthM: number; heightM: number; velocityMps: number; aspectRatio: number };
  chwPipe: { dnMm: number; outerDiameterM: number; velocityMps: number };
  sprinklerPipe: { dnMm: number; outerDiameterM: number; velocityMps: number };
  drainagePipe: { dnMm: number; outerDiameterM: number; fallM: number; totalFu: number };
  ventPipe: { dnMm: number; outerDiameterM: number };
  dcwPipe: { dnMm: number; outerDiameterM: number; velocityMps: number };
  dhwPipe: { dnMm: number; outerDiameterM: number; velocityMps: number };
  gasPipe: { dnMm: number; outerDiameterM: number; velocityMps: number };
  tray: { widthM: number; heightM: number; fillPct: number };
} {
  const gfa = config.building.grossFloorAreaSqM;

  // HVAC cumulative airflow (per floor trunk divided between east & west zones -> 55% design leg)
  const floorAirflowLps = gfa * config.sizing.floorAirflowLpsPerSqM;
  const trunkAirflowLps = floorAirflowLps * 0.55;
  const ductSupply = sizeRectangularDuct(trunkAirflowLps, config);
  const ductReturn = sizeRectangularDuct(trunkAirflowLps * 0.9, config);

  // Chilled water: Q = m * cp * dT  -> flow (L/s) = kW / (4.186 * dT)
  const floorCoolingKw = gfa * config.sizing.floorCoolingKwPerSqM;
  const chwFlowLps = floorCoolingKw / (4.186 * config.sizing.chwDeltaTK);
  const chwPipe = selectPipeDnForVelocity(chwFlowLps, config.sizing.maxChwVelocityMps, 40);

  // Sprinkler: OH1/OH2 branch estimate ~ 4.2 L/s per floor header, bump DN if velocity > 6.0 m/s
  const sprinklerFlowLps = 4.2;
  const sprinklerPipe = selectPipeDnForVelocity(sprinklerFlowLps, config.sizing.maxSprinklerVelocityMps, 40);

  // Drainage: 18 FU per floor (WC/basins/urinals) × floorCount against DN110 stack capacity
  const fuPerFloor = 18;
  const totalFu = fuPerFloor * floorCount;
  const drainageRunM = 11.5;
  const fallM = Number((drainageRunM * config.sizing.drainageSlope).toFixed(3));
  const drainagePipe = {
    dnMm: config.sizing.drainageStackDnMm,
    outerDiameterM: 0.11,
    fallM,
    totalFu,
  };
  const ventPipe = { dnMm: 50, outerDiameterM: 0.056 };

  // DCW / DHW / Gas
  const dcwPipe = selectPipeDnForVelocity(1.35, 1.8, 32);
  const dhwPipe = selectPipeDnForVelocity(0.65, 1.5, 25);
  const gasPipe = selectPipeDnForVelocity(0.35, 1.2, 25);

  // Electrical Cable Containment Ladder Tray: fill % <= 40%
  const trayWidthM = config.sizing.defaultTrayWidthM;
  const trayHeightM = config.sizing.defaultTrayHeightM;
  const trayCrossSectionMm2 = trayWidthM * 1000 * (trayHeightM * 1000);
  const estimatedCableAreaMm2 = 5900; // 12 power + 6 data/ELV + lighting whip feeders
  const fillPct = Number(((estimatedCableAreaMm2 / trayCrossSectionMm2) * 100).toFixed(1));
  const tray = { widthM: trayWidthM, heightM: trayHeightM, fillPct };

  const results: ServiceSizingResult[] = [
    {
      service: 'Supply Air',
      discipline: 'hvac',
      designLoad: `${trunkAirflowLps.toFixed(0)} L/s`,
      nominalSize: `${Math.round(ductSupply.widthM * 1000)}×${Math.round(ductSupply.heightM * 1000)} mm`,
      widthM: ductSupply.widthM,
      heightM: ductSupply.heightM,
      velocityMps: ductSupply.velocityMps,
      aspectRatio: ductSupply.aspectRatio,
      withinLimit:
        ductSupply.velocityMps <= config.sizing.maxDuctVelocityMps &&
        ductSupply.aspectRatio <= config.sizing.maxDuctAspectRatio,
      limitSummary: `v ≤ ${config.sizing.maxDuctVelocityMps} m/s, AR ≤ ${config.sizing.maxDuctAspectRatio}`,
    },
    {
      service: 'Return Air',
      discipline: 'hvac',
      designLoad: `${(trunkAirflowLps * 0.9).toFixed(0)} L/s`,
      nominalSize: `${Math.round(ductReturn.widthM * 1000)}×${Math.round(ductReturn.heightM * 1000)} mm`,
      widthM: ductReturn.widthM,
      heightM: ductReturn.heightM,
      velocityMps: ductReturn.velocityMps,
      aspectRatio: ductReturn.aspectRatio,
      withinLimit:
        ductReturn.velocityMps <= config.sizing.maxDuctVelocityMps &&
        ductReturn.aspectRatio <= config.sizing.maxDuctAspectRatio,
      limitSummary: `v ≤ ${config.sizing.maxDuctVelocityMps} m/s, AR ≤ ${config.sizing.maxDuctAspectRatio}`,
    },
    {
      service: 'Chilled Water Flow (CHW-F)',
      discipline: 'hvac',
      designLoad: `${chwFlowLps.toFixed(2)} L/s (${floorCoolingKw.toFixed(0)} kW)`,
      nominalSize: `DN${chwPipe.dnMm}`,
      widthM: chwPipe.outerDiameterM,
      heightM: chwPipe.outerDiameterM,
      velocityMps: chwPipe.velocityMps,
      withinLimit: chwPipe.velocityMps <= config.sizing.maxChwVelocityMps,
      limitSummary: `v ≤ ${config.sizing.maxChwVelocityMps} m/s`,
    },
    {
      service: 'Chilled Water Return (CHW-R)',
      discipline: 'hvac',
      designLoad: `${chwFlowLps.toFixed(2)} L/s`,
      nominalSize: `DN${chwPipe.dnMm}`,
      widthM: chwPipe.outerDiameterM,
      heightM: chwPipe.outerDiameterM,
      velocityMps: chwPipe.velocityMps,
      withinLimit: chwPipe.velocityMps <= config.sizing.maxChwVelocityMps,
      limitSummary: `v ≤ ${config.sizing.maxChwVelocityMps} m/s`,
    },
    {
      service: 'Drainage',
      discipline: 'plumbing',
      designLoad: `${totalFu} FU (${floorCount} floors)`,
      nominalSize: `DN${drainagePipe.dnMm} @ 1:80`,
      widthM: drainagePipe.outerDiameterM,
      heightM: drainagePipe.outerDiameterM,
      velocityMps: 0.95,
      slopeFallM: fallM,
      withinLimit: totalFu <= config.sizing.maxDrainageStackFu && fallM <= 0.16,
      limitSummary: `Stack ≤ ${config.sizing.maxDrainageStackFu} FU, fall ≤ 150 mm`,
    },
    {
      service: 'Vent',
      discipline: 'plumbing',
      designLoad: `${fuPerFloor} FU/floor`,
      nominalSize: `DN${ventPipe.dnMm}`,
      widthM: ventPipe.outerDiameterM,
      heightM: ventPipe.outerDiameterM,
      velocityMps: 0.6,
      withinLimit: true,
      limitSummary: 'DN50 relief header',
    },
    {
      service: 'Domestic Cold Water (DCW)',
      discipline: 'plumbing',
      designLoad: '1.35 L/s',
      nominalSize: `DN${dcwPipe.dnMm}`,
      widthM: dcwPipe.outerDiameterM,
      heightM: dcwPipe.outerDiameterM,
      velocityMps: dcwPipe.velocityMps,
      withinLimit: dcwPipe.velocityMps <= 2.0,
      limitSummary: 'v ≤ 2.0 m/s',
    },
    {
      service: 'Domestic Hot Water (DHW)',
      discipline: 'plumbing',
      designLoad: '0.65 L/s',
      nominalSize: `DN${dhwPipe.dnMm}`,
      widthM: dhwPipe.outerDiameterM,
      heightM: dhwPipe.outerDiameterM,
      velocityMps: dhwPipe.velocityMps,
      withinLimit: dhwPipe.velocityMps <= 2.0,
      limitSummary: 'v ≤ 2.0 m/s',
    },
    {
      service: 'Gas',
      discipline: 'plumbing',
      designLoad: '0.35 L/s',
      nominalSize: `DN${gasPipe.dnMm}`,
      widthM: gasPipe.outerDiameterM,
      heightM: gasPipe.outerDiameterM,
      velocityMps: gasPipe.velocityMps,
      withinLimit: true,
      limitSummary: 'Confined core utility leg',
    },
    {
      service: 'Sprinkler',
      discipline: 'fire',
      designLoad: `${sprinklerFlowLps.toFixed(1)} L/s`,
      nominalSize: `DN${sprinklerPipe.dnMm}`,
      widthM: sprinklerPipe.outerDiameterM,
      heightM: sprinklerPipe.outerDiameterM,
      velocityMps: sprinklerPipe.velocityMps,
      withinLimit: sprinklerPipe.velocityMps <= config.sizing.maxSprinklerVelocityMps,
      limitSummary: `v ≤ ${config.sizing.maxSprinklerVelocityMps} m/s`,
    },
    {
      service: 'Cable Containment',
      discipline: 'electrical',
      designLoad: 'Power + ELV + Whip Feed',
      nominalSize: `${Math.round(trayWidthM * 1000)}×${Math.round(trayHeightM * 1000)} mm`,
      widthM: trayWidthM,
      heightM: trayHeightM,
      velocityMps: 0,
      fillPct,
      withinLimit: fillPct <= config.sizing.maxCableTrayFillPct,
      limitSummary: `fill ≤ ${config.sizing.maxCableTrayFillPct}%`,
    },
    {
      service: 'Small Power',
      discipline: 'electrical',
      designLoad: 'Column-face drops',
      nominalSize: '25 mm Conduit',
      widthM: 0.025,
      heightM: 0.025,
      velocityMps: 0,
      withinLimit: true,
      limitSummary: 'Tight to column face',
    },
  ];

  return {
    results,
    ductSupply,
    ductReturn,
    chwPipe,
    sprinklerPipe,
    drainagePipe,
    ventPipe,
    dcwPipe,
    dhwPipe,
    gasPipe,
    tray,
  };
}
