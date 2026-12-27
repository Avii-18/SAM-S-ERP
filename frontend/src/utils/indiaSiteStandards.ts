import { Project } from '../types/erp';

export interface IndiaRegionalAuthority {
  municipalBody: string;
  municipalShort: string;
  fireAuthority: string;
  powerUtility: string;
  pollutionBoard: string;
  reraAuthority: string;
  permitNumber: string;
  fireNocNumber: string;
  utilityNocNumber: string;
  nablLab: string;
  rmcSupplier: string;
  steelBrand: string;
  contractor: string;
  weatherAdvisory: string;
}

export function getIndiaProjectStandards(project: Project): IndiaRegionalAuthority {
  const city = project.city.toLowerCase();

  if (city.includes('gurugram') || city.includes('delhi')) {
    return {
      municipalBody: 'DTCP Haryana / Municipal Corporation Gurugram (MCG)',
      municipalShort: 'DTCP / MCG',
      fireAuthority: 'Haryana Fire & Emergency Services (CFO)',
      powerUtility: 'DHBVN (Dakshin Haryana Bijli Vitran Nigam)',
      pollutionBoard: 'HSPCB / CAQM NCR Dust Norms',
      reraAuthority: 'HRERA Gurugram',
      permitNumber: `DTCP-GGR-${project.code.replace(/[^0-9]/g, '') || '2026'}-418`,
      fireNocNumber: `HR-CFO-NOC-${project.code.replace(/[^0-9]/g, '') || '2026'}-92`,
      utilityNocNumber: `DHBVN-33KV-${project.code.replace(/[^0-9]/g, '') || '2026'}-17`,
      nablLab: 'NABL Shri Ram Institute (NCR) Lab',
      rmcSupplier: 'UltraTech RMC Manesar Plant',
      steelBrand: 'Tata Tiscon Fe 550D',
      contractor: "SAM'S Infrastructure India Pvt Ltd",
      weatherAdvisory: 'CAQM GRAP-III Dust Fogger Control & IMD Heat Advisory (12:30–15:00 IST)',
    };
  }

  if (city.includes('bengaluru') || city.includes('bangalore')) {
    return {
      municipalBody: 'Bruhat Bengaluru Mahanagara Palike (BBMP)',
      municipalShort: 'BBMP',
      fireAuthority: 'Karnataka State Fire & Emergency Services',
      powerUtility: 'BESCOM (Bangalore Electricity Supply Co.)',
      pollutionBoard: 'KSPCB (Karnataka Pollution Control Board)',
      reraAuthority: 'K-RERA Karnataka',
      permitNumber: `BBMP-LP-E-${project.code.replace(/[^0-9]/g, '') || '2026'}-704`,
      fireNocNumber: `KSFES-CFO-${project.code.replace(/[^0-9]/g, '') || '2026'}-114`,
      utilityNocNumber: `BESCOM-HT-${project.code.replace(/[^0-9]/g, '') || '2026'}-55`,
      nablLab: 'NABL Civil-Aid Technoclinic Bengaluru',
      rmcSupplier: 'ACC Concrete Whitefield Batching Plant',
      steelBrand: 'JSW Neosteel Fe 550D',
      contractor: "SAM'S Infrastructure India Pvt Ltd",
      weatherAdvisory: 'IMD Pre-Monsoon Lightning & Shoring Sump Alert (IS 3764)',
    };
  }

  if (city.includes('pune')) {
    return {
      municipalBody: 'PMRDA / Pune Municipal Corporation (PMC)',
      municipalShort: 'PMRDA / PMC',
      fireAuthority: 'PMRDA Chief Fire Officer (CFO)',
      powerUtility: 'MSEDCL (Mahavitaran)',
      pollutionBoard: 'MPCB (Maharashtra Pollution Control Board)',
      reraAuthority: 'MahaRERA Pune',
      permitNumber: `PMRDA-BP-HIN-${project.code.replace(/[^0-9]/g, '') || '2026'}-332`,
      fireNocNumber: `PMRDA-CFO-${project.code.replace(/[^0-9]/g, '') || '2026'}-61`,
      utilityNocNumber: `MSEDCL-22KV-${project.code.replace(/[^0-9]/g, '') || '2026'}-28`,
      nablLab: 'NABL Pune Testing & Research Lab',
      rmcSupplier: 'Nuvoco Concreto Hinjewadi Plant',
      steelBrand: 'JSW Neosteel Fe 550D',
      contractor: "SAM'S Infrastructure India Pvt Ltd",
      weatherAdvisory: 'BOCW Heat Hydration & Monsoon Sump Pump Check',
    };
  }

  if (city.includes('navi mumbai')) {
    return {
      municipalBody: 'MIDC Taloja / Panvel Municipal Corp (PMC)',
      municipalShort: 'MIDC / NMMC',
      fireAuthority: 'MIDC Fire Brigade & Directorate of Industrial Safety',
      powerUtility: 'MSEDCL Industrial 22kV Feeder',
      pollutionBoard: 'MPCB Taloja Regional Office',
      reraAuthority: 'Factory Act / BOCW Labour Registry',
      permitNumber: `MIDC-TAL-IND-${project.code.replace(/[^0-9]/g, '') || '2026'}-109`,
      fireNocNumber: `MIDC-FIRE-${project.code.replace(/[^0-9]/g, '') || '2026'}-44`,
      utilityNocNumber: `MSEDCL-IND-${project.code.replace(/[^0-9]/g, '') || '2026'}-81`,
      nablLab: 'NABL Geo-Tech Services Navi Mumbai',
      rmcSupplier: 'In-House Taloja 60 m³/hr Batching Plant',
      steelBrand: 'SAIL / Tata Tiscon Fe 550D',
      contractor: "SAM'S Infrastructure India Pvt Ltd",
      weatherAdvisory: 'BOCW Industrial Welfare & Crane Wind Limit (35 km/h max)',
    };
  }

  // Default Mumbai (Worli / Bandra)
  return {
    municipalBody: 'Brihanmumbai Municipal Corporation (BMC / MCGM)',
    municipalShort: 'BMC / MCGM',
    fireAuthority: 'Mumbai Fire Brigade (Chief Fire Officer)',
    powerUtility: 'BEST Undertaking / Adani Electricity Mumbai',
    pollutionBoard: 'MPCB / BMC Air Quality & Dust Mitigation Norms',
    reraAuthority: 'MahaRERA Mumbai',
    permitNumber: `MCGM-BP-CITY-${project.code.replace(/[^0-9]/g, '') || '2026'}-8812`,
    fireNocNumber: `MFB-CFO-HR-${project.code.replace(/[^0-9]/g, '') || '2026'}-204`,
    utilityNocNumber: `BEST-11KV-SUB-${project.code.replace(/[^0-9]/g, '') || '2026'}-79`,
    nablLab: 'NABL VJTI / SGS Mumbai Testing Lab',
    rmcSupplier: 'UltraTech RMC Worli / Wadala Plant',
    steelBrand: 'Tata Tiscon Fe 550D (IS 1786)',
    contractor: "SAM'S Infrastructure India Pvt Ltd",
    weatherAdvisory: 'BMC Dust Mitigation & BOCW Heat/Monsoon Rest Protocol (12:30–15:00 IST)',
  };
}
