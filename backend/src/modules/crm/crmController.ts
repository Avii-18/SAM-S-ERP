import { Request, Response } from 'express';
import { and, asc, desc, eq, inArray, or, sql } from 'drizzle-orm';
import { db, ensureDatabaseReady, sanitizeFk } from '../../config/database.ts';
import {
  clients,
  erpCrmBookings,
  erpCrmFollowups,
  erpCrmHandovers,
  erpCrmLoans,
  erpCrmProjectRates,
  erpCrmStatutoryConfig,
  erpCrmTickets,
  erpCrmTransactions,
  erpReUnits,
  leads,
  projects,
  quotations,
} from '../../../../src/db/schema.ts';
import { recordUserActivity } from '../../utils/activityLogger.ts';

const MILESTONE_PLAN: Array<[string, number]> = [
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

function nowIso(): string {
  return new Date().toISOString();
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function addDaysIso(dateStr: string, days: number): string {
  const dt = new Date(dateStr || todayIso());
  dt.setDate(dt.getDate() + days);
  return dt.toISOString().slice(0, 10);
}

async function nextId(prefix: string, table: any, col: any): Promise<string> {
  const rows = await db.select({ val: col }).from(table);
  let maxNum = 1000;
  for (const r of rows) {
    const parts = String(r.val || '').split('-');
    const tail = Number(parts[parts.length - 1]);
    if (Number.isFinite(tail) && tail > maxNum) {
      maxNum = tail;
    }
  }
  return `${prefix}-${maxNum + 1}`;
}

async function resolveProjectIdByName(projectName?: string): Promise<string | null> {
  if (!projectName) {
    return sanitizeFk(projects, projects.id, 'PRJ-MUM-WORLI-200');
  }
  const rateRows = await db
    .select({ projectId: erpCrmProjectRates.projectId })
    .from(erpCrmProjectRates)
    .where(sql`LOWER(${erpCrmProjectRates.name}) = LOWER(${projectName.trim()})`)
    .limit(1);
  if (rateRows[0]?.projectId) {
    return sanitizeFk(projects, projects.id, rateRows[0].projectId);
  }
  const projRows = await db
    .select({ id: projects.id })
    .from(projects)
    .where(sql`LOWER(${projects.name}) LIKE ${'%' + projectName.trim().toLowerCase() + '%'}`)
    .limit(1);
  if (projRows[0]?.id) return projRows[0].id;
  return sanitizeFk(projects, projects.id, 'PRJ-MUM-WORLI-200');
}

async function resolveProjectNameByUnit(
  unitNo?: string,
  fallbackProjectId?: string | null
): Promise<{ projectId: string | null; projectName: string }> {
  if (unitNo) {
    const unitRows = await db
      .select({ projectId: erpReUnits.projectId, projectName: erpReUnits.projectName })
      .from(erpReUnits)
      .where(eq(erpReUnits.unitNumber, unitNo))
      .limit(1);
    if (unitRows[0]?.projectName) {
      const validPid = await sanitizeFk(projects, projects.id, unitRows[0].projectId || fallbackProjectId);
      return { projectId: validPid, projectName: unitRows[0].projectName };
    }
  }
  if (fallbackProjectId) {
    const pr = await db
      .select({ name: erpCrmProjectRates.name })
      .from(erpCrmProjectRates)
      .where(eq(erpCrmProjectRates.projectId, fallbackProjectId))
      .limit(1);
    if (pr[0]?.name) {
      const validPid = await sanitizeFk(projects, projects.id, fallbackProjectId);
      return { projectId: validPid, projectName: pr[0].name };
    }
  }
  const defaultPid = await sanitizeFk(projects, projects.id, fallbackProjectId || 'PRJ-MUM-WORLI-200');
  return { projectId: defaultPid, projectName: 'Worli' };
}

async function recomputeBookingPaid(tx: any, unitNo: string, customer?: string) {
  const sumRows = await tx
    .select({
      total: sql<number>`COALESCE(SUM(${erpCrmTransactions.demandAmount}), 0)::double precision`,
    })
    .from(erpCrmTransactions)
    .where(
      and(
        eq(erpCrmTransactions.unitNumber, unitNo),
        inArray(erpCrmTransactions.status, ['Verified', 'Cleared to RERA Escrow'])
      )
    );
  const totalPaid = Number(sumRows[0]?.total || 0);
  if (customer) {
    await tx
      .update(erpCrmBookings)
      .set({ paid: totalPaid, updatedAt: nowIso() })
      .where(and(eq(erpCrmBookings.unitNumber, unitNo), eq(erpCrmBookings.customer, customer)));
  } else {
    await tx
      .update(erpCrmBookings)
      .set({ paid: totalPaid, updatedAt: nowIso() })
      .where(eq(erpCrmBookings.unitNumber, unitNo));
  }
}

async function logCrmActivity(
  req: Request,
  moduleKey: string,
  moduleName: string,
  actionType: 'CREATE' | 'UPDATE' | 'DELETE',
  description: string,
  recordId?: string
) {
  const actor = req.auth?.user;
  if (!actor) return;
  await recordUserActivity({
    userId: actor.id,
    username: actor.username,
    userName: actor.full_name,
    employeeId: actor.emp_code || '',
    moduleKey,
    moduleName,
    actionType,
    description,
    recordId: recordId || null,
    ipAddress: req.ip || 'unknown',
  });
}

export async function buildFullCrmWorkspacePayload(filterProjectId?: string) {
  await ensureDatabaseReady();
  const pid = filterProjectId && filterProjectId !== 'ALL' ? filterProjectId : undefined;
  const withPid = (tbl: any, q: any) => (pid && tbl.projectId ? q.where(eq(tbl.projectId, pid)) : q);

  const [
    cfgRows,
    rateRows,
    unitRows,
    leadRows,
    followupRows,
    quoteRows,
    bookingRows,
    clientRows,
    loanRows,
    txnRows,
    handoverRows,
    ticketRows,
  ] = await Promise.all([
    db.select().from(erpCrmStatutoryConfig).where(eq(erpCrmStatutoryConfig.id, 'DEFAULT')).limit(1),
    withPid(erpCrmProjectRates, db.select().from(erpCrmProjectRates)).orderBy(asc(erpCrmProjectRates.id)),
    withPid(erpReUnits, db.select().from(erpReUnits)).orderBy(desc(erpReUnits.floor), asc(erpReUnits.unitNumber)),
    withPid(leads, db.select().from(leads)).orderBy(desc(leads.updatedAt)),
    withPid(erpCrmFollowups, db.select().from(erpCrmFollowups)).orderBy(asc(erpCrmFollowups.scheduledDate), desc(erpCrmFollowups.updatedAt)),
    withPid(quotations, db.select().from(quotations)).orderBy(desc(quotations.updatedAt)),
    withPid(erpCrmBookings, db.select().from(erpCrmBookings)).orderBy(desc(erpCrmBookings.bookingDate), desc(erpCrmBookings.updatedAt)),
    withPid(clients, db.select().from(clients)).orderBy(desc(clients.updatedAt)),
    withPid(erpCrmLoans, db.select().from(erpCrmLoans)).orderBy(desc(erpCrmLoans.updatedAt)),
    withPid(erpCrmTransactions, db.select().from(erpCrmTransactions)).orderBy(asc(erpCrmTransactions.dueDate), desc(erpCrmTransactions.updatedAt)),
    withPid(erpCrmHandovers, db.select().from(erpCrmHandovers)).orderBy(desc(erpCrmHandovers.updatedAt)),
    withPid(erpCrmTickets, db.select().from(erpCrmTickets)).orderBy(desc(erpCrmTickets.reportedDate), desc(erpCrmTickets.updatedAt)),
  ]);

  const cfgRow = cfgRows[0];
  const cfg = {
    gst: Number(cfgRow?.gst ?? 5),
    gstC: Number(cfgRow?.gstC ?? 12),
    mclr: Number(cfgRow?.mclr ?? 9.0),
    esc: Number(cfgRow?.esc ?? 70),
    regCap: Number(cfgRow?.regCap ?? 30000),
    cp: Number(cfgRow?.cp ?? 2.0),
  };

  const projectsList = rateRows.map((p) => ({
    id: p.id,
    projectId: p.projectId || 'PRJ-MUM-WORLI-200',
    name: p.name,
    loc: p.loc,
    ward: p.ward || 'MUM',
    rera: p.rera || '',
    rate: Number(p.rate) || 0,
    rr: Number(p.rr) || 0,
    stM: Number(p.stM) || 6,
    stF: Number(p.stF) || 5,
    slabPct: Number(p.slabPct) || 0,
    possDate: p.possDate || '',
  }));

  const projById = new Map(projectsList.map((p) => [p.projectId, p.name]));

  const units = unitRows.map((u) => {
    const projectName = u.projectName || (u.projectId ? projById.get(u.projectId) : '') || 'Worli';
    const area = Number(u.carpetSqft) || 0;
    const rate = Number(u.ratePerSqft) || (area > 0 ? Math.round((Number(u.basePrice) || 0) / area) : 0);
    return {
      id: u.id,
      projectId: u.projectId || 'PRJ-MUM-WORLI-200',
      no: u.unitNumber,
      project: projectName,
      floor: Number(u.floor) || 0,
      wing: u.towerWing || 'A',
      type: u.unitType || u.configuration || '2 BHK',
      area,
      rate,
      basePrice: Number(u.basePrice) || area * rate,
      status: u.status || 'Available',
      parking: u.parking || 'Standard Bay',
      facing: u.facing || 'Standard',
      buyerName: u.buyerName || '',
    };
  });

  const mappedLeads = leadRows.map((l) => {
    const projectName = l.projectName || (l.projectId ? projById.get(l.projectId) : '') || 'Powai';
    return {
      id: l.id,
      projectId: l.projectId || 'PRJ-MUM-WORLI-200',
      leadCode: l.leadCode || l.id,
      name: l.buyerName,
      mobile: l.phone || '',
      email: l.email || '',
      isNRI: Boolean(l.isNri),
      project: projectName,
      budget: Math.round((Number(l.budgetCr) || 0) * 1e7),
      budgetCr: Number(l.budgetCr) || 0,
      pref: l.preferredUnitType || '2 BHK',
      src: l.source || 'Walk-in',
      cpName: l.cpName || '',
      stage: l.stage || 'New',
      exec: l.assignedRm || 'Unassigned',
      dnd: l.dnd || 'Consent given',
      next: l.nextAction || '',
      date: l.lastContacted || todayIso(),
    };
  });

  const tasksList = followupRows.map((t) => ({
    id: t.id,
    projectId: t.projectId || 'PRJ-MUM-WORLI-200',
    lead: t.leadName || t.buyerName || '',
    title: t.title || t.notes || 'Follow-up',
    date: String(t.scheduledDate || todayIso()).slice(0, 10),
    type: t.channel || 'Phone Call',
    done: t.done === 'Yes' || t.status === 'Completed' ? 'Yes' : 'No',
    notes: t.notes || '',
  }));

  const quotesList = quoteRows.map((q) => ({
    id: q.id,
    projectId: q.projectId || 'PRJ-MUM-WORLI-200',
    quoteNo: q.quoteNo || q.id,
    date: q.quoteDate || String(q.createdAt || todayIso()).slice(0, 10),
    customer: q.buyerName,
    unit: q.unitNumber,
    gender: q.gender || 'Male',
    floorRise: Number(q.floorRise) || 0,
    parking: Number(q.parking) || 0,
    discount: Number(q.discountAmount) || 0,
    other: Number(q.otherCharges) || 300000,
    baseAgreementValue: Number(q.baseAgreementValue) || 0,
    stampDutyPct: Number(q.stampDutyPct) || 6,
    registrationFee: Number(q.registrationFee) || 30000,
    gstPct: Number(q.gstPct) || 5,
    validUntil: q.validUntil || addDaysIso(todayIso(), 15),
    status: q.status || 'Draft',
  }));

  const bookingsList = bookingRows.map((b) => ({
    id: b.id,
    projectId: b.projectId || 'PRJ-MUM-WORLI-200',
    bookingNo: b.bookingNo || b.id,
    date: b.bookingDate || todayIso(),
    customer: b.customer,
    coApplicant: b.coApplicant || '—',
    unit: b.unitNumber,
    av: Number(b.av) || 0,
    paid: Number(b.paid) || 0,
    fund: b.fund || 'Self-funded',
    bank: b.bank || '',
    loan: Number(b.loan) || 0,
    afs: b.afs || 'Draft Prepared',
    approved: b.approved || 'No',
    draftFile: b.draftFile || '',
    mahaReraRegNo: b.mahaReraRegNo || '',
    panNo: b.panNo || '',
    kycVerified: Boolean(b.kycVerified),
  }));

  const customersList = clientRows.map((c) => ({
    id: c.id,
    projectId: c.projectId || 'PRJ-MUM-WORLI-200',
    clientCode: c.clientCode || c.id,
    name: c.name,
    type: c.residencyType || c.clientType || 'Resident',
    pan: c.pan || '',
    aadhaar4: c.aadhaar4 || '0000',
    mobile: c.phone || '',
    email: c.email || '',
    city: c.city || 'Mumbai',
    gender: c.gender || 'Male',
    kyc: c.kyc || 'Verified',
  }));

  const loansList = loanRows.map((l) => ({
    id: l.id,
    projectId: l.projectId || 'PRJ-MUM-WORLI-200',
    bookingId: l.bookingId || '',
    customer: l.customer,
    unit: l.unitNumber,
    bank: l.bank,
    dsa: l.dsa || '',
    sanctioned: Number(l.sanctioned) || 0,
    disbursed: Number(l.disbursed) || 0,
    noc: l.noc || 'Pending',
    tripartite: l.tripartite || 'Pending',
    status: l.status || 'Sanctioned',
  }));

  const collectionsList = txnRows.map((c) => ({
    id: c.id,
    projectId: c.projectId || 'PRJ-MUM-WORLI-200',
    demandNo: c.demandNo || c.id,
    bookingNo: c.bookingNo || '',
    customer: c.buyerName,
    unit: c.unitNumber,
    milestone: c.milestoneName || 'Booking Amount',
    amount: Number(c.demandAmount) || 0,
    receivedAmount: Number(c.receivedAmount) || 0,
    due: c.dueDate || todayIso(),
    mode: c.paymentMode || '',
    bankName: c.bankName || '',
    txn: c.txnRef || '',
    file: c.proofFile || '',
    status: c.status === 'Cleared to RERA Escrow' ? 'Verified' : (c.status || 'Demand Raised'),
  }));

  const handoverList = handoverRows.map((h) => ({
    id: h.id,
    projectId: h.projectId || 'PRJ-MUM-WORLI-200',
    unit: h.unitNumber,
    customer: h.customer,
    dues: h.dues || 'Pending',
    oc: h.oc || 'Pending',
    elec: h.elec || 'Pending',
    fire: h.fire || 'Pending',
    status: h.status || 'Not Ready',
    keyHandoverDate: h.keyHandoverDate || '',
  }));

  const serviceList = ticketRows.map((s) => ({
    id: s.id,
    projectId: s.projectId || 'PRJ-MUM-WORLI-200',
    ticketNo: s.ticketNo || s.id,
    customer: s.customer,
    unit: s.unitNumber,
    cat: s.cat,
    desc: s.desc,
    staff: s.staff || '',
    date: s.reportedDate || todayIso(),
    priority: s.priority || 'Normal',
    status: s.status || 'Open',
  }));

  return {
    cfg,
    projects: projectsList,
    units,
    leads: mappedLeads,
    tasks: tasksList,
    quotes: quotesList,
    bookings: bookingsList,
    customers: customersList,
    loans: loansList,
    collections: collectionsList,
    handover: handoverList,
    service: serviceList,
  };
}

export async function getCrmWorkspace(req: Request, res: Response) {
  try {
    const projectId = typeof req.query.projectId === 'string' ? req.query.projectId.trim() : undefined;
    return res.json({ ok: true, data: await buildFullCrmWorkspacePayload(projectId) });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed loading CRM workspace.' });
  }
}

export async function updateStatutoryConfig(req: Request, res: Response) {
  try {
    await ensureDatabaseReady();
    const { gst, gstC, mclr, esc, regCap, cp } = req.body as Record<string, number>;
    const now = nowIso();
    await db
      .insert(erpCrmStatutoryConfig)
      .values({
        id: 'DEFAULT',
        gst: Number(gst ?? 5),
        gstC: Number(gstC ?? 12),
        mclr: Number(mclr ?? 9.0),
        esc: Number(esc ?? 70),
        regCap: Number(regCap ?? 30000),
        cp: Number(cp ?? 2.0),
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: erpCrmStatutoryConfig.id,
        set: {
          gst: Number(gst ?? 5),
          gstC: Number(gstC ?? 12),
          mclr: Number(mclr ?? 9.0),
          esc: Number(esc ?? 70),
          regCap: Number(regCap ?? 30000),
          cp: Number(cp ?? 2.0),
          updatedAt: now,
        },
      });
    await logCrmActivity(req, 'crm_clients', 'Real Estate & CRM', 'UPDATE', 'Updated statutory tax, MCLR & RERA escrow configuration');
    return res.json({ ok: true, data: await buildFullCrmWorkspacePayload() });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed updating statutory config.' });
  }
}

export async function upsertProjectRate(req: Request, res: Response) {
  try {
    await ensureDatabaseReady();
    const id = req.params.id || req.body.id || (await nextId('PR', erpCrmProjectRates, erpCrmProjectRates.id));
    const { name, loc, ward, rera, rate, rr, stM, stF, slabPct, possDate, projectId } = req.body as Record<string, any>;
    if (!name || !loc) return res.status(400).json({ error: 'Project name and location are required.' });
    const now = nowIso();
    const resolvedPid = projectId
      ? await sanitizeFk(projects, projects.id, projectId)
      : await resolveProjectIdByName(name);
    const existing = await db.select({ id: erpCrmProjectRates.id }).from(erpCrmProjectRates).where(eq(erpCrmProjectRates.id, id)).limit(1);

    if (existing[0]) {
      await db
        .update(erpCrmProjectRates)
        .set({
          name: String(name).trim(),
          loc: String(loc).trim(),
          ward: String(ward || 'MUM'),
          rera: String(rera || ''),
          rate: Number(rate) || 0,
          rr: Number(rr) || 0,
          stM: Number(stM) || 6,
          stF: Number(stF) || 5,
          slabPct: Number(slabPct) || 0,
          possDate: String(possDate || ''),
          updatedAt: now,
        })
        .where(eq(erpCrmProjectRates.id, id));
    } else {
      await db.insert(erpCrmProjectRates).values({
        id,
        projectId: resolvedPid,
        name: String(name).trim(),
        loc: String(loc).trim(),
        ward: String(ward || 'MUM'),
        rera: String(rera || ''),
        rate: Number(rate) || 0,
        rr: Number(rr) || 0,
        stM: Number(stM) || 6,
        stF: Number(stF) || 5,
        slabPct: Number(slabPct) || 0,
        possDate: String(possDate || ''),
        createdAt: now,
        updatedAt: now,
      });
    }
    await logCrmActivity(req, 'crm_clients', 'Projects & RERA Rates', existing[0] ? 'UPDATE' : 'CREATE', `Saved RERA rate config for ${name}`, id);
    return res.json({ ok: true, id, data: await buildFullCrmWorkspacePayload() });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed saving project rate.' });
  }
}

export async function deleteProjectRate(req: Request, res: Response) {
  try {
    await ensureDatabaseReady();
    await db.delete(erpCrmProjectRates).where(eq(erpCrmProjectRates.id, req.params.id));
    return res.json({ ok: true, data: await buildFullCrmWorkspacePayload() });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed deleting project rate.' });
  }
}

export async function upsertUnit(req: Request, res: Response) {
  try {
    await ensureDatabaseReady();
    const id = req.params.id || req.body.id || (await nextId('UN', erpReUnits, erpReUnits.id));
    const { no, project, wing, floor, type, area, rate, status, parking, facing, buyerName } = req.body as Record<string, any>;
    if (!no || !project) return res.status(400).json({ error: 'Unit number and project are required.' });
    const now = nowIso();
    const projectId = await resolveProjectIdByName(project);
    const numArea = Number(area) || 0;
    const numRate = Number(rate) || 0;
    const basePrice = numArea * numRate;
    const existing = await db.select({ id: erpReUnits.id }).from(erpReUnits).where(eq(erpReUnits.id, id)).limit(1);

    if (existing[0]) {
      await db
        .update(erpReUnits)
        .set({
          projectId,
          projectName: project,
          unitNumber: String(no).trim(),
          towerWing: String(wing || 'A'),
          floor: Number(floor) || 0,
          configuration: String(type || '2 BHK'),
          unitType: String(type || '2 BHK'),
          carpetSqft: numArea,
          ratePerSqft: numRate,
          basePrice,
          status: String(status || 'Available'),
          parking: String(parking || ''),
          facing: String(facing || 'Standard'),
          buyerName: String(buyerName || ''),
          updatedAt: now,
        })
        .where(eq(erpReUnits.id, id));
    } else {
      await db.insert(erpReUnits).values({
        id,
        projectId,
        propertyCode: `PROP-${String(project).toUpperCase()}`,
        projectName: project,
        unitNumber: String(no).trim(),
        towerWing: String(wing || 'A'),
        floor: Number(floor) || 0,
        configuration: String(type || '2 BHK'),
        unitType: String(type || '2 BHK'),
        carpetSqft: numArea,
        ratePerSqft: numRate,
        basePrice,
        status: String(status || 'Available'),
        parking: String(parking || ''),
        facing: String(facing || 'Standard'),
        buyerName: String(buyerName || ''),
        createdAt: now,
        updatedAt: now,
      });
    }
    await logCrmActivity(req, 'crm_clients', 'Unit Inventory', existing[0] ? 'UPDATE' : 'CREATE', `Saved unit ${no} (${project})`, id);
    return res.json({ ok: true, id, data: await buildFullCrmWorkspacePayload() });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed saving unit.' });
  }
}

export async function patchUnitStatus(req: Request, res: Response) {
  try {
    await ensureDatabaseReady();
    const { id } = req.params;
    const { status, buyerName } = req.body as { status: string; buyerName?: string };
    if (!status) return res.status(400).json({ error: 'Status is required.' });
    const now = nowIso();
    if (buyerName !== undefined) {
      await db.update(erpReUnits).set({ status, buyerName, updatedAt: now }).where(eq(erpReUnits.id, id));
    } else {
      await db.update(erpReUnits).set({ status, updatedAt: now }).where(eq(erpReUnits.id, id));
    }
    return res.json({ ok: true, data: await buildFullCrmWorkspacePayload() });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed updating unit status.' });
  }
}

export async function deleteUnit(req: Request, res: Response) {
  try {
    await ensureDatabaseReady();
    await db.delete(erpReUnits).where(eq(erpReUnits.id, req.params.id));
    return res.json({ ok: true, data: await buildFullCrmWorkspacePayload() });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed deleting unit.' });
  }
}

export async function upsertLead(req: Request, res: Response) {
  try {
    await ensureDatabaseReady();
    const id = req.params.id || req.body.id || (await nextId('LD', leads, leads.id));
    const {
      name,
      mobile,
      email,
      project,
      pref,
      budget,
      budgetCr: rawBudgetCr,
      isNRI,
      isNri,
      src,
      cpName,
      stage,
      exec,
      dnd,
      next,
      date,
    } = req.body as Record<string, any>;
    if (!name || !mobile) return res.status(400).json({ error: 'Customer name and mobile are required.' });
    const now = nowIso();
    const projectName = String(project || 'Powai');
    const projectId = await resolveProjectIdByName(projectName);
    const existingRows = await db.select().from(leads).where(eq(leads.id, id)).limit(1);
    const existingRow = existingRows[0];

    let resolvedBudgetCr = Number(existingRow?.budgetCr ?? 0);
    if (budget !== undefined && budget !== null && budget !== '') {
      const n = Number(budget) || 0;
      resolvedBudgetCr = n > 1000 ? +(n / 1e7).toFixed(3) : n;
    } else if (rawBudgetCr !== undefined && rawBudgetCr !== null && rawBudgetCr !== '') {
      resolvedBudgetCr = Number(rawBudgetCr) || 0;
    }

    const resolvedIsNri =
      isNRI !== undefined
        ? isNRI
          ? 1
          : 0
        : isNri !== undefined
        ? Number(Boolean(isNri))
        : existingRow?.isNri ?? 0;

    if (existingRow) {
      await db
        .update(leads)
        .set({
          projectId,
          projectName,
          buyerName: String(name).trim(),
          phone: String(mobile).trim(),
          email: String(email ?? existingRow.email ?? ''),
          isNri: resolvedIsNri,
          source: String(src || 'Walk-in'),
          cpName: String(cpName ?? ''),
          budgetCr: resolvedBudgetCr,
          preferredUnitType: String(pref || '2 BHK'),
          stage: String(stage || 'New'),
          assignedRm: String(exec || 'Unassigned'),
          dnd: String(dnd || 'Consent given'),
          nextAction: String(next ?? ''),
          lastContacted: String(date || existingRow.lastContacted || todayIso()),
          updatedAt: now,
        })
        .where(eq(leads.id, id));
    } else {
      await db.insert(leads).values({
        id,
        projectId,
        leadCode: id,
        buyerName: String(name).trim(),
        phone: String(mobile).trim(),
        email: String(email || ''),
        isNri: resolvedIsNri,
        source: String(src || 'Walk-in'),
        budgetCr: resolvedBudgetCr,
        preferredUnitType: String(pref || '2 BHK'),
        stage: String(stage || 'New'),
        assignedRm: String(exec || 'Unassigned'),
        lastContacted: String(date || todayIso()),
        projectName,
        cpName: String(cpName || ''),
        dnd: String(dnd || 'Consent given'),
        nextAction: String(next || ''),
        createdAt: now,
        updatedAt: now,
      });
    }
    await logCrmActivity(req, 'crm_leads', 'Lead Management', existingRow ? 'UPDATE' : 'CREATE', `Saved buyer lead ${name}`, id);
    return res.json({ ok: true, id, data: await buildFullCrmWorkspacePayload() });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed saving lead.' });
  }
}

export async function deleteLead(req: Request, res: Response) {
  try {
    await ensureDatabaseReady();
    await db.delete(leads).where(eq(leads.id, req.params.id));
    await logCrmActivity(req, 'crm_leads', 'Lead Management', 'DELETE', `Deleted lead ${req.params.id}`, req.params.id);
    return res.json({ ok: true, data: await buildFullCrmWorkspacePayload() });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed deleting lead.' });
  }
}

export async function aiQualifyLead(req: Request, res: Response) {
  try {
    await ensureDatabaseReady();
    const { id } = req.params;
    const { timeline, notes } = req.body as { timeline?: string; notes?: string };
    const leadRows = await db.select().from(leads).where(eq(leads.id, id)).limit(1);
    const lead = leadRows[0];
    if (!lead) return res.status(404).json({ error: 'Lead not found.' });
    if (String(lead.dnd || '').includes('NCPR')) {
      return res.status(403).json({ error: 'Blocked by TRAI TCCCPR: Prospect is registered on NCPR / DND.' });
    }
    const now = nowIso();
    const nextStage = lead.stage === 'New' ? 'Qualified' : lead.stage;
    const nextAction = notes || `AI call completed (${timeline || '3–6 Months'}) – site gallery visit scheduled`;
    const taskId = await nextId('TK', erpCrmFollowups, erpCrmFollowups.id);
    const dueDate = addDaysIso(todayIso(), 2);

    await db.transaction(async (tx) => {
      await tx
        .update(leads)
        .set({ stage: nextStage, nextAction, updatedAt: now })
        .where(eq(leads.id, id));

      await tx.insert(erpCrmFollowups).values({
        id: taskId,
        projectId: lead.projectId,
        followupCode: taskId,
        leadId: id,
        buyerName: lead.buyerName,
        leadName: lead.buyerName,
        title: `Show flat visit (AI Qualified · ${lead.projectName || 'Site'})`,
        channel: 'Site Visit',
        scheduledDate: dueDate,
        notes: nextAction,
        status: 'Scheduled',
        done: 'No',
        createdAt: now,
        updatedAt: now,
      });
    });

    await logCrmActivity(req, 'crm_leads', 'AI Telecaller', 'UPDATE', `AI Telecaller qualified ${lead.buyerName} and scheduled site visit ${taskId}`, id);
    return res.json({ ok: true, taskId, data: await buildFullCrmWorkspacePayload() });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to sync AI qualification.' });
  }
}

export async function upsertTask(req: Request, res: Response) {
  try {
    await ensureDatabaseReady();
    const id = req.params.id || req.body.id || (await nextId('TK', erpCrmFollowups, erpCrmFollowups.id));
    const { lead, title, type, date, done, notes } = req.body as Record<string, any>;
    if (!title) return res.status(400).json({ error: 'Task description is required.' });
    const now = nowIso();
    const leadRows = await db
      .select({ id: leads.id, projectId: leads.projectId })
      .from(leads)
      .where(eq(leads.buyerName, String(lead || '')))
      .limit(1);
    const leadRow = leadRows[0];
    const isDone = done === 'Yes';
    const status = isDone ? 'Completed' : 'Scheduled';
    const existing = await db.select({ id: erpCrmFollowups.id }).from(erpCrmFollowups).where(eq(erpCrmFollowups.id, id)).limit(1);
    const resolvedNotes = String(notes !== undefined && notes !== null ? notes : title).trim();

    if (existing[0]) {
      await db
        .update(erpCrmFollowups)
        .set({
          leadId: leadRow?.id || '',
          buyerName: String(lead || ''),
          leadName: String(lead || ''),
          title: String(title).trim(),
          channel: String(type || 'Phone Call'),
          scheduledDate: String(date || todayIso()),
          notes: resolvedNotes,
          status,
          done: isDone ? 'Yes' : 'No',
          updatedAt: now,
        })
        .where(eq(erpCrmFollowups.id, id));
    } else {
      await db.insert(erpCrmFollowups).values({
        id,
        projectId: leadRow?.projectId || null,
        followupCode: id,
        leadId: leadRow?.id || '',
        buyerName: String(lead || ''),
        leadName: String(lead || ''),
        title: String(title).trim(),
        channel: String(type || 'Phone Call'),
        scheduledDate: String(date || todayIso()),
        notes: resolvedNotes,
        status,
        done: isDone ? 'Yes' : 'No',
        createdAt: now,
        updatedAt: now,
      });
    }
    return res.json({ ok: true, id, data: await buildFullCrmWorkspacePayload() });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed saving CRM task.' });
  }
}

export async function logFollowupInteraction(req: Request, res: Response) {
  try {
    await ensureDatabaseReady();
    const { leadName, channel, remarks, nextDate } = req.body as Record<string, string>;
    if (!leadName || !remarks) return res.status(400).json({ error: 'Lead and interaction notes are required.' });
    const now = nowIso();
    const leadRows = await db.select().from(leads).where(eq(leads.buyerName, leadName)).limit(1);
    const lead = leadRows[0];
    const taskId = await nextId('TK', erpCrmFollowups, erpCrmFollowups.id);
    const due = nextDate || addDaysIso(todayIso(), 2);

    await db.transaction(async (tx) => {
      if (lead) {
        const nextStage = lead.stage === 'New' ? 'Qualified' : lead.stage;
        await tx
          .update(leads)
          .set({
            nextAction: `${channel || 'Phone Call'}: ${remarks}`,
            stage: nextStage,
            updatedAt: now,
          })
          .where(eq(leads.id, lead.id));
      }
      await tx.insert(erpCrmFollowups).values({
        id: taskId,
        projectId: lead?.projectId || null,
        followupCode: taskId,
        leadId: lead?.id || '',
        buyerName: leadName,
        leadName,
        title: `Follow-up: ${remarks.slice(0, 64)}`,
        channel: channel || 'Phone Call',
        scheduledDate: due,
        notes: remarks,
        status: 'Scheduled',
        done: 'No',
        createdAt: now,
        updatedAt: now,
      });
    });
    return res.json({ ok: true, taskId, data: await buildFullCrmWorkspacePayload() });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to log interaction.' });
  }
}

export async function deleteTask(req: Request, res: Response) {
  try {
    await ensureDatabaseReady();
    await db.delete(erpCrmFollowups).where(eq(erpCrmFollowups.id, req.params.id));
    return res.json({ ok: true, data: await buildFullCrmWorkspacePayload() });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed deleting follow-up task.' });
  }
}

export async function upsertQuote(req: Request, res: Response) {
  try {
    await ensureDatabaseReady();
    const id = req.params.id || req.body.id || (await nextId('QT', quotations, quotations.id));
    const { customer, unit, gender, floorRise, parking, discount, other, status, date } = req.body as Record<string, any>;
    if (!customer || !unit) return res.status(400).json({ error: 'Customer and unit are required.' });
    const now = nowIso();
    const unitRows = await db.select().from(erpReUnits).where(eq(erpReUnits.unitNumber, unit)).limit(1);
    const unitRow = unitRows[0];
    const projRates = unitRow?.projectName
      ? await db.select().from(erpCrmProjectRates).where(eq(erpCrmProjectRates.name, unitRow.projectName)).limit(1)
      : [];
    const projRate = projRates[0];
    const cfgRows = await db.select().from(erpCrmStatutoryConfig).where(eq(erpCrmStatutoryConfig.id, 'DEFAULT')).limit(1);
    const cfgRow = cfgRows[0];

    const area = Number(unitRow?.carpetSqft || 0);
    const rate = Number(unitRow?.ratePerSqft || projRate?.rate || 0);
    const baseAv = Math.max(0, area * (rate + (Number(floorRise) || 0)) + (Number(parking) || 0) - (Number(discount) || 0));
    const isFem = gender === 'Female' || gender === 'Joint (F+F)';
    const sdPct = isFem ? Number(projRate?.stF || 5) : Number(projRate?.stM || 6);
    const gstPct = unitRow?.unitType === 'Retail Shop' ? Number(cfgRow?.gstC || 12) : Number(cfgRow?.gst || 5);
    const regCap = Number(cfgRow?.regCap || 30000);
    const projectId = await sanitizeFk(projects, projects.id, unitRow?.projectId);
    const quoteDate = String(date || todayIso());

    const existing = await db.select({ id: quotations.id }).from(quotations).where(eq(quotations.id, id)).limit(1);
    if (existing[0]) {
      await db
        .update(quotations)
        .set({
          projectId,
          buyerName: String(customer).trim(),
          unitNumber: String(unit).trim(),
          baseAgreementValue: baseAv,
          stampDutyPct: sdPct,
          registrationFee: regCap,
          gstPct,
          discountAmount: Number(discount) || 0,
          status: String(status || 'Draft'),
          quoteDate,
          gender: String(gender || 'Male'),
          floorRise: Number(floorRise) || 0,
          parking: Number(parking) || 0,
          otherCharges: Number(other) || 0,
          updatedAt: now,
        })
        .where(eq(quotations.id, id));
    } else {
      await db.insert(quotations).values({
        id,
        projectId,
        quoteNo: id,
        buyerName: String(customer).trim(),
        unitNumber: String(unit).trim(),
        baseAgreementValue: baseAv,
        stampDutyPct: sdPct,
        registrationFee: regCap,
        gstPct,
        discountAmount: Number(discount) || 0,
        validUntil: addDaysIso(quoteDate, 15),
        status: String(status || 'Draft'),
        quoteDate,
        gender: String(gender || 'Male'),
        floorRise: Number(floorRise) || 0,
        parking: Number(parking) || 0,
        otherCharges: Number(other) || 0,
        createdAt: now,
        updatedAt: now,
      });
    }
    await logCrmActivity(req, 'crm_clients', 'Cost Sheets', existing[0] ? 'UPDATE' : 'CREATE', `Saved Cost Sheet ${id} for ${customer} (${unit})`, id);
    return res.json({ ok: true, id, data: await buildFullCrmWorkspacePayload() });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed saving quote.' });
  }
}

export async function deleteQuote(req: Request, res: Response) {
  try {
    await ensureDatabaseReady();
    await db.delete(quotations).where(eq(quotations.id, req.params.id));
    return res.json({ ok: true, data: await buildFullCrmWorkspacePayload() });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed deleting quote.' });
  }
}

export async function convertQuoteToBooking(req: Request, res: Response) {
  try {
    await ensureDatabaseReady();
    const { id } = req.params;
    const qRows = await db.select().from(quotations).where(eq(quotations.id, id)).limit(1);
    const q = qRows[0];
    if (!q) return res.status(404).json({ error: 'Cost sheet not found.' });
    const uRows = await db.select().from(erpReUnits).where(eq(erpReUnits.unitNumber, q.unitNumber)).limit(1);
    const u = uRows[0];
    if (!u) return res.status(404).json({ error: `Unit ${q.unitNumber} not found in inventory.` });
    if (u.status === 'Booked' || u.status === 'Handover') {
      return res.status(400).json({ error: `Unit ${q.unitNumber} is already ${u.status}.` });
    }

    const area = Number(u.carpetSqft || 0);
    const rate = Number(u.ratePerSqft || 0);
    const av = Math.max(0, Math.round(area * (rate + (Number(q.floorRise) || 0)) + (Number(q.parking) || 0) - (Number(q.discountAmount) || 0)));
    const finalAv = av > 0 ? av : Math.round(Number(q.baseAgreementValue) || Number(u.basePrice) || 0);
    const bookingId = await nextId('BK', erpCrmBookings, erpCrmBookings.id);
    const demandId = await nextId('DEM', erpCrmTransactions, erpCrmTransactions.id);
    const now = nowIso();
    const today = todayIso();
    const rateRows = await db
      .select({ rera: erpCrmProjectRates.rera })
      .from(erpCrmProjectRates)
      .where(or(eq(erpCrmProjectRates.projectId, u.projectId || ''), eq(erpCrmProjectRates.name, u.projectName || '')))
      .limit(1);
    const validPid = await sanitizeFk(projects, projects.id, u.projectId);

    await db.transaction(async (tx) => {
      await tx.update(quotations).set({ status: 'Converted', updatedAt: now }).where(eq(quotations.id, id));
      await tx.update(erpReUnits).set({ status: 'Booked', buyerName: q.buyerName, updatedAt: now }).where(eq(erpReUnits.id, u.id));
      await tx.insert(erpCrmBookings).values({
        id: bookingId,
        projectId: validPid,
        bookingNo: bookingId,
        bookingDate: today,
        customer: q.buyerName,
        coApplicant: '—',
        unitNumber: q.unitNumber,
        av: finalAv,
        paid: 0,
        fund: 'Self-funded',
        bank: '',
        loan: 0,
        afs: 'Draft Prepared',
        approved: 'No',
        draftFile: '',
        mahaReraRegNo: rateRows[0]?.rera || '',
        createdAt: now,
        updatedAt: now,
      });

      await tx.insert(erpCrmTransactions).values({
        id: demandId,
        projectId: validPid,
        demandNo: demandId,
        bookingNo: bookingId,
        buyerName: q.buyerName,
        unitNumber: q.unitNumber,
        milestoneName: 'Booking Amount',
        milestonePct: 10,
        demandAmount: Math.round(finalAv * 0.1),
        receivedAmount: 0,
        paymentMode: '',
        bankName: '',
        dueDate: addDaysIso(today, 7),
        status: 'Demand Raised',
        projectName: u.projectName || '',
        createdAt: now,
        updatedAt: now,
      });

      await tx.update(leads).set({ stage: 'Converted', updatedAt: now }).where(eq(leads.buyerName, q.buyerName));
    });

    await logCrmActivity(req, 'crm_clients', 'Bookings & AFS', 'CREATE', `Converted Quote ${id} to Booking ${bookingId} & raised 10% demand ${demandId}`, bookingId);
    return res.json({ ok: true, bookingId, demandId, data: await buildFullCrmWorkspacePayload() });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed converting quote to booking.' });
  }
}

export async function upsertBooking(req: Request, res: Response) {
  try {
    await ensureDatabaseReady();
    const id = req.params.id || req.body.id || (await nextId('BK', erpCrmBookings, erpCrmBookings.id));
    const { customer, coApplicant, unit, av, paid, fund, bank, loan, afs, approved, draftFile, date } = req.body as Record<string, any>;
    if (!customer || !unit) return res.status(400).json({ error: 'Primary allottee and unit are required.' });
    const now = nowIso();
    const cleanUnit = String(unit).trim();
    const cleanCustomer = String(customer).trim();
    const cleanFund = String(fund || 'Self-funded');
    const cleanBank = cleanFund === 'Home loan' ? String(bank || '') : '';
    const cleanLoan = cleanFund === 'Home loan' ? Number(loan) || 0 : 0;
    const meta = await resolveProjectNameByUnit(cleanUnit);
    const existing = await db.select().from(erpCrmBookings).where(eq(erpCrmBookings.id, id)).limit(1);
    const prevBooking = existing[0];

    await db.transaction(async (tx) => {
      if (prevBooking) {
        await tx
          .update(erpCrmBookings)
          .set({
            projectId: meta.projectId,
            bookingDate: String(date || prevBooking.bookingDate || todayIso()),
            customer: cleanCustomer,
            coApplicant: String(coApplicant || '—'),
            unitNumber: cleanUnit,
            av: Number(av) || 0,
            paid: Number(paid) || 0,
            fund: cleanFund,
            bank: cleanBank,
            loan: cleanLoan,
            afs: String(afs || 'Draft Prepared'),
            approved: String(approved || 'No'),
            draftFile: String(draftFile || ''),
            updatedAt: now,
          })
          .where(eq(erpCrmBookings.id, id));
        if (prevBooking.unitNumber && prevBooking.unitNumber !== cleanUnit) {
          await tx
            .update(erpReUnits)
            .set({ status: 'Available', buyerName: '', updatedAt: now })
            .where(and(eq(erpReUnits.unitNumber, prevBooking.unitNumber), sql`${erpReUnits.status} = 'Booked'`));
        }
        await tx
          .update(erpReUnits)
          .set({ status: 'Booked', buyerName: cleanCustomer, updatedAt: now })
          .where(and(eq(erpReUnits.unitNumber, cleanUnit), sql`${erpReUnits.status} != 'Handover'`));
      } else {
        await tx.insert(erpCrmBookings).values({
          id,
          projectId: meta.projectId,
          bookingNo: id,
          bookingDate: String(date || todayIso()),
          customer: cleanCustomer,
          coApplicant: String(coApplicant || '—'),
          unitNumber: cleanUnit,
          av: Number(av) || 0,
          paid: Number(paid) || 0,
          fund: cleanFund,
          bank: cleanBank,
          loan: cleanLoan,
          afs: String(afs || 'Draft Prepared'),
          approved: String(approved || 'No'),
          draftFile: String(draftFile || ''),
          createdAt: now,
          updatedAt: now,
        });
        await tx
          .update(erpReUnits)
          .set({ status: 'Booked', buyerName: cleanCustomer, updatedAt: now })
          .where(and(eq(erpReUnits.unitNumber, cleanUnit), sql`${erpReUnits.status} != 'Handover'`));
      }
    });
    await logCrmActivity(req, 'crm_clients', 'Bookings & AFS', prevBooking ? 'UPDATE' : 'CREATE', `Saved booking ${id} for ${cleanCustomer} (${cleanUnit})`, id);
    return res.json({ ok: true, id, data: await buildFullCrmWorkspacePayload() });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed saving booking.' });
  }
}

export async function deleteBooking(req: Request, res: Response) {
  try {
    await ensureDatabaseReady();
    const rows = await db
      .select({ unitNumber: erpCrmBookings.unitNumber, customer: erpCrmBookings.customer })
      .from(erpCrmBookings)
      .where(eq(erpCrmBookings.id, req.params.id))
      .limit(1);
    const bk = rows[0];
    const now = nowIso();
    await db.transaction(async (tx) => {
      await tx.delete(erpCrmBookings).where(eq(erpCrmBookings.id, req.params.id));
      if (bk?.unitNumber) {
        const remaining = await tx
          .select({ id: erpCrmBookings.id })
          .from(erpCrmBookings)
          .where(eq(erpCrmBookings.unitNumber, bk.unitNumber))
          .limit(1);
        if (!remaining[0]) {
          await tx
            .update(erpReUnits)
            .set({ status: 'Available', buyerName: '', updatedAt: now })
            .where(and(eq(erpReUnits.unitNumber, bk.unitNumber), sql`${erpReUnits.status} = 'Booked'`));
        }
      }
    });
    await logCrmActivity(req, 'crm_clients', 'Bookings & AFS', 'DELETE', `Deleted booking ${req.params.id}`, req.params.id);
    return res.json({ ok: true, data: await buildFullCrmWorkspacePayload() });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed deleting booking.' });
  }
}

export async function raiseNextMilestoneDemand(req: Request, res: Response) {
  try {
    await ensureDatabaseReady();
    const { id } = req.params;
    const bRows = await db.select().from(erpCrmBookings).where(eq(erpCrmBookings.id, id)).limit(1);
    const b = bRows[0];
    if (!b) return res.status(404).json({ error: 'Booking not found.' });

    const existingDemands = await db
      .select({ milestoneName: erpCrmTransactions.milestoneName })
      .from(erpCrmTransactions)
      .where(eq(erpCrmTransactions.unitNumber, b.unitNumber));
    const existingSet = new Set(existingDemands.map((d) => d.milestoneName));
    const nextIdx = MILESTONE_PLAN.findIndex(([name]) => !existingSet.has(name));
    if (nextIdx < 0) {
      return res.status(400).json({ error: 'All 10 construction milestones have already been demanded for this unit.' });
    }
    const cumPct = MILESTONE_PLAN.slice(0, nextIdx + 1).reduce((s, x) => s + x[1], 0);
    if (cumPct > 10 && b.afs !== 'Registered at SRO') {
      return res.status(422).json({
        error: `MahaRERA Sec 13 Block: Register Agreement for Sale at SRO before demanding >10% (Cumulative ${cumPct}%).`,
      });
    }

    const [milestoneName, pct] = MILESTONE_PLAN[nextIdx];
    const demandAmount = Math.round((Number(b.av) || 0) * (pct / 100));
    const demandId = await nextId('DEM', erpCrmTransactions, erpCrmTransactions.id);
    const now = nowIso();
    const meta = await resolveProjectNameByUnit(b.unitNumber, b.projectId);

    await db.insert(erpCrmTransactions).values({
      id: demandId,
      projectId: meta.projectId,
      demandNo: demandId,
      bookingNo: b.bookingNo || b.id,
      buyerName: b.customer,
      unitNumber: b.unitNumber,
      milestoneName,
      milestonePct: pct,
      demandAmount,
      receivedAmount: 0,
      paymentMode: '',
      bankName: '',
      dueDate: addDaysIso(todayIso(), 15),
      status: 'Demand Raised',
      projectName: meta.projectName,
      createdAt: now,
      updatedAt: now,
    });

    await logCrmActivity(req, 'crm_communication', 'Collections & Escrow', 'CREATE', `Raised milestone demand ${demandId}: ${milestoneName} (${pct}%) for ${b.unitNumber}`, demandId);
    return res.json({ ok: true, demandId, milestoneName, pct, data: await buildFullCrmWorkspacePayload() });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed raising milestone demand.' });
  }
}

export async function upsertLoan(req: Request, res: Response) {
  try {
    await ensureDatabaseReady();
    const id = req.params.id || req.body.id || (await nextId('LN', erpCrmLoans, erpCrmLoans.id));
    const { bookingId, customer, unit, bank, dsa, sanctioned, disbursed, noc, tripartite, status } = req.body as Record<string, any>;
    if (!bank || !customer) return res.status(400).json({ error: 'Customer and bank are required.' });
    const now = nowIso();
    const meta = await resolveProjectNameByUnit(unit);
    const existing = await db.select({ id: erpCrmLoans.id }).from(erpCrmLoans).where(eq(erpCrmLoans.id, id)).limit(1);

    if (existing[0]) {
      await db
        .update(erpCrmLoans)
        .set({
          projectId: meta.projectId,
          bookingId: String(bookingId || ''),
          customer: String(customer).trim(),
          unitNumber: String(unit || ''),
          bank: String(bank).trim(),
          dsa: String(dsa || ''),
          sanctioned: Number(sanctioned) || 0,
          disbursed: Number(disbursed) || 0,
          noc: String(noc || 'Pending'),
          tripartite: String(tripartite || 'Pending'),
          status: String(status || 'Sanctioned'),
          updatedAt: now,
        })
        .where(eq(erpCrmLoans.id, id));
    } else {
      await db.insert(erpCrmLoans).values({
        id,
        projectId: meta.projectId,
        bookingId: String(bookingId || ''),
        customer: String(customer).trim(),
        unitNumber: String(unit || ''),
        bank: String(bank).trim(),
        dsa: String(dsa || ''),
        sanctioned: Number(sanctioned) || 0,
        disbursed: Number(disbursed) || 0,
        noc: String(noc || 'Pending'),
        tripartite: String(tripartite || 'Pending'),
        status: String(status || 'Sanctioned'),
        createdAt: now,
        updatedAt: now,
      });
    }
    await logCrmActivity(req, 'crm_clients', 'Home Loans & Bank NOC', existing[0] ? 'UPDATE' : 'CREATE', `Saved home loan ${id} (${bank}) for ${customer}`, id);
    return res.json({ ok: true, id, data: await buildFullCrmWorkspacePayload() });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed saving home loan.' });
  }
}

export async function deleteLoan(req: Request, res: Response) {
  try {
    await ensureDatabaseReady();
    await db.delete(erpCrmLoans).where(eq(erpCrmLoans.id, req.params.id));
    return res.json({ ok: true, data: await buildFullCrmWorkspacePayload() });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed deleting home loan.' });
  }
}

export async function upsertCustomer(req: Request, res: Response) {
  try {
    await ensureDatabaseReady();
    const id = req.params.id || req.body.id || (await nextId('CU', clients, clients.id));
    const { name, type, pan, aadhaar4, mobile, email, city, gender, kyc, projectId } = req.body as Record<string, any>;
    if (!name || !pan) return res.status(400).json({ error: 'Full name and PAN number are required.' });
    const now = nowIso();
    const validPid = await sanitizeFk(projects, projects.id, projectId || 'PRJ-MUM-WORLI-200');
    const existing = await db.select({ id: clients.id }).from(clients).where(eq(clients.id, id)).limit(1);

    if (existing[0]) {
      await db
        .update(clients)
        .set({
          name: String(name).trim(),
          residencyType: String(type || 'Resident'),
          clientType: String(type || 'Resident'),
          pan: String(pan).trim().toUpperCase(),
          aadhaar4: String(aadhaar4 || ''),
          phone: String(mobile || ''),
          email: String(email || ''),
          city: String(city || 'Mumbai'),
          gender: String(gender || 'Male'),
          kyc: String(kyc || 'Verified'),
          updatedAt: now,
        })
        .where(eq(clients.id, id));
    } else {
      await db.insert(clients).values({
        id,
        projectId: validPid,
        clientCode: id,
        name: String(name).trim(),
        companyName: '',
        email: String(email || ''),
        phone: String(mobile || ''),
        pan: String(pan).trim().toUpperCase(),
        city: String(city || 'Mumbai'),
        clientType: String(type || 'Resident'),
        residencyType: String(type || 'Resident'),
        aadhaar4: String(aadhaar4 || ''),
        gender: String(gender || 'Male'),
        kyc: String(kyc || 'Verified'),
        assignedRm: 'Rohan Deshmukh',
        status: 'Active',
        createdAt: now,
        updatedAt: now,
      });
    }
    await logCrmActivity(req, 'crm_clients', 'Customer 360°', existing[0] ? 'UPDATE' : 'CREATE', `Saved customer KYC profile ${name}`, id);
    return res.json({ ok: true, id, data: await buildFullCrmWorkspacePayload() });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed saving customer.' });
  }
}

export async function deleteCustomer(req: Request, res: Response) {
  try {
    await ensureDatabaseReady();
    await db.delete(clients).where(eq(clients.id, req.params.id));
    return res.json({ ok: true, data: await buildFullCrmWorkspacePayload() });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed deleting customer.' });
  }
}

export async function upsertCollection(req: Request, res: Response) {
  try {
    await ensureDatabaseReady();
    const id = req.params.id || req.body.id || (await nextId('DEM', erpCrmTransactions, erpCrmTransactions.id));
    const { customer, unit, milestone, amount, due, mode, txn, file, status } = req.body as Record<string, any>;
    if (!customer || !unit) return res.status(400).json({ error: 'Customer and unit are required.' });
    const now = nowIso();
    const meta = await resolveProjectNameByUnit(unit);
    const numAmount = Number(amount) || 0;
    const st = String(status || 'Demand Raised');
    const receivedAmt = st === 'Verified' || st === 'Cleared to RERA Escrow' ? numAmount : 0;
    const existing = await db.select({ id: erpCrmTransactions.id }).from(erpCrmTransactions).where(eq(erpCrmTransactions.id, id)).limit(1);

    await db.transaction(async (tx) => {
      if (existing[0]) {
        await tx
          .update(erpCrmTransactions)
          .set({
            projectId: meta.projectId,
            projectName: meta.projectName,
            buyerName: String(customer).trim(),
            unitNumber: String(unit).trim(),
            milestoneName: String(milestone || 'Booking Amount'),
            demandAmount: numAmount,
            receivedAmount: receivedAmt,
            dueDate: String(due || todayIso()),
            paymentMode: String(mode || ''),
            txnRef: String(txn || ''),
            proofFile: String(file || ''),
            status: st,
            updatedAt: now,
          })
          .where(eq(erpCrmTransactions.id, id));
      } else {
        await tx.insert(erpCrmTransactions).values({
          id,
          projectId: meta.projectId,
          demandNo: id,
          bookingNo: '',
          buyerName: String(customer).trim(),
          unitNumber: String(unit).trim(),
          milestoneName: String(milestone || 'Booking Amount'),
          milestonePct: 10,
          demandAmount: numAmount,
          receivedAmount: receivedAmt,
          paymentMode: String(mode || ''),
          bankName: '',
          dueDate: String(due || todayIso()),
          status: st,
          txnRef: String(txn || ''),
          proofFile: String(file || ''),
          projectName: meta.projectName,
          createdAt: now,
          updatedAt: now,
        });
      }
      await recomputeBookingPaid(tx, String(unit).trim(), String(customer).trim());
    });
    await logCrmActivity(req, 'crm_communication', 'Collections & Escrow', existing[0] ? 'UPDATE' : 'CREATE', `Saved demand/receipt ${id} (${unit})`, id);
    return res.json({ ok: true, id, data: await buildFullCrmWorkspacePayload() });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed saving collection.' });
  }
}

export async function verifyCollection(req: Request, res: Response) {
  try {
    await ensureDatabaseReady();
    const { id } = req.params;
    const rows = await db.select().from(erpCrmTransactions).where(eq(erpCrmTransactions.id, id)).limit(1);
    const c = rows[0];
    if (!c) return res.status(404).json({ error: 'Demand record not found.' });
    const now = nowIso();
    const mode = c.paymentMode || 'NEFT/RTGS';
    const txnRef = c.txnRef || `UTR${Date.now().toString().slice(-8)}`;

    await db.transaction(async (tx) => {
      await tx
        .update(erpCrmTransactions)
        .set({
          status: 'Verified',
          receivedAmount: c.demandAmount,
          paymentMode: mode,
          txnRef,
          updatedAt: now,
        })
        .where(eq(erpCrmTransactions.id, id));
      await recomputeBookingPaid(tx, c.unitNumber, c.buyerName);
    });
    await logCrmActivity(req, 'crm_communication', 'Collections & Escrow', 'UPDATE', `Verified receipt ${id} (UTR ${txnRef}) & credited booking ledger`, id);
    return res.json({ ok: true, data: await buildFullCrmWorkspacePayload() });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed verifying receipt.' });
  }
}

export async function deleteCollection(req: Request, res: Response) {
  try {
    await ensureDatabaseReady();
    const rows = await db
      .select({ unitNumber: erpCrmTransactions.unitNumber, buyerName: erpCrmTransactions.buyerName })
      .from(erpCrmTransactions)
      .where(eq(erpCrmTransactions.id, req.params.id))
      .limit(1);
    const c = rows[0];
    await db.transaction(async (tx) => {
      await tx.delete(erpCrmTransactions).where(eq(erpCrmTransactions.id, req.params.id));
      if (c?.unitNumber) await recomputeBookingPaid(tx, c.unitNumber, c.buyerName);
    });
    return res.json({ ok: true, data: await buildFullCrmWorkspacePayload() });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed deleting collection.' });
  }
}

export async function upsertHandover(req: Request, res: Response) {
  try {
    await ensureDatabaseReady();
    const id = req.params.id || req.body.id || (await nextId('HO', erpCrmHandovers, erpCrmHandovers.id));
    const { unit, customer, dues, oc, elec, fire, status, keyHandoverDate } = req.body as Record<string, any>;
    if (!unit || !customer) return res.status(400).json({ error: 'Unit and allottee are required.' });
    const now = nowIso();
    const meta = await resolveProjectNameByUnit(unit);
    const gatesOk = String(dues || '').startsWith('Cleared') && oc === 'Received' && elec === 'Meter Installed' && fire === 'NOC Issued';
    let finalStatus = String(status || 'Not Ready');
    let lockWarning = false;
    if (finalStatus !== 'Not Ready' && !gatesOk) {
      finalStatus = 'Not Ready';
      lockWarning = true;
    }

    const existing = await db.select({ id: erpCrmHandovers.id }).from(erpCrmHandovers).where(eq(erpCrmHandovers.id, id)).limit(1);
    await db.transaction(async (tx) => {
      if (existing[0]) {
        await tx
          .update(erpCrmHandovers)
          .set({
            projectId: meta.projectId,
            unitNumber: String(unit).trim(),
            customer: String(customer).trim(),
            dues: String(dues || 'Pending'),
            oc: String(oc || 'Pending'),
            elec: String(elec || 'Pending'),
            fire: String(fire || 'Pending'),
            status: finalStatus,
            keyHandoverDate: String(keyHandoverDate || ''),
            updatedAt: now,
          })
          .where(eq(erpCrmHandovers.id, id));
      } else {
        await tx.insert(erpCrmHandovers).values({
          id,
          projectId: meta.projectId,
          unitNumber: String(unit).trim(),
          customer: String(customer).trim(),
          dues: String(dues || 'Pending'),
          oc: String(oc || 'Pending'),
          elec: String(elec || 'Pending'),
          fire: String(fire || 'Pending'),
          status: finalStatus,
          keyHandoverDate: String(keyHandoverDate || ''),
          createdAt: now,
          updatedAt: now,
        });
      }
      if (finalStatus === 'Possession Given') {
        await tx.update(erpReUnits).set({ status: 'Handover', updatedAt: now }).where(eq(erpReUnits.unitNumber, String(unit).trim()));
      }
    });
    return res.json({ ok: true, id, lockWarning, data: await buildFullCrmWorkspacePayload() });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed saving handover.' });
  }
}

export async function deleteHandover(req: Request, res: Response) {
  try {
    await ensureDatabaseReady();
    await db.delete(erpCrmHandovers).where(eq(erpCrmHandovers.id, req.params.id));
    return res.json({ ok: true, data: await buildFullCrmWorkspacePayload() });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed deleting handover.' });
  }
}

export async function upsertTicket(req: Request, res: Response) {
  try {
    await ensureDatabaseReady();
    const id = req.params.id || req.body.id || (await nextId('TCK', erpCrmTickets, erpCrmTickets.id));
    const { customer, unit, cat, desc: ticketDesc, staff, date, priority, status } = req.body as Record<string, any>;
    if (!ticketDesc || !unit) return res.status(400).json({ error: 'Unit and issue description are required.' });
    const now = nowIso();
    const meta = await resolveProjectNameByUnit(unit);
    const existing = await db.select({ id: erpCrmTickets.id }).from(erpCrmTickets).where(eq(erpCrmTickets.id, id)).limit(1);

    if (existing[0]) {
      await db
        .update(erpCrmTickets)
        .set({
          projectId: meta.projectId,
          unitNumber: String(unit).trim(),
          customer: String(customer || ''),
          cat: String(cat || 'Other'),
          desc: String(ticketDesc).trim(),
          staff: String(staff || ''),
          reportedDate: String(date || todayIso()),
          priority: String(priority || 'Normal'),
          status: String(status || 'Open'),
          updatedAt: now,
        })
        .where(eq(erpCrmTickets.id, id));
    } else {
      await db.insert(erpCrmTickets).values({
        id,
        projectId: meta.projectId,
        ticketNo: id,
        unitNumber: String(unit).trim(),
        customer: String(customer || ''),
        cat: String(cat || 'Other'),
        desc: String(ticketDesc).trim(),
        staff: String(staff || ''),
        reportedDate: String(date || todayIso()),
        priority: String(priority || 'Normal'),
        status: String(status || 'Open'),
        createdAt: now,
        updatedAt: now,
      });
    }
    await logCrmActivity(req, 'crm_communication', 'Snags & DLP', existing[0] ? 'UPDATE' : 'CREATE', `Saved DLP ticket ${id} (${unit})`, id);
    return res.json({ ok: true, id, data: await buildFullCrmWorkspacePayload() });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed saving DLP ticket.' });
  }
}

export async function deleteTicket(req: Request, res: Response) {
  try {
    await ensureDatabaseReady();
    await db.delete(erpCrmTickets).where(eq(erpCrmTickets.id, req.params.id));
    return res.json({ ok: true, data: await buildFullCrmWorkspacePayload() });
  } catch (err: unknown) {
    return res.status(500).json({ error: err instanceof Error ? err.message : 'Failed deleting DLP ticket.' });
  }
}
