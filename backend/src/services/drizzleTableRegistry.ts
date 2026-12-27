import { getTableColumns } from 'drizzle-orm';
import {
  approvals,
  clientContacts,
  clients,
  dailyProgressReports,
  departments,
  employeeRecords,
  employees,
  erpAttendance,
  erpBoqItems,
  erpCrmFollowups,
  erpCrmOpportunities,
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
  projectMilestones,
  projectSchedules,
  projects,
  purchaseOrders,
  qualityInspections,
  quotations,
  siteEmployees,
  siteEquipment,
  siteExpenses,
  vendors,
} from '../../../src/db/schema.ts';

export const LEGACY_TABLE_TO_PG: Record<string, any> = {
  projects_registry: projects,
  projects,
  departments,
  employees,
  erp_hr_staff: employeeRecords,
  employee_records: employeeRecords,
  erp_attendance: erpAttendance,
  erp_payroll: erpPayroll,
  erp_leave_requests: erpLeaveRequests,
  erp_vendors: vendors,
  vendors,
  erp_expenses: siteExpenses,
  site_expenses: siteExpenses,
  erp_ra_bills: invoices,
  invoices,
  erp_boq_items: erpBoqItems,
  erp_mb_entries: erpMbEntries,
  erp_tenders: erpTenders,
  erp_variation_orders: erpVariationOrders,
  erp_material_requisitions: procurementRequests,
  procurement_requests: procurementRequests,
  erp_yard_stock: materials,
  materials,
  erp_purchase_orders: purchaseOrders,
  purchase_orders: purchaseOrders,
  erp_stock_transactions: erpStockTransactions,
  erp_dprs: dailyProgressReports,
  daily_progress_reports: dailyProgressReports,
  erp_workforce_labour: siteEmployees,
  site_employees: siteEmployees,
  erp_subcontractors: erpSubcontractors,
  erp_material_consumption: materialConsumption,
  material_consumption: materialConsumption,
  erp_assets: siteEquipment,
  site_equipment: siteEquipment,
  erp_equipment_maintenance: erpEquipmentMaintenance,
  erp_documents: erpDocuments,
  erp_qaqc_records: qualityInspections,
  quality_inspections: qualityInspections,
  erp_hse_records: hseRecords,
  hse_records: hseRecords,
  erp_milestones: projectMilestones,
  project_milestones: projectMilestones,
  erp_wbs_phases: projectSchedules,
  project_schedules: projectSchedules,
  erp_approvals: approvals,
  approvals,
  erp_work_orders: erpWorkOrders,
  erp_crm_clients: clients,
  clients,
  erp_crm_leads: leads,
  leads,
  erp_crm_contacts: clientContacts,
  client_contacts: clientContacts,
  erp_crm_followups: erpCrmFollowups,
  erp_crm_opportunities: erpCrmOpportunities,
  erp_crm_quotations: quotations,
  quotations,
  erp_crm_transactions: erpCrmTransactions,
  erp_re_properties: erpReProperties,
  erp_re_units: erpReUnits,
  erp_re_sales_rentals: erpReSalesRentals,
  erp_re_payments: payments,
  payments,
};

export function resolvePgTable(legacyOrCanonicalName: string): any {
  const tbl = LEGACY_TABLE_TO_PG[legacyOrCanonicalName];
  if (!tbl) {
    throw new Error(`Unsupported table "${legacyOrCanonicalName}" in Drizzle registry.`);
  }
  return tbl;
}

export function resolvePgColumnBySnake(table: any, snakeColName: string): { prop: string; col: any } | null {
  const cols = getTableColumns(table) as Record<string, any>;
  for (const [prop, col] of Object.entries(cols)) {
    if (col && col.name === snakeColName) {
      return { prop, col };
    }
  }
  if (snakeColName in cols) {
    return { prop: snakeColName, col: cols[snakeColName] };
  }
  return null;
}

export function snakeRecordToDrizzleValues(
  table: any,
  snakeValues: Record<string, unknown>
): Record<string, unknown> {
  const cols = getTableColumns(table) as Record<string, any>;
  const byDbName = new Map<string, { prop: string; col: any }>();
  for (const [prop, col] of Object.entries(cols)) {
    if (col?.name) byDbName.set(col.name, { prop, col });
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(snakeValues)) {
    const match = byDbName.get(k) || (k in cols ? { prop: k, col: cols[k] } : null);
    if (!match) continue;
    const { prop, col } = match;
    if (v === undefined) continue;

    // Prevent passing empty strings into PostgreSQL numeric/boolean columns
    if (col?.dataType === 'number') {
      if (v === '' || v === null) {
        if (col.notNull) {
          out[prop] = 0;
        }
        continue;
      }
      const n = Number(v);
      out[prop] = Number.isFinite(n) ? n : 0;
      continue;
    }
    if (col?.dataType === 'boolean') {
      out[prop] = Boolean(v);
      continue;
    }
    if (prop === 'projectId' && v === '') {
      out[prop] = null;
      continue;
    }
    out[prop] = v;
  }
  return out;
}
