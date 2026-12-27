import { BOQItem, Project, QTOProjectConfig, QTODrawingCheckItem } from '../types/erp';

export interface IndianQSTypeCoeff {
  conc: number; // m3 concrete per sq.m BUA
  rebar: number; // kg rebar per m3 concrete
  form: number; // sq.m formwork per sq.m BUA
  block: number; // sq.m AAC/block masonry per sq.m BUA
  plast: number; // sq.m plaster & paint per sq.m BUA
  floor: number; // sq.m vitrified/stone flooring per sq.m BUA
  open: number; // sq.m facade/windows per sq.m BUA
  openRate: number; // INR per sq.m
  elec: number; // INR per sq.m BUA
  plumb: number; // INR per sq.m BUA
  hvac: number; // INR per sq.m BUA
  fire: number; // INR per sq.m BUA
  ext: number; // external works factor
  steelKgM2: number; // structural steel kg/m2 when Steel Frame selected
}

export const INDIAN_QS_COEFF = {
  gstPct: 18,
  tdsPct: 2,
  sqftPerSqm: 10.7639,
  cityFactor: {
    Mumbai: 1.08,
    'Navi Mumbai': 1.02,
    Gurugram: 1.04,
    'Delhi-NCR': 1.04,
    Bengaluru: 1.03,
    Pune: 1.0,
    Hyderabad: 0.97,
    Chennai: 1.01,
    Ahmedabad: 0.94,
  } as Record<string, number>,
  finishFactor: {
    Economy: 0.8,
    Standard: 1.0,
    Luxury: 1.45,
  } as Record<string, number>,
  type: {
    Villa: {
      conc: 0.38,
      rebar: 105,
      form: 2.6,
      block: 1.25,
      plast: 3.4,
      floor: 0.85,
      open: 0.16,
      openRate: 6800,
      elec: 2450,
      plumb: 1650,
      hvac: 2800,
      fire: 450,
      ext: 1.5,
      steelKgM2: 45,
    },
    Residential: {
      conc: 0.42,
      rebar: 130,
      form: 3.0,
      block: 1.0,
      plast: 3.2,
      floor: 0.88,
      open: 0.2,
      openRate: 7600,
      elec: 2650,
      plumb: 1850,
      hvac: 3200,
      fire: 1150,
      ext: 1.0,
      steelKgM2: 60,
    },
    Commercial: {
      conc: 0.4,
      rebar: 135,
      form: 3.1,
      block: 0.7,
      plast: 2.6,
      floor: 0.9,
      open: 0.3,
      openRate: 13500,
      elec: 4200,
      plumb: 1350,
      hvac: 5800,
      fire: 1450,
      ext: 1.0,
      steelKgM2: 70,
    },
    Industrial: {
      conc: 0.28,
      rebar: 95,
      form: 1.6,
      block: 0.5,
      plast: 1.8,
      floor: 0.95,
      open: 0.06,
      openRate: 4800,
      elec: 2200,
      plumb: 750,
      hvac: 1100,
      fire: 1250,
      ext: 1.2,
      steelKgM2: 48,
    },
    'Mixed-use': {
      conc: 0.42,
      rebar: 130,
      form: 3.0,
      block: 0.85,
      plast: 2.9,
      floor: 0.89,
      open: 0.25,
      openRate: 11200,
      elec: 3500,
      plumb: 1600,
      hvac: 4600,
      fire: 1350,
      ext: 1.0,
      steelKgM2: 65,
    },
  } as Record<'Villa' | 'Residential' | 'Commercial' | 'Industrial' | 'Mixed-use', IndianQSTypeCoeff>,
  rate: {
    excavation: 420, // INR/m3
    dewateringBasement: 1850, // INR/m2 footprint per basement
    dewateringShallow: 320, // INR/m2 footprint
    groundImprove: 650,
    concrete: 8200, // M40/M50 RMC IS 456 INR/m3
    rebar: 74, // Fe 550D CRS TMT IS 1786 INR/kg
    formwork: 620, // Mivan / System Formwork INR/sq.m
    block: 1350, // AAC Block IS 2185 INR/sq.m
    plasterPaint: 560, // Plaster & Acrylic Emulsion INR/sq.m
    flooring: 1850, // Vitrified / Marble Flooring INR/sq.m
    waterproof: 620, // APP / Dr.Fixit Crystalline INR/sq.m
    insulation: 480, // Thermal Under-deck / Roof INR/sq.m
    liftBase: 2200000, // INR 22L per lift core base
    liftPerFloor: 115000, // INR 1.15L per stop
    external: 2800, // Paver, SWD & Compound Wall INR/sq.m
    approvals: 140, // BMC/BBMP/DTCP, CFO Fire NOC, DISCOM, RERA INR/sq.m
    prelimPct: 8, // Preliminaries %
    structSteel: 118, // IS 2062 Structural Steel INR/kg
  },
  basementConcPerM2: 0.55,
  basementRebar: 150,
  basementDepth: 4.5,
};

export const DEFAULT_INDIAN_DRAWING_CHECKLIST: QTODrawingCheckItem[] = [
  { name: 'Architectural Floor Plans & Elevations (DCR / UDCPR Compliant)', checked: true },
  { name: 'Structural Column, Shear Wall & Beam IFC Drawings (IS 456:2000)', checked: true },
  { name: 'Substructure Excavation, Piling & Raft Details (IS 1200 Pt-1)', checked: true },
  { name: 'MEP Schematic Line Diagrams (NBC 2016 Pt-4 & IS 732)', checked: false },
  { name: 'Geotechnical Soil Investigation Report (IS 1892 Borehole Log)', checked: false },
  { name: 'Municipal (BMC / BBMP / DTCP) & Chief Fire Officer (CFO) NOC Drawings', checked: false },
  { name: 'State DISCOM HT Substation NOC & MahaRERA / RERA Carpet Area Specs', checked: false },
];

export const COMMERCIAL_BUILDING_TYPES = [
  'Luxury High-Rise Residential Tower',
  'Ultra-Luxury Waterfront Skyscraper',
  'Grade-A IT Commercial Tower',
  'Twin Residential Club Towers',
  'Mixed-Use Healthcare & Retail Hub',
  'Industrial Logistics / Fabrication Yard',
  'Villa Compound / Low-Rise Township',
];

export function mapProjectTypeToQSKey(
  rawType: string
): 'Villa' | 'Residential' | 'Commercial' | 'Industrial' | 'Mixed-use' {
  const lower = (rawType || '').toLowerCase();
  if (lower.includes('villa') || lower.includes('township')) return 'Villa';
  if (lower.includes('industrial') || lower.includes('warehouse') || lower.includes('yard') || lower.includes('logistics')) {
    return 'Industrial';
  }
  if (lower.includes('mixed') || lower.includes('hospital') || lower.includes('medical') || lower.includes('retail')) {
    return 'Mixed-use';
  }
  if (lower.includes('commercial') || lower.includes('office') || lower.includes('it ')) {
    return 'Commercial';
  }
  return 'Residential';
}

export function resolveIndianCityFactor(locationOrCity: string): { city: string; factor: number } {
  const text = (locationOrCity || '').toLowerCase();
  if (text.includes('navi mumbai') || text.includes('taloja')) return { city: 'Navi Mumbai', factor: 1.02 };
  if (text.includes('mumbai') || text.includes('worli') || text.includes('bandra')) return { city: 'Mumbai', factor: 1.08 };
  if (text.includes('gurugram') || text.includes('gurgaon')) return { city: 'Gurugram', factor: 1.04 };
  if (text.includes('delhi') || text.includes('ncr') || text.includes('noida')) return { city: 'Delhi-NCR', factor: 1.04 };
  if (text.includes('bengaluru') || text.includes('bangalore')) return { city: 'Bengaluru', factor: 1.03 };
  if (text.includes('pune') || text.includes('hinjewadi')) return { city: 'Pune', factor: 1.0 };
  if (text.includes('hyderabad')) return { city: 'Hyderabad', factor: 0.97 };
  if (text.includes('chennai')) return { city: 'Chennai', factor: 1.01 };
  if (text.includes('ahmedabad')) return { city: 'Ahmedabad', factor: 0.94 };
  return { city: 'Mumbai', factor: 1.0 };
}

export function inferProjectFloorsAndBasements(project: Project): { floors: number; basements: number } {
  if (typeof project.floors === 'number' && typeof project.basements === 'number') {
    return { floors: Math.max(1, project.floors), basements: Math.max(0, project.basements) };
  }
  const cfg = project.configuration || '';
  const bMatch = cfg.match(/(\d+)\s*B/i);
  const gMatch = cfg.match(/G\+(\d+)/i);
  const fMatch = cfg.match(/(\d+)\s*Floors/i);
  const basements = project.basements ?? (bMatch ? parseInt(bMatch[1], 10) : cfg.includes('B+') ? 1 : 0);
  const floors =
    project.floors ??
    (fMatch ? parseInt(fMatch[1], 10) : gMatch ? parseInt(gMatch[1], 10) + 1 : 12);
  return { floors: Math.max(1, floors), basements: Math.max(0, basements) };
}

export function buildDefaultQTOConfig(project: Project): QTOProjectConfig {
  const { floors, basements } = inferProjectFloorsAndBasements(project);
  const qsType = mapProjectTypeToQSKey(project.type);
  const { city } = resolveIndianCityFactor(project.city || project.location);
  const finishLevel: 'Economy' | 'Standard' | 'Luxury' =
    project.finishTier ||
    (project.grade === 'Luxury' ? 'Luxury' : project.grade === 'Premium' ? 'Standard' : 'Standard');

  return {
    projectId: project.id,
    name: project.name,
    buildingType: qsType,
    city,
    basements,
    gstPct: 18,
    builtArea: Math.max(100, Math.round(project.buaSqM || project.buaSqFt / INDIAN_QS_COEFF.sqftPerSqm)),
    areaUnit: 'sq.m',
    floors,
    structSystem: qsType === 'Industrial' ? 'Structural Steel' : 'RCC Frame',
    finishLevel,
    contingencyPercent: 5,
    currencySymbol: project.currencySymbol || '₹ ',
    drawings: DEFAULT_INDIAN_DRAWING_CHECKLIST.map((d) => ({ ...d })),
  };
}

export interface GenerateParametricBOQInput {
  projectId: string;
  buildingType: string;
  builtArea: number;
  areaUnit: 'sq.m' | 'sq.ft';
  floors: number;
  basements: number;
  cityOrLocation: string;
  finishLevel: 'Economy' | 'Standard' | 'Luxury';
  structSystem?: 'RCC Frame' | 'Structural Steel' | 'Load Bearing';
}

export function generateIndianParametricBOQ(input: GenerateParametricBOQInput): Omit<BOQItem, 'id'>[] {
  const C = INDIAN_QS_COEFF;
  const R = C.rate;
  const typeKey = mapProjectTypeToQSKey(input.buildingType);
  const t = C.type[typeKey];
  const areaM2 =
    input.areaUnit === 'sq.ft'
      ? Math.max(10, input.builtArea / C.sqftPerSqm)
      : Math.max(10, input.builtArea);
  const floors = Math.max(1, input.floors || 1);
  const bsmt = Math.max(0, input.basements || 0);
  const fin = C.finishFactor[input.finishLevel] || 1.0;
  const { factor: loc } = resolveIndianCityFactor(input.cityOrLocation);
  const structSystem = input.structSystem || 'RCC Frame';

  const footprint = areaM2 / floors;
  const heightFactor = floors >= 30 ? 1.18 : floors >= 20 ? 1.12 : floors >= 10 ? 1.06 : floors >= 5 ? 1.02 : 1.0;
  const sysMult = structSystem === 'Load Bearing' ? 0.65 : structSystem === 'Structural Steel' ? 0.48 : 1.0;
  const concPer = t.conc * heightFactor * sysMult;
  const rebarPer = t.rebar + (floors >= 20 ? 12 : 0);
  const bConc = bsmt * footprint * C.basementConcPerM2;

  const L = (v: number) => Math.round(v * loc);
  const LF = (v: number) => Math.round(v * loc * fin);

  const items: Omit<BOQItem, 'id'>[] = [];
  const pushItem = (
    boqCode: string,
    isCode: string,
    discipline: string,
    category: string,
    description: string,
    unit: string,
    qty: number,
    rate: number,
    drawingRef: string
  ) => {
    const cleanQty = Math.max(1, Math.round(qty));
    items.push({
      projectId: input.projectId,
      boqCode,
      isCode,
      discipline,
      category,
      description,
      unit,
      boqQty: cleanQty,
      executedQty: 0,
      rate,
      actualRate: rate,
      drawingRef,
    });
  };

  pushItem(
    'GEN-101',
    'RERA / NBC 2016',
    'Preliminaries',
    'Preliminaries',
    'Statutory Approvals, BMC / BBMP / DTCP IOD-CC, CFO Fire NOC, DISCOM & Lab Testing Allowance',
    'Lot',
    1,
    L(areaM2 * R.approvals),
    'GEN-01'
  );

  pushItem(
    'CIV-101',
    'IS 1200 Pt-1',
    'Civil & Structural',
    'Earthwork',
    'Site Clearing, Bulk Excavation in Soil / Hard Rock, Shoring & Compaction Backfill',
    'm³',
    footprint * (1.5 + C.basementDepth * bsmt) * 1.15,
    L(R.excavation),
    'STR-01'
  );

  pushItem(
    'CIV-104',
    'IS 9759',
    'Civil & Structural',
    'Earthwork',
    'Well-Point / Sump Dewatering & Ground Stabilization for Substructure Foundation',
    'Lot',
    1,
    L(footprint * (bsmt > 0 ? R.dewateringBasement * bsmt : R.dewateringShallow)),
    'STR-02'
  );

  pushItem(
    'CIV-204',
    'IS 456:2000',
    'Civil & Structural',
    'Concrete Works',
    `M40 / M50 Grade Ready-Mix Concrete (RMC) in Raft, Columns, Shear Walls & Slabs (${structSystem})`,
    'm³',
    areaM2 * concPer + bConc,
    L(R.concrete),
    'STR-05'
  );

  pushItem(
    'CIV-209',
    'IS 1786',
    'Civil & Structural',
    'Steel Structure',
    'Fe 550D CRS TMT Reinforcement Steel — Cut, Bend, Coupler Splice & Tie in Position',
    'Kg',
    areaM2 * concPer * rebarPer + bConc * C.basementRebar,
    Math.round(R.rebar * loc),
    'STR-06'
  );

  if (structSystem === 'Structural Steel') {
    pushItem(
      'STR-215',
      'IS 2062 E350',
      'Civil & Structural',
      'Steel Structure',
      'Fabricated Structural Steel Frame Columns, Trusses & Fire-Retardant Intumescent Coat',
      'Kg',
      areaM2 * t.steelKgM2,
      Math.round(R.structSteel * loc),
      'STR-08'
    );
  }

  pushItem(
    'CIV-302',
    'IS 14687',
    'Civil & Structural',
    'Concrete Works',
    'Mivan Aluminium / Engineered Steel System Formwork to RCC Faces & Soffits',
    'sq.m',
    areaM2 * t.form + bsmt * footprint * 3.5,
    L(R.formwork),
    'STR-07'
  );

  pushItem(
    'MAS-401',
    'IS 2185 Pt-3',
    'Architectural Finishes',
    'Masonry',
    '150/200mm Autoclaved Aerated Concrete (AAC) Block Masonry w/ Polymer Adhesive Mortar',
    'sq.m',
    areaM2 * t.block,
    L(R.block),
    'ARC-02'
  );

  pushItem(
    'FIN-501',
    'IS 1661 / IS 2395',
    'Architectural Finishes',
    'Finishes',
    'Internal Gypsum/Cement Plaster, Putty & External Weather-Shield Acrylic Paint System',
    'sq.m',
    areaM2 * t.plast,
    LF(R.plasterPaint),
    'ARC-03'
  );

  pushItem(
    'FIN-601',
    'IS 1130 / IS 15622',
    'Architectural Finishes',
    'Finishes',
    'Vitrified Tile / Composite Italian Marble Flooring incl. Screed, Adhesive & Skirting',
    'sq.m',
    areaM2 * t.floor,
    LF(R.flooring),
    'ARC-05'
  );

  pushItem(
    'WTP-610',
    'IS 7193',
    'Architectural Finishes',
    'Waterproofing',
    'Crystalline & APP Polymer Membrane Waterproofing to Raft, Retaining Walls, Terrace & Toilets',
    'sq.m',
    footprint + areaM2 * 0.12 + bsmt * footprint * 1.6,
    L(R.waterproof),
    'ARC-06'
  );

  pushItem(
    'FAC-501',
    'IS 1948 / ASTM E330',
    'Architectural Finishes',
    'Openings',
    typeKey === 'Commercial' || typeKey === 'Mixed-use'
      ? 'Unitized Double-Glazed Low-E Glass Curtain Wall Facade & Louvers'
      : 'Powder-Coated Aluminium Double-Glazed Windows, Sliding Doors & MS Railings',
    'sq.m',
    areaM2 * t.open,
    LF(t.openRate),
    'ARC-04'
  );

  pushItem(
    'MEP-701',
    'IS 732 / NBC',
    'MEP Services',
    'MEP',
    'HT/LT Electrical Panels, Busbar Risers, FRLS Cabling, LED Lighting, Earthing & ELV/BMS',
    'Lot',
    1,
    LF(areaM2 * t.elec),
    'MEP-02'
  );

  pushItem(
    'MEP-704',
    'IS 1172 / IS 2065',
    'MEP Services',
    'MEP',
    'Internal Plumbing, UPVC/CPVC Dual Piping, STP / Rainwater Harvesting & Sanitary Fixtures',
    'Lot',
    1,
    LF(areaM2 * t.plumb),
    'MEP-04'
  );

  pushItem(
    'MEP-708',
    'ASHRAE / NBC',
    'MEP Services',
    'MEP',
    'HVAC Chilled-Water / VRF Air-Conditioning Plant, Ductwork & Basement Jet Ventilation',
    'Lot',
    1,
    LF(areaM2 * t.hvac),
    'MEP-12'
  );

  pushItem(
    'FIR-802',
    'NBC 2016 Pt-4',
    'MEP Services',
    'MEP',
    'Automated Sprinkler Grid, Wet Riser Hydrants, Smoke Pressurization & Addressable Fire Alarm',
    'Lot',
    1,
    L(areaM2 * t.fire),
    'MEP-08'
  );

  if (floors >= 4) {
    const liftCount = Math.max(1, Math.round(floors / 8) + 1);
    pushItem(
      'VTR-850',
      'IS 14665',
      'MEP Services',
      'Vertical Transport',
      `Gearless MRL High-Speed Passenger & Fireman Elevators (${liftCount} Cars, G+${floors - 1})`,
      'Nos',
      liftCount,
      L(R.liftBase + floors * R.liftPerFloor),
      'MEP-15'
    );
  }

  pushItem(
    'EXT-901',
    'DSR Sec-16',
    'Misc & External',
    'External Works',
    'Internal Roads, Interlocking Pavers, Compound Wall, Stormwater Drain & Soft Landscaping',
    'sq.m',
    footprint * t.ext,
    L(R.external),
    'EXT-01'
  );

  const directTotal = items.reduce((s, it) => s + it.boqQty * it.rate, 0);
  pushItem(
    'GEN-990',
    'Standard GCC Cl.2',
    'Misc & External',
    'Preliminaries',
    `Site Mobilisation, Preliminaries, Hoarding, Tower Crane & General Overheads (${R.prelimPct}% of Direct Cost)`,
    'Lot',
    1,
    Math.round((directTotal * R.prelimPct) / 100),
    'GEN-02'
  );

  return items;
}
