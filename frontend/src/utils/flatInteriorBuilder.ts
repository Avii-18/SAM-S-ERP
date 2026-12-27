import {
  BuildingFloor,
  FlatBOQLineItem,
  FlatComponentStatusEntry,
  FlatDrawingRecord,
  FlatInteriorSpec,
  FlatMEPEAComponent,
  FlatOpeningDef,
  FlatRoomDef,
  FlatWallSegment,
  FloorLayoutSpec,
  MEPEAComponentStatus,
  MEPEADiscipline,
  MEPEALayerKey,
  Project3DConfig,
} from '../types/bim3d';

export const MEPEA_LAYERS: Array<{
  key: MEPEALayerKey;
  shortLabel: string;
  label: string;
  discipline: MEPEADiscipline;
  hex: string;
  description: string;
}> = [
  {
    key: 'A',
    shortLabel: 'A',
    label: 'Architectural',
    discipline: 'Architectural',
    hex: '#B99A65',
    description: 'Internal walls, partitions, doors, windows, flooring, ceiling & room layouts',
  },
  {
    key: 'M',
    shortLabel: 'M',
    label: 'Mechanical / HVAC',
    discipline: 'Mechanical / HVAC',
    hex: '#06B6D4',
    description: 'Split AC indoor units, supply/return ducts, diffusers & exhaust fans',
  },
  {
    key: 'E',
    shortLabel: 'E',
    label: 'Electrical',
    discipline: 'Electrical',
    hex: '#F59E0B',
    description: 'MDB/DB panels, LED lights, ceiling fans, switchboards, sockets & conduits',
  },
  {
    key: 'P',
    shortLabel: 'P',
    label: 'Plumbing',
    discipline: 'Plumbing',
    hex: '#3B82F6',
    description: 'Cold/hot water supply, drainage/waste pipes, fire sprinklers & sanitaryware',
  },
  {
    key: 'E2',
    shortLabel: 'E2',
    label: 'Electronics & Safety',
    discipline: 'Electronics and Fire Safety',
    hex: '#EF4444',
    description: 'Wi-Fi AP, smoke detectors, CCTV cameras, fire alarm, extinguisher & exit signs',
  },
];

export const MEPEA_LAYER_COLOR_MAP: Record<MEPEALayerKey, string> = {
  A: '#B99A65',
  M: '#06B6D4',
  E: '#F59E0B',
  P: '#3B82F6',
  E2: '#EF4444',
};

export function formatFloorFlatPrefix(floorNumber: number): string {
  if (floorNumber === 0) return '0';
  if (floorNumber < 0) return `B${Math.abs(floorNumber)}`;
  return String(floorNumber);
}

/**
 * Generates an accurate residential/typical floor plan strictly INSIDE the existing building footprint.
 * Explicitly NEVER generates penthouse-specific designs or overrides existing building coordinates.
 */
export function buildFloorLayoutSpec(
  config: Project3DConfig,
  floor: BuildingFloor
): FloorLayoutSpec {
  const fw = Math.max(16, config.footprintWidthM || 28);
  const fd = Math.max(14, config.footprintDepthM || 22);
  const fh = Math.max(2.9, Math.min(4.2, floor.heightMeters || config.floorHeightM || 3.3));
  const fNum = floor.floorNumber;
  const flatPrefix = fNum <= 0 ? (fNum === 0 ? 'G' : `B${Math.abs(fNum)}`) : `${fNum}`;

  // Central corridor running along X axis inside the building footprint
  const corridorDepth = Math.max(2.2, Math.min(3.0, fd * 0.14));
  const marginX = 0.6;
  const marginZ = 0.6;
  const usableW = fw - marginX * 2;
  const halfDepthForFlats = (fd - marginZ * 2 - corridorDepth) / 2;

  // Lift core + staircase sit in the central north-side/center-west zone of the corridor
  const coreWidth = Math.max(4.6, Math.min(6.4, usableW * 0.22));
  const coreDepth = corridorDepth + Math.min(halfDepthForFlats * 0.35, 2.4);

  const flats: FlatInteriorSpec[] = [];

  // Place 2 flats on the North bay (z < 0) and 2 flats on the South bay (z > 0) for wider towers,
  // or 2+1 / 1+1 on smaller footprints — all standard residential configurations (NO penthouses).
  const northCols = usableW >= 22 ? 2 : 1;
  const southCols = usableW >= 22 ? 2 : 1;

  // North bay flats (-Z side, facing +Z corridor)
  const northFlatW = (usableW - (northCols > 1 ? 0.25 : 0)) / northCols;
  const northFlatD = Math.max(5.5, halfDepthForFlats);
  const northZ = -(corridorDepth / 2 + northFlatD / 2);

  let seq = 1;
  for (let c = 0; c < northCols; c++) {
    const flatNum = `${flatPrefix}0${seq}`;
    const offsetX =
      northCols === 1
        ? 0
        : -usableW / 2 + northFlatW / 2 + c * (northFlatW + 0.25);
    flats.push(
      buildFlatInteriorSpec({
        projectId: config.projectId,
        floorId: floor.id,
        floorNumber: fNum,
        flatNumber: flatNum,
        offsetX,
        offsetZ: northZ,
        widthM: northFlatW,
        depthM: northFlatD,
        heightM: fh,
        orientationZ: 1,
        facing: c === 0 ? 'North-West' : 'North-East',
        unitType: northFlatW >= 10.5 ? '3 BHK' : '2 BHK',
      })
    );
    seq++;
  }

  // South bay flats (+Z side, facing -Z corridor)
  const southFlatW = (usableW - (southCols > 1 ? 0.25 : 0)) / southCols;
  const southFlatD = Math.max(5.5, halfDepthForFlats);
  const southZ = corridorDepth / 2 + southFlatD / 2;

  for (let c = 0; c < southCols; c++) {
    const flatNum = `${flatPrefix}0${seq}`;
    const offsetX =
      southCols === 1
        ? 0
        : -usableW / 2 + southFlatW / 2 + c * (southFlatW + 0.25);
    flats.push(
      buildFlatInteriorSpec({
        projectId: config.projectId,
        floorId: floor.id,
        floorNumber: fNum,
        flatNumber: flatNum,
        offsetX,
        offsetZ: southZ,
        widthM: southFlatW,
        depthM: southFlatD,
        heightM: fh,
        orientationZ: -1,
        facing: c === 0 ? 'South-West' : 'South-East',
        unitType: southFlatW >= 10.5 ? '3 BHK' : '2 BHK',
      })
    );
    seq++;
  }

  return {
    floorId: floor.id,
    floorNumber: fNum,
    floorName: floor.name,
    elevationMeters: floor.elevationMeters,
    heightMeters: fh,
    footprintWidthM: fw,
    footprintDepthM: fd,
    corridor: {
      x: 0,
      z: 0,
      widthM: usableW,
      depthM: corridorDepth,
    },
    liftCore: {
      x: -coreWidth * 0.24,
      z: 0,
      widthM: coreWidth * 0.44,
      depthM: Math.min(corridorDepth - 0.15, 2.0),
      cars: 2,
    },
    staircase: {
      x: coreWidth * 0.26,
      z: 0,
      widthM: coreWidth * 0.48,
      depthM: Math.min(corridorDepth - 0.15, 2.1),
      steps: 14,
    },
    commonLobby: {
      x: 0,
      z: 0,
      widthM: coreWidth + 2.8,
      depthM: coreDepth * 0.72,
    },
    flats,
  };
}

function buildFlatInteriorSpec(args: {
  projectId: string;
  floorId: string;
  floorNumber: number;
  flatNumber: string;
  offsetX: number;
  offsetZ: number;
  widthM: number;
  depthM: number;
  heightM: number;
  orientationZ: 1 | -1;
  facing: string;
  unitType: '2 BHK' | '3 BHK';
}): FlatInteriorSpec {
  const {
    projectId,
    floorId,
    floorNumber,
    flatNumber,
    offsetX,
    offsetZ,
    widthM: w,
    depthM: d,
    heightM: h,
    orientationZ,
    facing,
    unitType,
  } = args;

  const flatId = `FLAT-${floorNumber}-${flatNumber}`;
  const hw = w / 2;
  const hd = d / 2;
  const flipZ = (z: number) => (orientationZ === 1 ? z : -z);

  // Room proportions inside the flat footprint (with back = -hd exterior balcony/bedrooms, front = +hd corridor entrance)
  // Normalized so entrance foyer sits on the corridor side.
  const rowSplit = -hd + d * 0.46; // back row 46% depth, front row 54% depth
  const backRowD = d * 0.46;
  const frontRowD = d * 0.54;
  const backZCenter = -hd + backRowD / 2;
  const frontZCenter = rowSplit + frontRowD / 2;

  const leftColW = w * 0.34;
  const midColW = w * 0.28;
  const rightColW = w * 0.38;

  const balcW = Math.max(1.3, w * 0.14);
  const livingW = w - leftColW - balcW;

  const rooms: FlatRoomDef[] = [
    // Back row: Bedroom 1, Toilet 1, Bedroom 2 (or study/balcony corner)
    {
      id: `${flatId}-RM-BED1`,
      name: 'Bedroom 1',
      kind: 'bedroom',
      x: -hw + leftColW / 2,
      z: flipZ(backZCenter),
      widthM: leftColW - 0.12,
      depthM: backRowD - 0.12,
      floorColor: '#DCCAB0',
      accentColor: '#9C8A70',
    },
    {
      id: `${flatId}-RM-TOI1`,
      name: 'Toilet 1',
      kind: 'bathroom',
      x: -hw + leftColW + (midColW * 0.55) / 2,
      z: flipZ(backZCenter),
      widthM: midColW * 0.55 - 0.12,
      depthM: backRowD - 0.12,
      floorColor: '#CBD8DF',
      accentColor: '#5B8AA1',
    },
    {
      id: `${flatId}-RM-BED2`,
      name: unitType === '3 BHK' ? 'Bedroom 2' : 'Guest / Study',
      kind: 'bedroom',
      x: -hw + leftColW + midColW * 0.55 + (w - leftColW - midColW * 0.55 - balcW) / 2,
      z: flipZ(backZCenter),
      widthM: w - leftColW - midColW * 0.55 - balcW - 0.12,
      depthM: backRowD - 0.12,
      floorColor: '#D6C6AE',
      accentColor: '#8B7B65',
    },
    {
      id: `${flatId}-RM-BALC`,
      name: 'Balcony',
      kind: 'balcony',
      x: hw - balcW / 2,
      z: flipZ(backZCenter),
      widthM: balcW - 0.1,
      depthM: backRowD - 0.12,
      floorColor: '#AEBEA5',
      accentColor: '#56784D',
    },
    // Front row left: Master Bedroom + attached Toilet 2
    {
      id: `${flatId}-RM-TOI2`,
      name: 'Toilet 2',
      kind: 'bathroom',
      x: -hw + leftColW * 0.42 / 2,
      z: flipZ(rowSplit + frontRowD * 0.28),
      widthM: leftColW * 0.42 - 0.1,
      depthM: frontRowD * 0.56 - 0.1,
      floorColor: '#CBD8DF',
      accentColor: '#5B8AA1',
    },
    {
      id: `${flatId}-RM-MBED`,
      name: 'Master Bedroom',
      kind: 'master_bedroom',
      x: -hw + leftColW * 0.71,
      z: flipZ(frontZCenter),
      widthM: leftColW * 0.58 - 0.1,
      depthM: frontRowD - 0.12,
      floorColor: '#E3D3BA',
      accentColor: '#927B58',
    },
    // Center: Dining + Living
    {
      id: `${flatId}-RM-DIN`,
      name: 'Dining Room',
      kind: 'dining',
      x: -hw + leftColW + livingW * 0.34,
      z: flipZ(rowSplit + frontRowD * 0.32),
      widthM: livingW * 0.68 - 0.12,
      depthM: frontRowD * 0.62 - 0.12,
      floorColor: '#EFE4D2',
      accentColor: '#B99A65',
    },
    {
      id: `${flatId}-RM-LIV`,
      name: 'Living Room',
      kind: 'living',
      x: -hw + leftColW + livingW * 0.68 + (w - leftColW - livingW * 0.68 - balcW * 0.75) / 2,
      z: flipZ(rowSplit + frontRowD * 0.35),
      widthM: w - leftColW - livingW * 0.68 - balcW * 0.75 - 0.1,
      depthM: frontRowD * 0.68 - 0.1,
      floorColor: '#F2E9DA',
      accentColor: '#B99A65',
    },
    // Front right: Kitchen + Entrance Foyer
    {
      id: `${flatId}-RM-KIT`,
      name: 'Kitchen',
      kind: 'kitchen',
      x: -hw + leftColW + (rightColW * 0.72) / 2 + 0.3,
      z: flipZ(hd - frontRowD * 0.22),
      widthM: Math.max(2.1, rightColW * 0.72),
      depthM: frontRowD * 0.44 - 0.12,
      floorColor: '#DDD8CE',
      accentColor: '#69726E',
    },
    {
      id: `${flatId}-RM-FOY`,
      name: 'Foyer',
      kind: 'foyer',
      x: hw - Math.max(1.4, balcW * 0.95) / 2,
      z: flipZ(hd - frontRowD * 0.22),
      widthM: Math.max(1.4, balcW * 0.95) - 0.12,
      depthM: frontRowD * 0.44 - 0.12,
      floorColor: '#EAE0CE',
      accentColor: '#B99A65',
    },
  ];

  // Fix exact non-overlapping Master Bedroom width so it covers full front-left below Toilet 2 cleanly
  const masterRoom = rooms.find((r) => r.kind === 'master_bedroom');
  if (masterRoom) {
    masterRoom.x = -hw + leftColW * 0.5 + 0.35;
    masterRoom.z = flipZ(frontZCenter + frontRowD * 0.15);
    masterRoom.widthM = leftColW - 0.15;
    masterRoom.depthM = frontRowD * 0.68 - 0.12;
  }

  // Structural & Internal Partition Walls
  const wallH = Math.min(2.85, h - 0.2);
  const extT = 0.22;
  const intT = 0.12;
  const xL = -hw;
  const xR = hw;
  const zB = flipZ(-hd);
  const zF = flipZ(hd);
  const zMid = flipZ(rowSplit);
  const xBed = -hw + leftColW;
  const xToi = -hw + leftColW + midColW * 0.55;
  const xBalc = hw - balcW;
  const xKit = -hw + leftColW + rightColW * 0.85;

  const walls: FlatWallSegment[] = [
    // Perimeter walls
    { id: `${flatId}-W-EXT-B`, x1: xL, z1: zB, x2: xR, z2: zB, thicknessM: extT, heightM: wallH, isExterior: true, label: 'Exterior Rear Wall' },
    { id: `${flatId}-W-EXT-F`, x1: xL, z1: zF, x2: xR, z2: zF, thicknessM: extT, heightM: wallH, isExterior: true, label: 'Corridor Front Wall' },
    { id: `${flatId}-W-EXT-L`, x1: xL, z1: zB, x2: xL, z2: zF, thicknessM: extT, heightM: wallH, isExterior: true, label: 'West Party Wall' },
    { id: `${flatId}-W-EXT-R`, x1: xR, z1: zB, x2: xR, z2: zF, thicknessM: extT, heightM: wallH, isExterior: true, label: 'East Wall' },
    // Horizontal divider between back & front row (with passage gap for living/dining access)
    { id: `${flatId}-W-INT-MID1`, x1: xL, z1: zMid, x2: xBed - 0.55, z2: zMid, thicknessM: intT, heightM: wallH, isExterior: false, label: 'Bedroom 1 Partition' },
    { id: `${flatId}-W-INT-MID2`, x1: xBed + 0.35, z1: zMid, x2: xToi + 0.4, z2: zMid, thicknessM: intT, heightM: wallH, isExterior: false, label: 'Toilet 1 Partition' },
    { id: `${flatId}-W-INT-MID3`, x1: xToi + 1.25, z1: zMid, x2: xBalc, z2: zMid, thicknessM: intT, heightM: wallH, isExterior: false, label: 'Bedroom 2 Partition' },
    // Vertical back-row partitions
    { id: `${flatId}-W-INT-B1`, x1: xBed, z1: zB, x2: xBed, z2: zMid, thicknessM: intT, heightM: wallH, isExterior: false, label: 'Bed 1 / Toilet 1 Wall' },
    { id: `${flatId}-W-INT-B2`, x1: xToi, z1: zB, x2: xToi, z2: zMid, thicknessM: intT, heightM: wallH, isExterior: false, label: 'Toilet 1 / Bed 2 Wall' },
    { id: `${flatId}-W-INT-B3`, x1: xBalc, z1: zB, x2: xBalc, z2: zMid, thicknessM: intT, heightM: wallH, isExterior: false, label: 'Balcony Partition' },
    // Master bedroom & kitchen partitions
    { id: `${flatId}-W-INT-MB`, x1: xBed, z1: flipZ(rowSplit + frontRowD * 0.45), x2: xBed, z2: zF, thicknessM: intT, heightM: wallH, isExterior: false, label: 'Master Bedroom Wall' },
    { id: `${flatId}-W-INT-KIT`, x1: xKit, z1: flipZ(hd - frontRowD * 0.44), x2: xKit, z2: zF, thicknessM: intT, heightM: wallH, isExterior: false, label: 'Kitchen / Foyer Wall' },
  ];

  // Doors & Windows
  const openings: FlatOpeningDef[] = [
    {
      id: `${flatId}-DR-MAIN`,
      kind: 'door',
      x: hw - balcW * 0.5,
      z: zF,
      widthM: 1.0,
      heightM: 2.15,
      rotationY: 0,
      sillY: 0,
      label: 'Main Entrance Door',
    },
    {
      id: `${flatId}-DR-BED1`,
      kind: 'door',
      x: xBed - 0.1,
      z: zMid,
      widthM: 0.9,
      heightM: 2.1,
      rotationY: 0,
      sillY: 0,
      label: 'Bedroom 1 Door',
    },
    {
      id: `${flatId}-DR-BED2`,
      kind: 'door',
      x: xToi + 0.85,
      z: zMid,
      widthM: 0.9,
      heightM: 2.1,
      rotationY: 0,
      sillY: 0,
      label: 'Bedroom 2 Door',
    },
    {
      id: `${flatId}-DR-MBED`,
      kind: 'door',
      x: xBed,
      z: flipZ(rowSplit + frontRowD * 0.25),
      widthM: 0.9,
      heightM: 2.1,
      rotationY: Math.PI / 2,
      sillY: 0,
      label: 'Master Bedroom Door',
    },
    {
      id: `${flatId}-SL-BALC`,
      kind: 'sliding_door',
      x: xBalc,
      z: flipZ(backZCenter),
      widthM: Math.min(2.2, backRowD * 0.55),
      heightM: 2.15,
      rotationY: Math.PI / 2,
      sillY: 0,
      label: 'Balcony Sliding Glass Door',
    },
    {
      id: `${flatId}-WN-BED1`,
      kind: 'window',
      x: -hw + leftColW * 0.5,
      z: zB,
      widthM: 1.5,
      heightM: 1.25,
      rotationY: 0,
      sillY: 0.95,
      label: 'Bedroom 1 Window',
    },
    {
      id: `${flatId}-WN-BED2`,
      kind: 'window',
      x: -hw + leftColW + midColW * 0.55 + (w - leftColW - midColW * 0.55 - balcW) * 0.5,
      z: zB,
      widthM: 1.5,
      heightM: 1.25,
      rotationY: 0,
      sillY: 0.95,
      label: 'Bedroom 2 Window',
    },
    {
      id: `${flatId}-WN-MBED`,
      kind: 'window',
      x: xL,
      z: flipZ(frontZCenter + frontRowD * 0.15),
      widthM: 1.4,
      heightM: 1.25,
      rotationY: Math.PI / 2,
      sillY: 0.95,
      label: 'Master Bedroom Window',
    },
  ];

  // Independent baseline MEPEA components uniquely keyed to THIS flat
  const baseComponents: FlatMEPEAComponent[] = [];
  const mkId = (layer: MEPEALayerKey, code: string) => `${layer}-F${flatNumber}-${code}`;

  const pushComp = (c: Omit<FlatMEPEAComponent, 'id' | 'projectId' | 'floorId' | 'floorNumber' | 'flatId' | 'flatNumber' | 'source'> & { code: string }) => {
    const { code, ...rest } = c;
    baseComponents.push({
      id: mkId(rest.layer, code),
      projectId,
      floorId,
      floorNumber,
      flatId,
      flatNumber,
      source: 'Baseline-BIM',
      ...rest,
    });
  };

  // --- A: Architectural components (rooms/doors/windows represented cleanly for inspection & BOQ) ---
  pushComp({
    code: 'WALL-EXT',
    layer: 'A',
    kind: 'wall_group',
    name: 'AAC Block External Walls (200mm)',
    room: 'Perimeter',
    x: 0,
    y: wallH / 2,
    z: zB,
    widthM: w,
    depthM: extT,
    heightM: wallH,
    material: 'AAC Block 200mm + Plaster',
    spec: 'M20 lintel band, weather-shield exterior finish',
    boqCode: 'A-101',
    qty: Math.round((w * 2 + d * 2) * wallH),
    unit: 'sq.m',
    unitRateInr: 1380,
  });
  pushComp({
    code: 'FLR-TILE',
    layer: 'A',
    kind: 'flooring',
    name: 'Vitrified Flooring Tiles (800×800mm)',
    room: 'Living / Bedrooms',
    x: 0,
    y: 0.03,
    z: 0,
    widthM: w - 0.3,
    depthM: d - 0.3,
    heightM: 0.04,
    material: 'Double-Charge Vitrified Tile',
    spec: 'IS 15622 compliant, epoxy grout joints',
    boqCode: 'A-204',
    qty: Math.round(w * d * 0.88),
    unit: 'sq.m',
    unitRateInr: 1650,
  });
  pushComp({
    code: 'DOOR-SET',
    layer: 'A',
    kind: 'door',
    name: 'Main & Flush Doors w/ Hardware',
    room: 'Foyer / Rooms',
    x: hw - balcW * 0.5,
    y: 1.05,
    z: zF,
    widthM: 1.0,
    depthM: 0.14,
    heightM: 2.15,
    material: 'Teak Veneer Fire-Rated Main + Laminated Internal',
    spec: 'Mortise locks, SS 304 hinges, rubber gaskets',
    boqCode: 'A-301',
    qty: 5,
    unit: 'Nos',
    unitRateInr: 14500,
  });

  // --- E: Electrical ---
  pushComp({
    code: 'MDB',
    layer: 'E',
    kind: 'mdb',
    name: 'MDB / 12-Way TPN Distribution Board',
    room: 'Foyer',
    x: hw - balcW * 0.95,
    y: 1.55,
    z: flipZ(hd - 0.28),
    widthM: 0.42,
    depthM: 0.16,
    heightM: 0.56,
    material: 'CRCA Powder-Coated Enclosure',
    spec: '40A RCCB 30mA + MCB feeders (Lighting, AC, Kitchen, Power)',
    boqCode: 'E-101',
    qty: 1,
    unit: 'Set',
    unitRateInr: 12800,
  });

  const lightSpots: Array<{ code: string; room: string; x: number; z: number }> = [
    { code: 'LED01', room: 'Living Room', x: 0.8, z: flipZ(rowSplit + frontRowD * 0.25) },
    { code: 'LED02', room: 'Dining Room', x: -0.4, z: flipZ(rowSplit + frontRowD * 0.25) },
    { code: 'LED03', room: 'Bedroom 1', x: -hw + leftColW * 0.5, z: flipZ(backZCenter) },
    { code: 'LED04', room: 'Bedroom 2', x: xToi + 1.4, z: flipZ(backZCenter) },
    { code: 'LED05', room: 'Master Bedroom', x: -hw + leftColW * 0.5, z: flipZ(frontZCenter + frontRowD * 0.15) },
    { code: 'LED06', room: 'Kitchen', x: -hw + leftColW + rightColW * 0.42, z: flipZ(hd - frontRowD * 0.22) },
  ];
  lightSpots.forEach((lt) => {
    pushComp({
      code: lt.code,
      layer: 'E',
      kind: 'led_light',
      name: '15W Recessed LED Downlight',
      room: lt.room,
      x: lt.x,
      y: wallH - 0.08,
      z: lt.z,
      widthM: 0.26,
      depthM: 0.26,
      heightM: 0.07,
      material: 'Die-Cast Aluminium + Diffuser',
      spec: '15W 4000K Neutral White, 1500 lm, IP20',
      boqCode: 'E-201',
      qty: 2,
      unit: 'Nos',
      unitRateInr: 680,
    });
  });

  const fanSpots: Array<{ code: string; room: string; x: number; z: number }> = [
    { code: 'FAN01', room: 'Living Room', x: 0.2, z: flipZ(rowSplit + frontRowD * 0.34) },
    { code: 'FAN02', room: 'Bedroom 1', x: -hw + leftColW * 0.5, z: flipZ(backZCenter + 0.35) },
    { code: 'FAN03', room: 'Bedroom 2', x: xToi + 1.45, z: flipZ(backZCenter + 0.35) },
    { code: 'FAN04', room: 'Master Bedroom', x: -hw + leftColW * 0.5, z: flipZ(frontZCenter + 0.6) },
  ];
  fanSpots.forEach((fn) => {
    pushComp({
      code: fn.code,
      layer: 'E',
      kind: 'ceiling_fan',
      name: 'BLDC Energy-Saving Ceiling Fan (1200mm)',
      room: fn.room,
      x: fn.x,
      y: wallH - 0.36,
      z: fn.z,
      widthM: 1.15,
      depthM: 1.15,
      heightM: 0.34,
      material: 'Powder-Coated Aluminium Blades',
      spec: '28W BLDC Motor, 230V 50Hz, RF Remote',
      boqCode: 'E-210',
      qty: 1,
      unit: 'Nos',
      unitRateInr: 3250,
    });
  });

  // Electrical Conduit Run (MDB -> Living -> Bedrooms -> Kitchen)
  pushComp({
    code: 'CND01',
    layer: 'E',
    kind: 'conduit',
    name: 'FRLS Concealed PVC Conduit & Wiring',
    room: 'All Rooms',
    x: 0,
    y: wallH - 0.14,
    z: 0,
    widthM: 0.05,
    depthM: 0.05,
    heightM: 0.05,
    material: '25mm HMS PVC + 1.5/2.5 sq.mm FRLS Copper',
    spec: 'IS 9537 / IS 694 concealed slab drop wiring',
    boqCode: 'E-305',
    qty: Math.round((w + d) * 6.5),
    unit: 'm',
    unitRateInr: 220,
    pathPoints: [
      { x: hw - balcW * 0.95, y: 1.65, z: flipZ(hd - 0.28) },
      { x: hw - balcW * 0.95, y: wallH - 0.12, z: flipZ(hd - 0.28) },
      { x: 0.2, y: wallH - 0.12, z: flipZ(rowSplit + frontRowD * 0.34) },
      { x: -hw + leftColW * 0.5, y: wallH - 0.12, z: flipZ(backZCenter) },
      { x: xToi + 1.45, y: wallH - 0.12, z: flipZ(backZCenter) },
    ],
  });
  pushComp({
    code: 'CND02',
    layer: 'E',
    kind: 'conduit',
    name: 'Power Socket & AC Dedicated Feeder Conduit',
    room: 'Kitchen / Master Bed',
    x: 0,
    y: wallH - 0.18,
    z: 0,
    widthM: 0.05,
    depthM: 0.05,
    heightM: 0.05,
    material: '4.0 sq.mm FRLS Copper + 16A Modular Sockets',
    spec: 'Dedicated AC & Kitchen Hob/Geyser radial lines',
    boqCode: 'E-308',
    qty: Math.round((w + d) * 3.2),
    unit: 'm',
    unitRateInr: 310,
    pathPoints: [
      { x: hw - balcW * 0.95, y: wallH - 0.18, z: flipZ(hd - 0.28) },
      { x: -hw + leftColW + rightColW * 0.42, y: wallH - 0.18, z: flipZ(hd - frontRowD * 0.22) },
      { x: -hw + leftColW * 0.5, y: wallH - 0.18, z: flipZ(frontZCenter + 0.6) },
    ],
  });

  // --- M: Mechanical / HVAC ---
  const acSpots: Array<{ code: string; room: string; x: number; z: number; rot: number; tr: string }> = [
    { code: 'AC01', room: 'Living Room', x: hw - balcW - 0.5, z: flipZ(rowSplit + 0.18), rot: 0, tr: '2.0 TR Inverter Split' },
    { code: 'AC02', room: 'Bedroom 1', x: -hw + 0.22, z: flipZ(backZCenter), rot: Math.PI / 2, tr: '1.5 TR Inverter Split' },
    { code: 'AC03', room: 'Master Bedroom', x: -hw + 0.22, z: flipZ(frontZCenter + 0.6), rot: Math.PI / 2, tr: '1.5 TR Inverter Split' },
  ];
  acSpots.forEach((ac) => {
    pushComp({
      code: ac.code,
      layer: 'M',
      kind: 'ac_split',
      name: `Split AC Indoor Unit (${ac.tr})`,
      room: ac.room,
      x: ac.x,
      y: 2.35,
      z: ac.z,
      widthM: 0.98,
      depthM: 0.24,
      heightM: 0.31,
      rotationY: ac.rot,
      material: 'ABS Antimicrobial Casing, Copper Coil',
      spec: `${ac.tr}, 5-Star BEE, R32 Eco Refrigerant`,
      boqCode: 'M-101',
      qty: 1,
      unit: 'Nos',
      unitRateInr: ac.tr.startsWith('2.0') ? 54000 : 42000,
    });
  });

  pushComp({
    code: 'DUCT01',
    layer: 'M',
    kind: 'duct',
    name: 'GI Supply / Fresh Air Ductwork',
    room: 'Living / Corridor Drop',
    x: 0,
    y: wallH - 0.26,
    z: flipZ(rowSplit + 0.55),
    widthM: 0.34,
    depthM: 0.2,
    heightM: 0.2,
    material: '24G Galvanized Iron w/ Nitrile Insulation',
    spec: 'Fresh-air & exhaust distribution header',
    boqCode: 'M-204',
    qty: Math.round(w * 1.4),
    unit: 'm',
    unitRateInr: 1650,
    pathPoints: [
      { x: hw - balcW - 0.3, y: wallH - 0.24, z: flipZ(rowSplit + 0.2) },
      { x: 0, y: wallH - 0.24, z: flipZ(rowSplit + 0.55) },
      { x: -hw + leftColW * 0.55, y: wallH - 0.24, z: flipZ(backZCenter) },
    ],
  });
  pushComp({
    code: 'EXH01',
    layer: 'M',
    kind: 'exhaust',
    name: 'Toilet & Kitchen Exhaust Fans',
    room: 'Toilet 1 / Kitchen',
    x: -hw + leftColW + midColW * 0.28,
    y: 2.38,
    z: flipZ(-hd + 0.22),
    widthM: 0.28,
    depthM: 0.12,
    heightM: 0.28,
    material: 'Low-Noise Inline ABS Exhaust',
    spec: '150mm Sweep, 260 CMH, Backdraft Damper',
    boqCode: 'M-302',
    qty: 3,
    unit: 'Nos',
    unitRateInr: 3600,
  });

  // --- P: Plumbing ---
  pushComp({
    code: 'CW01',
    layer: 'P',
    kind: 'pipe_cw',
    subtype: 'cw',
    name: 'Cold Water (CW) CPVC Supply Header',
    room: 'Toilets / Kitchen',
    x: 0,
    y: 0.42,
    z: 0,
    widthM: 0.05,
    depthM: 0.05,
    heightM: 0.05,
    material: '25mm SDR-11 CPVC Pipe (Blue)',
    spec: 'Hydro-tested at 10 bar for 2 hrs',
    boqCode: 'P-101',
    qty: Math.round((w + d) * 1.4),
    unit: 'm',
    unitRateInr: 460,
    pathPoints: [
      { x: -hw + leftColW + midColW * 0.28, y: 0.35, z: flipZ(-hd + 0.25) },
      { x: -hw + leftColW + midColW * 0.28, y: 0.35, z: flipZ(rowSplit - 0.25) },
      { x: -hw + leftColW * 0.25, y: 0.35, z: flipZ(rowSplit + 0.5) },
      { x: -hw + leftColW + rightColW * 0.42, y: 0.35, z: flipZ(hd - 0.35) },
    ],
  });
  pushComp({
    code: 'HW01',
    layer: 'P',
    kind: 'pipe_hw',
    subtype: 'hw',
    name: 'Hot Water (HW) Insulated CPVC Line',
    room: 'Toilets / Kitchen',
    x: 0,
    y: 0.58,
    z: 0,
    widthM: 0.045,
    depthM: 0.045,
    heightM: 0.045,
    material: '20mm CPVC + Closed-Cell Insulation (Red)',
    spec: 'Solar / geyser manifold loop up to 82°C',
    boqCode: 'P-102',
    qty: Math.round(d * 1.5),
    unit: 'm',
    unitRateInr: 580,
    pathPoints: [
      { x: -hw + leftColW + midColW * 0.34, y: 0.55, z: flipZ(-hd + 0.25) },
      { x: -hw + leftColW + midColW * 0.34, y: 0.55, z: flipZ(rowSplit - 0.2) },
      { x: -hw + leftColW * 0.32, y: 0.55, z: flipZ(rowSplit + 0.5) },
    ],
  });
  pushComp({
    code: 'DR01',
    layer: 'P',
    kind: 'pipe_drain',
    subtype: 'drain',
    name: 'SWR Drainage & Soil Pipe Network',
    room: 'Toilets / Kitchen',
    x: 0,
    y: 0.16,
    z: 0,
    widthM: 0.09,
    depthM: 0.09,
    heightM: 0.09,
    material: '110mm / 75mm uPVC SWR Pipe (Grey/Green)',
    spec: '1:60 gradient to vertical PHE shaft',
    boqCode: 'P-201',
    qty: Math.round((w + d) * 0.9),
    unit: 'm',
    unitRateInr: 640,
    pathPoints: [
      { x: -hw + leftColW + midColW * 0.16, y: 0.14, z: flipZ(-hd + 0.28) },
      { x: -hw + leftColW + midColW * 0.16, y: 0.14, z: flipZ(rowSplit - 0.3) },
      { x: -hw + leftColW * 0.18, y: 0.14, z: flipZ(rowSplit + 0.55) },
    ],
  });
  pushComp({
    code: 'FS01',
    layer: 'P',
    kind: 'pipe_fire',
    subtype: 'fire',
    name: 'Fire Sprinkler Header & Pendant Heads',
    room: 'Foyer / Living',
    x: 0,
    y: wallH - 0.1,
    z: 0,
    widthM: 0.055,
    depthM: 0.055,
    heightM: 0.055,
    material: 'MS C-Class Pipe (IS 1239) Painted Red/Orange',
    spec: '68°C quartzoid bulb pendent sprinklers',
    boqCode: 'P-301',
    qty: Math.round(w * 0.95),
    unit: 'm',
    unitRateInr: 920,
    pathPoints: [
      { x: hw - balcW * 0.5, y: wallH - 0.1, z: flipZ(hd - 0.22) },
      { x: 0.6, y: wallH - 0.1, z: flipZ(rowSplit + frontRowD * 0.3) },
      { x: -0.9, y: wallH - 0.1, z: flipZ(rowSplit + frontRowD * 0.3) },
    ],
  });
  pushComp({
    code: 'SAN01',
    layer: 'P',
    kind: 'wc',
    name: 'Wall-Hung WC & Wash Basin Sanitary Set',
    room: 'Toilet 1 & 2',
    x: -hw + leftColW + midColW * 0.28,
    y: 0.35,
    z: flipZ(-hd + 0.65),
    widthM: 0.45,
    depthM: 0.65,
    heightM: 0.55,
    material: 'Vitreous China Ceramic + Concealed Cistern',
    spec: 'Dual flush 3/6L, soft-close seat, CP brass mixers',
    boqCode: 'P-401',
    qty: 2,
    unit: 'Sets',
    unitRateInr: 18500,
  });

  // --- E2: Electronics & Fire Safety ---
  pushComp({
    code: 'WIFI01',
    layer: 'E2',
    kind: 'wifi_ap',
    name: 'Ceiling-Mount Wi-Fi 6 Access Point',
    room: 'Living / Dining',
    x: 0.1,
    y: wallH - 0.09,
    z: flipZ(rowSplit + frontRowD * 0.2),
    widthM: 0.24,
    depthM: 0.24,
    heightM: 0.06,
    material: 'Polycarbonate PoE Enclosure',
    spec: 'Dual-Band AX3000, Cat6A backhaul to ELV rack',
    boqCode: 'S-101',
    qty: 1,
    unit: 'Nos',
    unitRateInr: 5200,
  });
  pushComp({
    code: 'SMK01',
    layer: 'E2',
    kind: 'smoke_detector',
    name: 'Addressable Photoelectric Smoke Detector',
    room: 'Living / Dining',
    x: -0.6,
    y: wallH - 0.09,
    z: flipZ(rowSplit + frontRowD * 0.38),
    widthM: 0.18,
    depthM: 0.18,
    heightM: 0.07,
    material: 'UL/EN54 Flame-Retardant Housing',
    spec: 'NBC Part 4 compliant, looped to Fire Alarm Panel',
    boqCode: 'S-201',
    qty: 3,
    unit: 'Nos',
    unitRateInr: 1450,
  });
  pushComp({
    code: 'SMK02',
    layer: 'E2',
    kind: 'smoke_detector',
    name: 'Heat Detector (Kitchen)',
    room: 'Kitchen',
    x: -hw + leftColW + rightColW * 0.42,
    y: wallH - 0.09,
    z: flipZ(hd - frontRowD * 0.22),
    widthM: 0.18,
    depthM: 0.18,
    heightM: 0.07,
    material: 'Rate-of-Rise Thermal Sensor',
    spec: '57°C fixed alarm threshold for kitchen grease safety',
    boqCode: 'S-202',
    qty: 1,
    unit: 'Nos',
    unitRateInr: 1550,
  });
  pushComp({
    code: 'CCTV01',
    layer: 'E2',
    kind: 'cctv',
    name: '4MP Dome IP CCTV Camera w/ Night Vision',
    room: 'Foyer / Entrance',
    x: hw - balcW * 0.45,
    y: wallH - 0.22,
    z: flipZ(hd - 0.48),
    widthM: 0.18,
    depthM: 0.18,
    heightM: 0.18,
    rotationY: orientationZ === 1 ? Math.PI : 0,
    material: 'IP66 IK10 Vandal Dome',
    spec: '4MP H.265+, 30m IR, PoE NVR Integrated',
    boqCode: 'S-301',
    qty: 1,
    unit: 'Nos',
    unitRateInr: 4800,
  });
  pushComp({
    code: 'EXT01',
    layer: 'E2',
    kind: 'extinguisher',
    name: 'ABC Dry Powder Fire Extinguisher (4 kg)',
    room: 'Foyer',
    x: hw - balcW * 0.9,
    y: 0.42,
    z: flipZ(hd - 0.4),
    widthM: 0.18,
    depthM: 0.18,
    heightM: 0.56,
    material: 'IS 15683 Steel Cylinder (Red)',
    spec: 'Wall bracket mounted at main entrance foyer',
    boqCode: 'S-401',
    qty: 1,
    unit: 'Nos',
    unitRateInr: 2600,
  });
  pushComp({
    code: 'EXIT01',
    layer: 'E2',
    kind: 'exit_sign',
    name: 'LED Illuminated Emergency Exit Sign',
    room: 'Main Door / Foyer',
    x: hw - balcW * 0.5,
    y: 2.38,
    z: flipZ(hd - 0.16),
    widthM: 0.44,
    depthM: 0.08,
    heightM: 0.2,
    material: 'Acrylic Backlit + 3-Hr NiCd Battery',
    spec: 'NBC Part 4 auto-backup egress signage',
    boqCode: 'S-405',
    qty: 1,
    unit: 'Nos',
    unitRateInr: 1850,
  });

  const carpetAreaSqM = Number((w * d * 0.84).toFixed(1));
  const builtUpAreaSqM = Number((w * d).toFixed(1));

  return {
    id: flatId,
    flatNumber,
    unitType,
    facing,
    carpetAreaSqM,
    builtUpAreaSqM,
    offsetX,
    offsetZ,
    widthM: w,
    depthM: d,
    heightM: h,
    orientationZ,
    rooms,
    walls,
    openings,
    components: baseComponents,
  };
}

/**
 * Merges a flat's baseline BIM components with ONLY the AI-generated components
 * from uploaded drawings strictly associated with that exact (floorId, flatId).
 */
export function getFlatMergedComponents(
  flat: FlatInteriorSpec,
  floorId: string,
  allDrawings: FlatDrawingRecord[]
): FlatMEPEAComponent[] {
  const flatDrawings = allDrawings.filter(
    (d) => d.floorId === floorId && d.flatId === flat.id
  );
  const aiComponents: FlatMEPEAComponent[] = [];

  for (const drw of flatDrawings) {
    for (const c of drw.components || []) {
      const localX = (c.xPct - 0.5) * (flat.widthM - 0.4);
      const localZ = (c.zPct - 0.5) * (flat.depthM - 0.4);
      aiComponents.push({
        id: c.id,
        projectId: drw.projectId,
        floorId: drw.floorId,
        floorNumber: drw.floorNumber,
        flatId: drw.flatId,
        flatNumber: drw.flatNumber,
        layer: c.layer,
        kind: c.kind,
        subtype: c.subtype,
        name: c.name,
        room: c.room,
        x: localX,
        y: c.yMeters,
        z: localZ,
        widthM: c.widthM,
        depthM: c.depthM,
        heightM: c.heightM,
        material: c.material,
        spec: c.spec,
        boqCode: c.boqCode,
        qty: c.qty,
        unit: c.unit,
        unitRateInr: c.unitRateInr,
        pathPoints: c.pathPoints?.map((p) => ({
          x: (p.xPct - 0.5) * (flat.widthM - 0.4),
          y: p.yMeters,
          z: (p.zPct - 0.5) * (flat.depthM - 0.4),
        })),
        source: 'AI-Drawing',
        drawingId: drw.id,
      });
    }
  }

  return [...flat.components, ...aiComponents];
}

export function getComponentStatus(
  componentStatuses: Record<string, FlatComponentStatusEntry>,
  floorId: string,
  flatId: string,
  componentId: string
): MEPEAComponentStatus {
  return componentStatuses[`${floorId}::${flatId}::${componentId}`]?.status || 'Pending';
}

export function computeBOQForComponents(
  components: FlatMEPEAComponent[],
  componentStatuses: Record<string, FlatComponentStatusEntry>,
  layerFilter: MEPEALayerKey | 'ALL'
): { lines: FlatBOQLineItem[]; totalInr: number; installedInr: number } {
  const grouped = new Map<string, FlatBOQLineItem>();
  for (const c of components) {
    if (layerFilter !== 'ALL' && c.layer !== layerFilter) continue;
    const key = `${c.layer}|${c.boqCode}|${c.name}|${c.unit}|${c.unitRateInr}`;
    const st = getComponentStatus(componentStatuses, c.floorId, c.flatId, c.id);
    const installedDelta = st === 'Installed' ? c.qty : st === 'In Progress' ? Math.round(c.qty * 0.5) : 0;
    const existing = grouped.get(key);
    if (existing) {
      existing.qty += c.qty;
      existing.totalInr = existing.qty * existing.unitRateInr;
      existing.installedQty += installedDelta;
      if (existing.source !== c.source) existing.source = 'Mixed';
    } else {
      grouped.set(key, {
        key,
        boqCode: c.boqCode,
        layer: c.layer,
        name: c.name,
        unit: c.unit,
        qty: c.qty,
        unitRateInr: c.unitRateInr,
        totalInr: c.qty * c.unitRateInr,
        installedQty: installedDelta,
        source: c.source,
      });
    }
  }
  const lines = Array.from(grouped.values()).sort((a, b) =>
    a.layer.localeCompare(b.layer) || a.boqCode.localeCompare(b.boqCode)
  );
  const totalInr = lines.reduce((sum, l) => sum + l.totalInr, 0);
  const installedInr = lines.reduce((sum, l) => sum + l.installedQty * l.unitRateInr, 0);
  return { lines, totalInr, installedInr };
}
