export type MaterialTaxonomyTree = Record<string, Record<string, string[]>>;

export const INDIAN_MATERIAL_TAXONOMY: MaterialTaxonomyTree = {
  'Civil & Structural': {
    'C-01 Cement (IS 269 / IS 1489)': [
      'OPC 53 Grade Cement (IS 269)',
      'OPC 43 Grade Cement (IS 269)',
      'PPC (Portland Pozzolana Cement IS 1489)',
      'Sulphate Resistant Cement (SRC IS 12330)',
    ],
    'C-02 Concrete (IS 456:2000)': [
      'Ready Mix Concrete M25 Grade',
      'Ready Mix Concrete M40 Grade (Pumpable)',
      'Ready Mix Concrete M50 (SRC Coastal Spec)',
      'Ready Mix Concrete M60 High-Performance Core',
    ],
    'C-05 Reinforcement Steel (IS 1786)': [
      'Fe 550D CRS TMT Rebar 8mm',
      'Fe 550D CRS TMT Rebar 12mm',
      'Fe 550D CRS TMT Rebar 16mm / 20mm',
      'Fe 550D CRS TMT Rebar 25mm / 32mm',
    ],
    'C-15 Masonry Blocks (IS 2185)': [
      'AAC Lightweight Blocks 200mm (Grade 1)',
      'AAC Lightweight Blocks 150mm (Partition)',
      'Solid Concrete Blocks 200mm (M12.5)',
    ],
  },
  'Waterproofing Systems': {
    'WP-01 Basement & Raft Tanking': [
      '4mm Torch-On APP Bituminous Membrane (IS 7193)',
      '4mm SBS Elastomeric Membrane',
      'Crystalline Integral Waterproofing Admixture',
    ],
    'WP-07 Waterstops & Joints': [
      'PVC Ribbed Waterstop 230mm Center Bulb',
      'Hydrophilic Swellable Water Bar',
      'Polysulphide Expansion Joint Sealant',
    ],
    'WP-12 Wet Area Waterproofing': [
      'Two-Part Polymer Cementitious Slurry Coating',
      'PU Elastomeric Liquid Applied Membrane',
    ],
  },
  'Aluminium Formwork (Mivan)': {
    'Formwork Panels (IS 14687)': [
      'Mivan Aluminium Wall Panels (600x2400mm)',
      'Mivan Deck Slab Panels (600x1200mm)',
      'Mivan Kicker & Rocker Profiles',
    ],
    'Formwork Hardware': [
      'High-Tensile Wall Tie Rods (15mm)',
      'PVC Cones & Sleeves (200mm)',
      'Push-Pull Adjustable Props',
      'Pin & Wedge MS Fasteners',
    ],
  },
  'Architectural & Finishes': {
    'Flooring & Stone': [
      'Italian Statuario Marble Slabs 20mm',
      'GVT Vitrified Tiles 800x1600mm (IS 15622)',
      'Anti-Skid Ceramic Balcony Tiles 300x300mm',
    ],
    'False Ceiling Systems': [
      '12.5mm Moisture-Resistant Gypsum Board (IS 2095)',
      'GI Perimeter & T24 Grid Framing',
      'Acoustic Mineral Fibre Ceiling Tiles',
    ],
  },
  'Painting & Coatings': {
    'Internal Paint': [
      'Low-VOC Acrylic Luxury Emulsion Paint',
      'White Cement Polymer Wall Putty & Primer',
    ],
    'External Texture': [
      'Weatherproof Silicone Exterior Texture Coating',
      'Anti-Carbonation Protective Concrete Paint',
    ],
  },
  'Doors, Windows & Glazing': {
    'Doors & Ironmongery': [
      'Fire-Rated Steel Doors (2-Hour NBC Spec)',
      'Flush Veneer Main Entrance Doors (IS 2202)',
      'SS 304 Mortise Locksets & Hydraulic Closers',
    ],
    'Facade & Glazing': [
      'Unitized Low-E Marine Curtain Wall (Schüco)',
      '12mm Toughened Laminated Glass Balustrade',
    ],
  },
  'Plumbing & Water Supply': {
    'Pipes & Fittings': [
      'CPVC Class 1 SDR-11 Pipes 25mm (IS 15778)',
      'UPVC SWR Drainage Pipes 110mm (IS 13592)',
      'PPR Hot/Cold Pressurized Pipes 32mm',
    ],
    'Sanitaryware': [
      'Wall-Hung WC & Concealed Cistern',
      'Thermostatic Basin Mixers & Angle Valves',
    ],
  },
  'Fire Fighting & Protection': {
    'Fire Piping (IS 1239 / NBC)': [
      'Heavy-Class MS C-Class Fire Pipe 150mm',
      'UL/FM Grooved Couplings & Butterfly Valves',
    ],
    'Fire Equipment': [
      'UL Listed Pendent Sprinkler Heads 68°C',
      'SS Fire Hose Reel Cabinets & Branch Pipes',
    ],
  },
  'Electrical & Earthing': {
    'Cables & Conduits (IS 7098)': [
      'XLPE Armoured Aluminium Cable 4C x 95sqmm',
      'FRLS Copper Wires 2.5sqmm (IS 694)',
      'Heavy-Gauge HMS PVC Conduits 25mm',
    ],
    'Switchgear & Panels': [
      'Main LT Distribution Panel (MDB) 800A',
      'MCB / RCCB 30mA Protection Modules',
    ],
  },
  'HVAC & Ventilation': {
    'Ducting & Piping': [
      'GI Class-VIII Rectangular Duct Sheets',
      'Chilled Water MS Insulated Header Pipe',
    ],
    'Chillers & VRV': [
      'Inverter VRF Outdoor Condensing Units',
      'Motorized PICV Balancing Valves (PN25)',
    ],
  },
  'ELV & ICT Systems': {
    'Security & Fiber': [
      'Cat6A LSZH Armoured Ethernet Cable',
      '4MP IP Dome Cameras & Access Controllers',
    ],
  },
  'Lifts & Elevators (IS 14665)': {
    'Vertical Transport': [
      'Gearless Traction Machine (4 m/s – 6 m/s)',
      'ARD Rescue Unit & SS Mirror Lift Cabin',
    ],
  },
  'Kitchen & Joinery': {
    'Modular Millwork': [
      'BWP Grade 710 Marine Plywood 18mm',
      'SS 304 Double-Bowl Kitchen Sink',
    ],
  },
  'Staircase & Metalwork': {
    'Railings & Balustrades': [
      'SS 316 Coastal Grade Handrails',
      'MS Epoxy Powder-Coated Stair Railings',
    ],
  },
  'Car Parking & Traffic Safety': {
    'Basement Safety': [
      'Heavy-Duty Rubber Column Corner Guards',
      'Reflective Wheel Stoppers & Speed Breakers',
    ],
  },
  'STP & Water Treatment': {
    'MBBR / UF Plant': [
      'Submersible Sewage Cutter Pump 5.5 kW',
      'Fine-Bubble EPDM Membrane Air Diffusers',
    ],
  },
  'Landscape Materials': {
    'Hardscape & Softscape': [
      '80mm Shot-Blasted Interlocking Pavers',
      'Automatic Pop-Up Drip Irrigation Valves',
    ],
  },
  'Miscellaneous & Fixings': {
    'Anchors & Sealants': [
      'Hilti HIT-RE 500 Chemical Anchor Capsule',
      'Neutral-Cure Weatherproofing Silicone Sealant',
    ],
  },
};

export interface IndianWastageNorm {
  id: string;
  materialCategory: string;
  subNote: string;
  unit: string;
  boqEstimatedQty: number;
  receivedViaGRN: number;
  inSituExecutedQty: number;
  normLimitPct: number;
}

export const INDIAN_WASTAGE_NORMS: IndianWastageNorm[] = [
  {
    id: 'CONC',
    materialCategory: 'Ready Mix Concrete M50 (SRC)',
    subNote: 'Structural Raft, Core & Typical Slabs (IS 456)',
    unit: 'm³',
    boqEstimatedQty: 11200,
    receivedViaGRN: 5510,
    inSituExecutedQty: 5400,
    normLimitPct: 1.5,
  },
  {
    id: 'STEEL',
    materialCategory: 'Fe 550D CRS TMT Rebar Steel',
    subNote: 'Cut, Bend, Coupler Splicing & Tie Works (IS 1786)',
    unit: 'MT',
    boqEstimatedQty: 1650,
    receivedViaGRN: 816,
    inSituExecutedQty: 790,
    normLimitPct: 2.5,
  },
  {
    id: 'BLOCK',
    materialCategory: '200mm AAC Lightweight Masonry Blocks',
    subNote: 'External & Core Partition Masonry (IS 2185)',
    unit: 'Pcs',
    boqEstimatedQty: 148000,
    receivedViaGRN: 34950,
    inSituExecutedQty: 34050,
    normLimitPct: 3.0,
  },
];

export interface IndianDSRRateCard {
  key: string;
  matchKeywords: string[];
  title: string;
  unit: string;
  dsrRef: string;
  materialCost: number;
  labourCost: number;
  plantAndWastage: number;
  overheadProfitPct: number;
  breakdownNote: string;
}

export const INDIAN_DSR_RATE_CARDS: IndianDSRRateCard[] = [
  {
    key: 'AAC_200',
    matchKeywords: ['aac', 'block', 'masonry', '200mm'],
    title: '200mm AAC Block Masonry w/ Polymer Adhesive Mortar',
    unit: 'sq.m',
    dsrRef: 'DSR 2023 · Item 6.13 / IS 2185',
    materialCost: 825,
    labourCost: 310,
    plantAndWastage: 65,
    overheadProfitPct: 15,
    breakdownNote: '8.33 AAC Blocks @ ₹84/pc + Polymer Mortar Bags (₹125/m²) + Mason/Helper Gang + 3% Wastage + 15% OH&P.',
  },
  {
    key: 'RMC_M50',
    matchKeywords: ['concrete', 'rmc', 'm50', 'm40', 'pour', 'slab'],
    title: 'M50 Sulphate Resistant RMC Pump Pour in Superstructure',
    unit: 'm³',
    dsrRef: 'DSR 2023 · Item 5.33 / IS 456:2000',
    materialCost: 6950,
    labourCost: 340,
    plantAndWastage: 460,
    overheadProfitPct: 10,
    breakdownNote: 'M50 Plant Mix Ex-Batcher (₹6,950/m³) + Boom Placer Pumping & Vibrator Crew + 1.5% Transit/Pour Wastage + 10% OH.',
  },
  {
    key: 'REBAR_550D',
    matchKeywords: ['rebar', 'steel', 'tmt', '550d', 'reinforcement'],
    title: 'Fe 550D CRS TMT Rebar Supply, Cut, Bend & Tying',
    unit: 'MT',
    dsrRef: 'DSR 2023 · Item 5.22A / IS 1786',
    materialCost: 61500,
    labourCost: 6200,
    plantAndWastage: 1850,
    overheadProfitPct: 10,
    breakdownNote: 'Fe 550D CRS Ex-Mill + Freight (₹61,500/MT) + Bar Bender Gang & Binding Wire + 2.5% Cut/Offcut Wastage + 10% OH.',
  },
  {
    key: 'MIVAN_FORM',
    matchKeywords: ['mivan', 'formwork', 'shuttering', 'aluminium'],
    title: 'Mivan System Aluminium Formwork Erection & Stripping Cycle',
    unit: 'sq.m',
    dsrRef: 'IS 14687 / High-Rise Cycle Rate',
    materialCost: 265,
    labourCost: 215,
    plantAndWastage: 60,
    overheadProfitPct: 15,
    breakdownNote: 'Amortized Panel Hire (120-Repeat Basis) + Formwork Erector Crew + Release Agent/Tie-Cones + 15% OH&P.',
  },
  {
    key: 'APP_WPRF',
    matchKeywords: ['app', 'waterproof', 'membrane', 'tanking'],
    title: '4mm APP Torch-On Bituminous Basement Waterproofing',
    unit: 'sq.m',
    dsrRef: 'DSR 2023 · Item 22.14 / IS 7193',
    materialCost: 410,
    labourCost: 145,
    plantAndWastage: 45,
    overheadProfitPct: 15,
    breakdownNote: '4mm SBS/APP Roll (10% Overlap Factor) + Bituminous Primer + LPG Torch Crew + 15% OH&P.',
  },
];

export function resolveIndianDSRRate(query: string): IndianDSRRateCard & { unitRateINR: number } {
  const lower = query.toLowerCase();
  const matched =
    INDIAN_DSR_RATE_CARDS.find((c) => c.matchKeywords.some((k) => lower.includes(k))) ||
    INDIAN_DSR_RATE_CARDS[0];
  const baseCost = matched.materialCost + matched.labourCost + matched.plantAndWastage;
  const unitRateINR = Math.round(baseCost * (1 + matched.overheadProfitPct / 100));
  return { ...matched, unitRateINR };
}

export interface NormalizedSupplierQuote {
  vendorName: string;
  gstin: string;
  exWorksRateINR: number;
  freightAndPumpINR: number;
  nablTestingFeeINR: number;
  creditDays: number;
  gstPct: number;
  landedUnitCostInclGST: number;
  isRecommendedL1: boolean;
}

export function buildNormalizedSupplierQuotes(packageType: 'RMC' | 'REBAR' | 'AAC'): NormalizedSupplierQuote[] {
  if (packageType === 'REBAR') {
    const raw = [
      { vendorName: 'Tata Steel Downstream Ltd', gstin: '27AAACT2727Q1ZW', exWorksRateINR: 60800, freightAndPumpINR: 1150, nablTestingFeeINR: 180, creditDays: 45, gstPct: 18 },
      { vendorName: 'JSW Steel Coated Products', gstin: '27AAACJ4323N1Z9', exWorksRateINR: 60200, freightAndPumpINR: 1950, nablTestingFeeINR: 320, creditDays: 30, gstPct: 18 },
      { vendorName: 'SAIL / Regional Rolling Depot', gstin: '27AAACS7062F1Z1', exWorksRateINR: 59900, freightAndPumpINR: 2650, nablTestingFeeINR: 450, creditDays: 15, gstPct: 18 },
    ];
    const computed = raw.map((r) => ({
      ...r,
      landedUnitCostInclGST: Math.round((r.exWorksRateINR + r.freightAndPumpINR + r.nablTestingFeeINR) * (1 + r.gstPct / 100)),
    }));
    const minVal = Math.min(...computed.map((c) => c.landedUnitCostInclGST));
    return computed.map((c) => ({ ...c, isRecommendedL1: c.landedUnitCostInclGST === minVal }));
  }

  if (packageType === 'AAC') {
    const raw = [
      { vendorName: 'Ultratech Xtralite AAC Blocks', gstin: '27AAACU1234F1Z5', exWorksRateINR: 76, freightAndPumpINR: 6, nablTestingFeeINR: 1, creditDays: 45, gstPct: 18 },
      { vendorName: 'Magicrete Building Solutions', gstin: '27AABCM6612P1Z4', exWorksRateINR: 74, freightAndPumpINR: 9, nablTestingFeeINR: 2, creditDays: 30, gstPct: 18 },
      { vendorName: 'Siporex India Pvt Ltd', gstin: '27AAACS4920B1Z8', exWorksRateINR: 79, freightAndPumpINR: 7, nablTestingFeeINR: 1, creditDays: 45, gstPct: 18 },
    ];
    const computed = raw.map((r) => ({
      ...r,
      landedUnitCostInclGST: Math.round((r.exWorksRateINR + r.freightAndPumpINR + r.nablTestingFeeINR) * (1 + r.gstPct / 100)),
    }));
    const minVal = Math.min(...computed.map((c) => c.landedUnitCostInclGST));
    return computed.map((c) => ({ ...c, isRecommendedL1: c.landedUnitCostInclGST === minVal }));
  }

  const raw = [
    { vendorName: 'Ultratech Ready Mix Mumbai', gstin: '27AAACU1234F1Z5', exWorksRateINR: 7450, freightAndPumpINR: 420, nablTestingFeeINR: 80, creditDays: 45, gstPct: 18 },
    { vendorName: 'RDC Concrete India Pvt Ltd', gstin: '27AAACR5102J1Z6', exWorksRateINR: 7350, freightAndPumpINR: 680, nablTestingFeeINR: 120, creditDays: 30, gstPct: 18 },
    { vendorName: 'ACC Concrete Solutions', gstin: '27AAACA8910C1Z3', exWorksRateINR: 7580, freightAndPumpINR: 490, nablTestingFeeINR: 90, creditDays: 60, gstPct: 18 },
  ];
  const computed = raw.map((r) => ({
    ...r,
    landedUnitCostInclGST: Math.round((r.exWorksRateINR + r.freightAndPumpINR + r.nablTestingFeeINR) * (1 + r.gstPct / 100)),
  }));
  const minVal = Math.min(...computed.map((c) => c.landedUnitCostInclGST));
  return computed.map((c) => ({ ...c, isRecommendedL1: c.landedUnitCostInclGST === minVal }));
}

export interface IndianCOPCalculation {
  grossCurrentWork: number;
  retentionHold: number;
  mobAdvanceRec: number;
  netPreTax: number;
  cgstAmount: number;
  sgstAmount: number;
  totalGstAmount: number;
  tdsSec194C: number;
  finalNetPayable: number;
}

export function calculateIndianCOP(params: {
  cumulativeWorkINR: number;
  previousCertifiedINR: number;
  materialsOnSiteINR: number;
  retentionPct: number;
  mobAdvancePct: number;
  backchargeINR: number;
  gstPct: number;
  tdsPct: number;
}): IndianCOPCalculation {
  const grossCurrentWork = Math.max(0, params.cumulativeWorkINR - params.previousCertifiedINR);
  const retentionHold = grossCurrentWork * (params.retentionPct / 100);
  const mobAdvanceRec = grossCurrentWork * (params.mobAdvancePct / 100);
  const netPreTax =
    grossCurrentWork + params.materialsOnSiteINR - retentionHold - mobAdvanceRec - params.backchargeINR;
  const taxableBase = Math.max(0, netPreTax);
  const totalGstAmount = taxableBase * (params.gstPct / 100);
  const cgstAmount = totalGstAmount / 2;
  const sgstAmount = totalGstAmount / 2;
  const tdsSec194C = taxableBase * (params.tdsPct / 100);
  const finalNetPayable = netPreTax + totalGstAmount - tdsSec194C;

  return {
    grossCurrentWork,
    retentionHold,
    mobAdvanceRec,
    netPreTax,
    cgstAmount,
    sgstAmount,
    totalGstAmount,
    tdsSec194C,
    finalNetPayable,
  };
}
