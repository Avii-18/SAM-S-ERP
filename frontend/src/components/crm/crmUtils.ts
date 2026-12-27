import type {
  CrmLiveBooking,
  CrmLiveCollection,
  CrmLiveQuote,
  CrmLiveUnit,
  CrmProjectRate,
  CrmStatutoryConfig,
} from '../../types/erp';
import { formatINR } from '../../utils/formatters';

export const MILESTONE_PLAN: Array<[string, number]> = [
  ['Booking Amount', 10],
  ['On Registration of Agreement for Sale', 20],
  ['Completion of Plinth & Foundation', 15],
  ['Completion of Podium / Stilt', 10],
  ['Completion of Structural RCC Slabs', 15],
  ['Internal Walls & Gypsum Plaster', 5],
  ['Flooring, Doors & Windows', 5],
  ['Lifts, Water Pumps & Electrical', 10],
  ['External Plumbing & Terrace Waterproofing', 5],
  ['On Possession with BMC OC', 5],
];

export const BANKS = [
  'SBI Home Loans',
  'HDFC Bank',
  'ICICI Bank',
  'Axis Bank',
  'Kotak Mahindra',
  'LIC HFL',
  'Bank of Baroda',
];

export const LEAD_SOURCES = [
  'MagicBricks',
  '99acres',
  'Housing.com',
  'Meta Ads',
  'Google Search',
  'Website',
  'Channel Partner',
  'Walk-in',
  'Referral',
];

export const LEAD_STAGES = [
  'New',
  'Qualified',
  'Visit Scheduled',
  'Negotiation',
  'Converted',
  'Lost',
];

export const SALES_EXECS = [
  'Rohan Deshmukh',
  'Priya Kulkarni',
  'Aditya Shetty',
  'Neha Joshi',
  'Siddharth Menon',
  'Sneha Kulkarni',
  'Vikram Nair',
];

export const UNIT_CONFIGS = ['1 BHK', '2 BHK', '3 BHK', '4 BHK', 'Retail Shop'];

export const DEFECT_CATEGORIES = [
  'Waterproofing / Seepage',
  'Plumbing',
  'Electrical',
  'Lift / Common area',
  'Civil / Cracks',
  'Fire Safety',
  'Other',
];

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysIso(dateStr: string, days: number): string {
  const dt = new Date(dateStr || todayIso());
  if (Number.isNaN(dt.getTime())) return todayIso();
  dt.setDate(dt.getDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function diffDays(a: string, b: string): number {
  const da = new Date(a);
  const db = new Date(b);
  if (Number.isNaN(da.getTime()) || Number.isNaN(db.getTime())) return 0;
  return Math.round((da.getTime() - db.getTime()) / 86400000);
}

export function getGstRateForUnit(
  unitNo: string,
  units: CrmLiveUnit[],
  cfg: CrmStatutoryConfig
): number {
  const u = units.find((x) => x.no === unitNo);
  return (u?.type === 'Retail Shop' ? cfg.gstC : cfg.gst) / 100;
}

export function calcGrossDemand(
  c: CrmLiveCollection,
  units: CrmLiveUnit[],
  cfg: CrmStatutoryConfig
): number {
  return Math.round(c.amount * (1 + getGstRateForUnit(c.unit, units, cfg)));
}

export function isOverdueDemand(c: CrmLiveCollection): boolean {
  const isPaid = c.status === 'Verified' || c.status === 'Cleared to RERA Escrow';
  return !isPaid && Boolean(c.due) && c.due < todayIso();
}

export function calcOverdueInterest(
  c: CrmLiveCollection,
  units: CrmLiveUnit[],
  cfg: CrmStatutoryConfig
): number {
  if (!isOverdueDemand(c)) return 0;
  const days = Math.max(0, diffDays(todayIso(), c.due));
  const gross = calcGrossDemand(c, units, cfg);
  return Math.round((gross * (cfg.mclr + 2)) / 100 * (days / 365));
}

export function calcCostSheet(
  q: CrmLiveQuote,
  units: CrmLiveUnit[],
  projects: CrmProjectRate[],
  cfg: CrmStatutoryConfig
) {
  const u = units.find((x) => x.no === q.unit);
  const p = projects.find((x) => x.name === u?.project);
  const base = u
    ? u.area * ((Number(u.rate) || 0) + (Number(q.floorRise) || 0))
    : Number(q.baseAgreementValue) || 0;
  const av = Math.max(0, base + (Number(q.parking) || 0) - (Number(q.discount) || 0));
  const gstRate = u?.type === 'Retail Shop' ? cfg.gstC : cfg.gst;
  const gst = (av * gstRate) / 100;
  const isFem = q.gender === 'Female' || q.gender === 'Joint (F+F)';
  const sr = isFem ? p?.stF ?? 5 : p?.stM ?? 6;
  const sb = Math.max(av, (p?.rr ?? 0) * (u?.area ?? 0));
  const stamp = (sb * sr) / 100;
  const reg = Math.min(sb * 0.01, cfg.regCap || 30000);
  const total = av + gst + stamp + reg + (Number(q.other) || 0);
  return { base, av, gst, gstRate, stamp, reg, sb, sr, total, unit: u, project: p };
}

export function statusToneClass(status: string): string {
  const s = (status || '').trim();
  if (
    [
      'Verified',
      'Cleared to RERA Escrow',
      'Available',
      'Done',
      'Converted',
      'Approved',
      'Registered at SRO',
      'Issued',
      'Executed',
      'Signed',
      'Fully Disbursed',
      'Possession Given',
      'Ready for Possession',
      'Received',
      'Meter Installed',
      'NOC Issued',
      'Resolved',
      'Consent given',
    ].includes(s) ||
    s.startsWith('Cleared')
  ) {
    return 'bg-[#27865A]/12 text-[#1E6B47] dark:text-[#6EE7B7] border-[#27865A]/30';
  }
  if (
    [
      'On Hold',
      'Visit Scheduled',
      'Negotiation',
      'Qualified',
      'Pending Approval',
      'Under Legal Review',
      'Stamp Duty Paid (e-SBTR)',
      'Part Disbursed',
      'Sanctioned',
      'Applied',
      'Applied to BMC',
      'Applied (MFB)',
      'In Progress',
      'Pending Verification',
    ].includes(s)
  ) {
    return 'bg-[#D69A28]/14 text-[#9A6B11] dark:text-[#FCD34D] border-[#D69A28]/35';
  }
  if (
    [
      'Overdue',
      'Rejected',
      'Lost',
      'Not Ready',
      'Open',
      'On NCPR/DND – no calls',
      'Not Approved',
    ].includes(s) ||
    s.startsWith('Sec 13')
  ) {
    return 'bg-[#DC5555]/12 text-[#B83838] dark:text-[#FCA5A5] border-[#DC5555]/30';
  }
  return 'bg-[#062B23]/8 dark:bg-[#133A2F] text-[#26352F] dark:text-[#DCE5E0] border-[#E8DFD2] dark:border-[#1C3D34]';
}

export function downloadMahaReraAfsDoc(
  b: CrmLiveBooking,
  units: CrmLiveUnit[],
  projects: CrmProjectRate[]
) {
  const u = units.find((x) => x.no === b.unit);
  const p = projects.find((x) => x.name === u?.project);
  const escHtml = (v: unknown) =>
    String(v ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m] || m));

  const rows = MILESTONE_PLAN.map(
    ([name, pct], idx) =>
      `<tr><td>${idx + 1}</td><td>${escHtml(name)}</td><td>${pct}%</td><td>${escHtml(
        formatINR((b.av * pct) / 100)
      )}</td></tr>`
  ).join('');

  const html = `<html><body style="font-family:Arial,sans-serif;line-height:1.5;color:#26352F">
    <h2 align="center">MODEL AGREEMENT FOR SALE (DRAFT)</h2>
    <p align="center">Pursuant to Section 13 of the Real Estate (Regulation and Development) Act, 2016 &amp; MahaRERA Rules</p>
    <p><b>Project:</b> ${escHtml(p?.loc || u?.project || '')} | <b>MahaRERA Reg. No.:</b> ${escHtml(
    p?.rera || b.mahaReraRegNo || ''
  )}</p>
    <p><b>Allottee(s):</b> ${escHtml(b.customer)}${
    b.coApplicant && b.coApplicant !== '—' ? ' &amp; ' + escHtml(b.coApplicant) : ''
  }</p>
    <p><b>Unit Details:</b> Apartment ${escHtml(b.unit)}, Floor ${escHtml(u?.floor ?? '')}, RERA Carpet Area <b>${escHtml(
    u?.area ?? ''
  )} sq ft</b>, Parking: ${escHtml(u?.parking || '')}</p>
    <p><b>Total Agreement Value:</b> ${escHtml(
      formatINR(b.av)
    )} (Exclusive of GST, Stamp Duty, Registration &amp; Society Deposits)</p>
    <table border="1" cellpadding="6" style="border-collapse:collapse;width:100%"><tr><th>#</th><th>Construction-Linked Milestone</th><th>%</th><th>Amount (₹)</th></tr>${rows}</table>
    <p><b>Statutory Clauses:</b><br/>
    1. Interest for default by Promoter or Allottee: SBI Highest MCLR + 2% p.a. (Rule 18, MahaRERA Rules).<br/>
    2. Defect Liability Period: 5 years from handover; rectification within 30 days (Section 14(3)).<br/>
    3. TDS Compliance: Allottee shall deduct 1% TDS u/s 194-IA where consideration &ge; &#8377;50 Lakh and furnish Form 16B.<br/>
    4. Escrow Account: 70% of amounts realized shall be deposited into the designated RERA project account.</p>
  </body></html>`;

  const blob = new Blob([html], { type: 'application/msword' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `MahaRERA_AFS_${b.bookingNo || b.id}.doc`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
