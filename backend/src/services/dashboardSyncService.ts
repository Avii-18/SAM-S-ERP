import { and, asc, desc, eq, inArray, ne, sql } from 'drizzle-orm';
import { db, ensureDatabaseReady, rowsToSnake, toSnakeRow } from '../config/database.ts';
import {
  approvals,
  bimProgressSnapshots,
  clientContacts,
  clients,
  dailyProgressReports,
  departments,
  employeeRecords,
  erpAttendance,
  erpBoqItems,
  erpCrmBookings,
  erpCrmFollowups,
  erpCrmHandovers,
  erpCrmLoans,
  erpCrmOpportunities,
  erpCrmProjectRates,
  erpCrmStatutoryConfig,
  erpCrmTickets,
  erpCrmTransactions,
  erpDocuments,
  erpEquipmentMaintenance,
  erpLeaveRequests,
  erpMbEntries,
  erpPayroll,
  erpReProperties,
  erpReSalesRentals,
  erpReUnits,
  erpStockTransactions,
  erpSubcontractors,
  erpTenders,
  erpVariationOrders,
  erpWorkOrders,
  hseRecords,
  invoices,
  leads,
  materialConsumption,
  materials,
  payments,
  procurementRequests,
  projectBuildings,
  projectDocuments,
  projectMilestones,
  projectSchedules,
  projects,
  purchaseOrders,
  qualityInspections,
  quotations,
  siteEmployees,
  siteEquipment,
  siteExpenses,
  tasks,
  vendors,
} from '../../../src/db/schema.ts';

export interface ErpDashboardSyncSummary {
  counts: {
    projects: number;
    departments: number;
    employees: number;
    vendors: number;
    boqItems: number;
    tenders: number;
    variationOrders: number;
    raBills: number;
    mbEntries: number;
    companyExpenses: number;
    siteExpenses: number;
    materialRequisitions: number;
    purchaseOrders: number;
    yardStock: number;
    stockTransactions: number;
    workOrders: number;
    assets: number;
    dprs: number;
    workforceLabour: number;
    subcontractors: number;
    materialConsumption: number;
    documents: number;
    qaqcRecords: number;
    hseRecords: number;
    milestones: number;
    wbsPhases: number;
    approvalsPending: number;
    approvalsTotal: number;
    crmClients: number;
    crmLeads: number;
    crmContacts: number;
    crmFollowups: number;
    crmOpportunities: number;
    crmQuotations: number;
    crmTransactions: number;
    reProperties: number;
    reUnits: number;
    reSalesRentals: number;
    rePayments: number;
    projectBuildings: number;
    projectTasks: number;
    projectTasksPending: number;
    projectDocuments: number;
  };
  financials: {
    totalBOQValueINR: number;
    totalRABilledINR: number;
    totalPOValueINR: number;
    totalWorkOrderValueINR: number;
    totalCompanyExpensesINR: number;
    totalSiteExpensesINR: number;
    totalPayrollINR: number;
    totalCrmDemandINR: number;
    totalCrmReceivedINR: number;
    totalRePaymentsINR: number;
  };
  updatedAt: string;
}

async function countRows(table: any, projectId?: string, extraCond?: any): Promise<number> {
  const conds: any[] = [];
  if (projectId && projectId !== 'ALL' && table.projectId) {
    conds.push(eq(table.projectId, projectId));
  }
  if (extraCond) conds.push(extraCond);
  const query = db.select({ cnt: sql<number>`COUNT(*)::int` }).from(table);
  const rows = conds.length > 0 ? await query.where(and(...conds)) : await query;
  return Number(rows[0]?.cnt || 0);
}

async function sumExpr(table: any, expr: any, projectId?: string, extraCond?: any): Promise<number> {
  const conds: any[] = [];
  if (projectId && projectId !== 'ALL' && table.projectId) {
    conds.push(eq(table.projectId, projectId));
  }
  if (extraCond) conds.push(extraCond);
  const query = db.select({ total: sql<number>`COALESCE(${expr}, 0)::double precision` }).from(table);
  const rows = conds.length > 0 ? await query.where(and(...conds)) : await query;
  return Number(rows[0]?.total || 0);
}

export async function getDashboardSyncSummary(projectId?: string): Promise<ErpDashboardSyncSummary> {
  await ensureDatabaseReady();
  const pid = projectId && projectId !== 'ALL' ? projectId : undefined;

  const [
    projectsCount,
    departmentsCount,
    employeesCount,
    vendorsCount,
    boqItemsCount,
    tendersCount,
    variationOrdersCount,
    raBillsCount,
    mbEntriesCount,
    companyExpensesCount,
    siteExpensesCount,
    materialRequisitionsCount,
    purchaseOrdersCount,
    yardStockCount,
    stockTransactionsCount,
    workOrdersCount,
    assetsCount,
    dprsCount,
    workforceLabourCount,
    subcontractorsCount,
    materialConsumptionCount,
    documentsCount,
    qaqcRecordsCount,
    hseRecordsCount,
    milestonesCount,
    wbsPhasesCount,
    approvalsPendingCount,
    approvalsTotalCount,
    crmClientsCount,
    crmLeadsCount,
    crmContactsCount,
    crmFollowupsCount,
    crmOpportunitiesCount,
    crmQuotationsCount,
    crmTransactionsCount,
    rePropertiesCount,
    reUnitsCount,
    reSalesRentalsCount,
    rePaymentsCount,
    projectBuildingsCount,
    projectTasksCount,
    projectTasksPendingCount,
    projectDocumentsCount,
    totalBOQValueINR,
    totalRABilledINR,
    totalPOValueINR,
    totalWorkOrderValueINR,
    totalCompanyExpensesINR,
    totalSiteExpensesINR,
    totalPayrollINR,
    totalCrmDemandINR,
    totalCrmReceivedINR,
    totalRePaymentsINR,
  ] = await Promise.all([
    countRows(projects),
    countRows(departments),
    countRows(employeeRecords, pid),
    countRows(vendors, pid),
    countRows(erpBoqItems, pid),
    countRows(erpTenders, pid),
    countRows(erpVariationOrders, pid),
    countRows(invoices, pid),
    countRows(erpMbEntries, pid),
    countRows(siteExpenses, pid, eq(siteExpenses.expenseScope, 'COMPANY')),
    countRows(siteExpenses, pid, eq(siteExpenses.expenseScope, 'SITE')),
    countRows(procurementRequests, pid),
    countRows(purchaseOrders, pid),
    countRows(materials),
    countRows(erpStockTransactions, pid),
    countRows(erpWorkOrders, pid),
    countRows(siteEquipment, pid),
    countRows(dailyProgressReports, pid),
    countRows(siteEmployees, pid),
    countRows(erpSubcontractors, pid),
    countRows(materialConsumption, pid),
    countRows(erpDocuments, pid),
    countRows(qualityInspections, pid),
    countRows(hseRecords, pid),
    countRows(projectMilestones, pid),
    countRows(projectSchedules, pid),
    countRows(approvals, pid, inArray(approvals.status, ['Pending Approval', 'Under Scrutiny', 'Action Needed'])),
    countRows(approvals, pid),
    countRows(clients, pid),
    countRows(leads, pid),
    countRows(clientContacts, pid),
    countRows(erpCrmFollowups, pid),
    countRows(erpCrmOpportunities, pid),
    countRows(quotations, pid),
    countRows(erpCrmTransactions, pid),
    countRows(erpReProperties, pid),
    countRows(erpReUnits, pid),
    countRows(erpReSalesRentals, pid),
    countRows(payments, pid),
    countRows(projectBuildings, pid),
    countRows(tasks, pid),
    countRows(tasks, pid, ne(tasks.status, 'Completed')),
    countRows(projectDocuments, pid),
    sumExpr(erpBoqItems, sql`SUM(${erpBoqItems.boqQty} * ${erpBoqItems.rate})`, pid),
    sumExpr(invoices, sql`SUM(${invoices.grossValue})`, pid),
    sumExpr(purchaseOrders, sql`SUM(${purchaseOrders.baseAmount} * (1 + (${purchaseOrders.cgstPct} + ${purchaseOrders.sgstPct}) / 100.0))`, pid),
    sumExpr(erpWorkOrders, sql`SUM(${erpWorkOrders.contractValue})`, pid),
    sumExpr(siteExpenses, sql`SUM(${siteExpenses.amount} + ${siteExpenses.gstAmount})`, pid, eq(siteExpenses.expenseScope, 'COMPANY')),
    sumExpr(siteExpenses, sql`SUM(${siteExpenses.amount} + ${siteExpenses.gstAmount})`, pid, eq(siteExpenses.expenseScope, 'SITE')),
    sumExpr(erpPayroll, sql`SUM(${erpPayroll.netSalary})`, pid),
    sumExpr(erpCrmTransactions, sql`SUM(${erpCrmTransactions.demandAmount})`, pid),
    sumExpr(erpCrmTransactions, sql`SUM(${erpCrmTransactions.receivedAmount})`, pid),
    sumExpr(payments, sql`SUM(${payments.amount})`, pid),
  ]);

  return {
    counts: {
      projects: projectsCount,
      departments: departmentsCount,
      employees: employeesCount,
      vendors: vendorsCount,
      boqItems: boqItemsCount,
      tenders: tendersCount,
      variationOrders: variationOrdersCount,
      raBills: raBillsCount,
      mbEntries: mbEntriesCount,
      companyExpenses: companyExpensesCount,
      siteExpenses: siteExpensesCount,
      materialRequisitions: materialRequisitionsCount,
      purchaseOrders: purchaseOrdersCount,
      yardStock: yardStockCount,
      stockTransactions: stockTransactionsCount,
      workOrders: workOrdersCount,
      assets: assetsCount,
      dprs: dprsCount,
      workforceLabour: workforceLabourCount,
      subcontractors: subcontractorsCount,
      materialConsumption: materialConsumptionCount,
      documents: documentsCount,
      qaqcRecords: qaqcRecordsCount,
      hseRecords: hseRecordsCount,
      milestones: milestonesCount,
      wbsPhases: wbsPhasesCount,
      approvalsPending: approvalsPendingCount,
      approvalsTotal: approvalsTotalCount,
      crmClients: crmClientsCount,
      crmLeads: crmLeadsCount,
      crmContacts: crmContactsCount,
      crmFollowups: crmFollowupsCount,
      crmOpportunities: crmOpportunitiesCount,
      crmQuotations: crmQuotationsCount,
      crmTransactions: crmTransactionsCount,
      reProperties: rePropertiesCount,
      reUnits: reUnitsCount,
      reSalesRentals: reSalesRentalsCount,
      rePayments: rePaymentsCount,
      projectBuildings: projectBuildingsCount,
      projectTasks: projectTasksCount,
      projectTasksPending: projectTasksPendingCount,
      projectDocuments: projectDocumentsCount,
    },
    financials: {
      totalBOQValueINR,
      totalRABilledINR,
      totalPOValueINR,
      totalWorkOrderValueINR,
      totalCompanyExpensesINR,
      totalSiteExpensesINR,
      totalPayrollINR,
      totalCrmDemandINR,
      totalCrmReceivedINR,
      totalRePaymentsINR,
    },
    updatedAt: new Date().toISOString(),
  };
}

export async function getSynchronizedErpRecords(projectId?: string) {
  await ensureDatabaseReady();
  const pid = projectId && projectId !== 'ALL' ? projectId : undefined;
  const byProj = (tbl: any, q: any) => (pid && tbl.projectId ? q.where(eq(tbl.projectId, pid)) : q);

  const [
    projectsRegistry,
    deptRows,
    empRows,
    attendanceRows,
    payrollRows,
    leaveRows,
    vendorRows,
    expenseRows,
    boqRows,
    tenderRows,
    voRows,
    raBillRows,
    mbRows,
    mrRows,
    poRows,
    yardRows,
    stockTxnRows,
    woRows,
    assetRows,
    maintRows,
    dprRows,
    labourRows,
    subRows,
    matConsRows,
    docRows,
    qaqcRows,
    hseRows,
    wbsRows,
    milestoneRows,
    approvalRows,
    crmClientRows,
    crmLeadRows,
    crmContactRows,
    crmFollowupRows,
    crmOppRows,
    crmQuoteRows,
    crmTxnRows,
    crmBookingRows,
    crmLoanRows,
    crmHandoverRows,
    crmTicketRows,
    crmRateRows,
    crmConfigRows,
    rePropRows,
    reUnitRows,
    reSalesRows,
    rePayRows,
    bldgRows,
    taskRows,
    projDocRows,
    bimSnapRows,
    summary,
  ] = await Promise.all([
    db.select().from(projects).orderBy(asc(projects.code)),
    db.select().from(departments).orderBy(asc(departments.name)),
    byProj(employeeRecords, db.select().from(employeeRecords)).orderBy(desc(employeeRecords.updatedAt)),
    byProj(erpAttendance, db.select().from(erpAttendance)).orderBy(desc(erpAttendance.attendanceDate), desc(erpAttendance.updatedAt)),
    byProj(erpPayroll, db.select().from(erpPayroll)).orderBy(desc(erpPayroll.updatedAt)),
    byProj(erpLeaveRequests, db.select().from(erpLeaveRequests)).orderBy(desc(erpLeaveRequests.updatedAt)),
    byProj(vendors, db.select().from(vendors)).orderBy(desc(vendors.updatedAt)),
    byProj(siteExpenses, db.select().from(siteExpenses)).orderBy(desc(siteExpenses.expenseDate), desc(siteExpenses.updatedAt)),
    byProj(erpBoqItems, db.select().from(erpBoqItems)).orderBy(desc(erpBoqItems.updatedAt)),
    byProj(erpTenders, db.select().from(erpTenders)).orderBy(desc(erpTenders.updatedAt)),
    byProj(erpVariationOrders, db.select().from(erpVariationOrders)).orderBy(desc(erpVariationOrders.updatedAt)),
    byProj(invoices, db.select().from(invoices)).orderBy(desc(invoices.updatedAt)),
    byProj(erpMbEntries, db.select().from(erpMbEntries)).orderBy(desc(erpMbEntries.updatedAt)),
    byProj(procurementRequests, db.select().from(procurementRequests)).orderBy(desc(procurementRequests.updatedAt)),
    byProj(purchaseOrders, db.select().from(purchaseOrders)).orderBy(desc(purchaseOrders.updatedAt)),
    byProj(materials, db.select().from(materials)).orderBy(desc(materials.updatedAt)),
    byProj(erpStockTransactions, db.select().from(erpStockTransactions)).orderBy(desc(erpStockTransactions.txnDate), desc(erpStockTransactions.updatedAt)),
    byProj(erpWorkOrders, db.select().from(erpWorkOrders)).orderBy(desc(erpWorkOrders.updatedAt)),
    byProj(siteEquipment, db.select().from(siteEquipment)).orderBy(desc(siteEquipment.updatedAt)),
    byProj(erpEquipmentMaintenance, db.select().from(erpEquipmentMaintenance)).orderBy(desc(erpEquipmentMaintenance.scheduledDate)),
    byProj(dailyProgressReports, db.select().from(dailyProgressReports)).orderBy(desc(dailyProgressReports.dprDate), desc(dailyProgressReports.updatedAt)),
    byProj(siteEmployees, db.select().from(siteEmployees)).orderBy(desc(siteEmployees.updatedAt)),
    byProj(erpSubcontractors, db.select().from(erpSubcontractors)).orderBy(desc(erpSubcontractors.updatedAt)),
    byProj(materialConsumption, db.select().from(materialConsumption)).orderBy(desc(materialConsumption.logDate)),
    byProj(erpDocuments, db.select().from(erpDocuments)).orderBy(desc(erpDocuments.issueDate), desc(erpDocuments.updatedAt)),
    byProj(qualityInspections, db.select().from(qualityInspections)).orderBy(desc(qualityInspections.inspectionDate), desc(qualityInspections.updatedAt)),
    byProj(hseRecords, db.select().from(hseRecords)).orderBy(desc(hseRecords.recordDate), desc(hseRecords.updatedAt)),
    byProj(projectSchedules, db.select().from(projectSchedules)).orderBy(asc(projectSchedules.wbsCode)),
    byProj(projectMilestones, db.select().from(projectMilestones)).orderBy(asc(projectMilestones.baselineMonth)),
    byProj(approvals, db.select().from(approvals)).orderBy(desc(approvals.submittedDate), desc(approvals.updatedAt)),
    byProj(clients, db.select().from(clients)).orderBy(desc(clients.updatedAt)),
    byProj(leads, db.select().from(leads)).orderBy(desc(leads.updatedAt)),
    byProj(clientContacts, db.select().from(clientContacts)).orderBy(desc(clientContacts.updatedAt)),
    byProj(erpCrmFollowups, db.select().from(erpCrmFollowups)).orderBy(asc(erpCrmFollowups.scheduledDate), desc(erpCrmFollowups.updatedAt)),
    byProj(erpCrmOpportunities, db.select().from(erpCrmOpportunities)).orderBy(desc(erpCrmOpportunities.updatedAt)),
    byProj(quotations, db.select().from(quotations)).orderBy(desc(quotations.updatedAt)),
    byProj(erpCrmTransactions, db.select().from(erpCrmTransactions)).orderBy(asc(erpCrmTransactions.dueDate), desc(erpCrmTransactions.updatedAt)),
    byProj(erpCrmBookings, db.select().from(erpCrmBookings)).orderBy(desc(erpCrmBookings.bookingDate), desc(erpCrmBookings.updatedAt)),
    byProj(erpCrmLoans, db.select().from(erpCrmLoans)).orderBy(desc(erpCrmLoans.updatedAt)),
    byProj(erpCrmHandovers, db.select().from(erpCrmHandovers)).orderBy(desc(erpCrmHandovers.updatedAt)),
    byProj(erpCrmTickets, db.select().from(erpCrmTickets)).orderBy(desc(erpCrmTickets.reportedDate), desc(erpCrmTickets.updatedAt)),
    byProj(erpCrmProjectRates, db.select().from(erpCrmProjectRates)).orderBy(asc(erpCrmProjectRates.id)),
    db.select().from(erpCrmStatutoryConfig).where(eq(erpCrmStatutoryConfig.id, 'DEFAULT')).limit(1),
    byProj(erpReProperties, db.select().from(erpReProperties)).orderBy(desc(erpReProperties.updatedAt)),
    byProj(erpReUnits, db.select().from(erpReUnits)).orderBy(desc(erpReUnits.floor), asc(erpReUnits.unitNumber)),
    byProj(erpReSalesRentals, db.select().from(erpReSalesRentals)).orderBy(desc(erpReSalesRentals.startDate)),
    byProj(payments, db.select().from(payments)).orderBy(desc(payments.paymentDate)),
    byProj(projectBuildings, db.select().from(projectBuildings)).orderBy(asc(projectBuildings.buildingCode)),
    byProj(tasks, db.select().from(tasks)).orderBy(asc(tasks.dueDate), desc(tasks.updatedAt)),
    byProj(projectDocuments, db.select().from(projectDocuments)).orderBy(desc(projectDocuments.createdAt)),
    byProj(bimProgressSnapshots, db.select().from(bimProgressSnapshots)).orderBy(asc(bimProgressSnapshots.recordedAt)),
    getDashboardSyncSummary(pid),
  ]);

  return {
    projectsRegistry: rowsToSnake(projectsRegistry),
    departments: rowsToSnake(deptRows),
    employees: rowsToSnake(empRows),
    attendance: rowsToSnake(attendanceRows),
    payroll: rowsToSnake(payrollRows),
    leaves: rowsToSnake(leaveRows),
    vendors: rowsToSnake(vendorRows),
    expenses: rowsToSnake(expenseRows),
    boqItems: rowsToSnake(boqRows),
    tenders: rowsToSnake(tenderRows),
    variationOrders: rowsToSnake(voRows),
    raBills: rowsToSnake(raBillRows),
    mbEntries: rowsToSnake(mbRows),
    mrs: rowsToSnake(mrRows),
    pos: rowsToSnake(poRows),
    yardStock: rowsToSnake(yardRows),
    stockTransactions: rowsToSnake(stockTxnRows),
    workOrders: rowsToSnake(woRows),
    assets: rowsToSnake(assetRows),
    equipmentMaintenance: rowsToSnake(maintRows),
    dprs: rowsToSnake(dprRows),
    workforceLabour: rowsToSnake(labourRows),
    subcontractors: rowsToSnake(subRows),
    materialConsumption: rowsToSnake(matConsRows),
    documents: rowsToSnake(docRows),
    qaqcRecords: rowsToSnake(qaqcRows),
    hseRecords: rowsToSnake(hseRows),
    wbsPhases: rowsToSnake(wbsRows),
    milestones: rowsToSnake(milestoneRows),
    approvals: rowsToSnake(approvalRows),
    crmClients: rowsToSnake(crmClientRows),
    crmLeads: rowsToSnake(crmLeadRows),
    crmContacts: rowsToSnake(crmContactRows),
    crmFollowups: rowsToSnake(crmFollowupRows),
    crmOpportunities: rowsToSnake(crmOppRows),
    crmQuotations: rowsToSnake(crmQuoteRows),
    crmTransactions: rowsToSnake(crmTxnRows),
    crmBookings: rowsToSnake(crmBookingRows),
    crmLoans: rowsToSnake(crmLoanRows),
    crmHandovers: rowsToSnake(crmHandoverRows),
    crmTickets: rowsToSnake(crmTicketRows),
    crmProjectRates: rowsToSnake(crmRateRows),
    crmStatutoryConfig: crmConfigRows[0] ? toSnakeRow(crmConfigRows[0]) : null,
    reProperties: rowsToSnake(rePropRows),
    reUnits: rowsToSnake(reUnitRows),
    reSalesRentals: rowsToSnake(reSalesRows),
    rePayments: rowsToSnake(rePayRows),
    projectBuildings: rowsToSnake(bldgRows),
    projectTasks: rowsToSnake(taskRows),
    projectDocuments: rowsToSnake(projDocRows),
    bimSnapshots: rowsToSnake(bimSnapRows),
    summary,
  };
}
