import React, { useState } from 'react';
import { Database, ChevronDown, ChevronRight } from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { formatINR } from '../../utils/formatters';

interface SyncedDbLedgerSectionProps {
  group: 'hr' | 'finance' | 'procurement' | 'site' | 'crm';
}

export const SyncedDbLedgerSection: React.FC<SyncedDbLedgerSectionProps> = ({ group }) => {
  const { erpDbData } = useERP();
  const [expanded, setExpanded] = useState(true);

  const blocks = (() => {
    switch (group) {
      case 'hr':
        return [
          {
            title: 'Synced Departments',
            rows: erpDbData.departments.map((d: any) => ({
              key: d.id,
              primary: d.name,
              secondary: d.description || 'Department',
              meta: 'Active',
            })),
          },
          {
            title: 'Attendance Register (Imported)',
            rows: erpDbData.attendance.map((a: any) => ({
              key: a.id,
              primary: `${a.emp_code} · ${a.employee_name}`,
              secondary: `${a.attendance_date} · ${a.shift}`,
              meta: a.status,
            })),
          },
          {
            title: 'Payroll Ledger (Imported)',
            rows: erpDbData.payroll.map((p: any) => ({
              key: p.id,
              primary: `${p.payroll_code} · ${p.employee_name}`,
              secondary: `${p.pay_period} · ${p.payment_status}`,
              meta: formatINR(Number(p.net_salary) || 0),
            })),
          },
          {
            title: 'Leave Requests (Imported)',
            rows: erpDbData.leaves.map((l: any) => ({
              key: l.id,
              primary: `${l.leave_code} · ${l.employee_name}`,
              secondary: `${l.leave_type} · ${l.start_date} to ${l.end_date}`,
              meta: l.status,
            })),
          },
        ];
      case 'finance':
        return [
          {
            title: 'Company & Site Expenses (Operational Ledger)',
            rows: erpDbData.expenses.map((e: any) => ({
              key: e.id,
              primary: `${e.expense_code} · ${e.description}`,
              secondary: `${e.expense_scope} · ${e.category} · ${e.expense_date}`,
              meta: `${formatINR((Number(e.amount) || 0) + (Number(e.gst_amount) || 0))} · ${e.approval_status}`,
            })),
          },
        ];
      case 'procurement':
        return [
          {
            title: 'Stock Movement Transactions (Operational Ledger)',
            rows: erpDbData.stockTransactions.map((s: any) => ({
              key: s.id,
              primary: `${s.txn_code} · ${s.item_code} (${s.item_name})`,
              secondary: `${s.txn_type} · ${s.txn_date} · ${s.source_location || 'Yard'} → ${s.target_location || 'Site'}`,
              meta: `${s.qty} ${s.unit}`,
            })),
          },
        ];
      case 'site':
        return [
          {
            title: 'Workforce & Labour Attendance',
            rows: erpDbData.workforceLabour.map((w: any) => ({
              key: w.id,
              primary: `${w.worker_code} · ${w.worker_name}`,
              secondary: `${w.trade} · ${w.work_date}`,
              meta: w.attendance_status,
            })),
          },
          {
            title: 'Subcontractors Registry',
            rows: erpDbData.subcontractors.map((s: any) => ({
              key: s.id,
              primary: `${s.subcontractor_code} · ${s.company_name}`,
              secondary: `${s.trade} · ${s.gstin || 'No GSTIN'}`,
              meta: s.status,
            })),
          },
          {
            title: 'Site Material Consumption',
            rows: erpDbData.materialConsumption.map((m: any) => ({
              key: m.id,
              primary: `${m.consumption_code} · ${m.material_name}`,
              secondary: `${m.log_date} · ${m.consumed_qty} ${m.unit}`,
              meta: m.qa_status,
            })),
          },
          {
            title: 'Equipment Maintenance Schedule',
            rows: erpDbData.equipmentMaintenance.map((m: any) => ({
              key: m.id,
              primary: `${m.maintenance_code} · ${m.equipment_name}`,
              secondary: `${m.maintenance_type} · ${m.scheduled_date}`,
              meta: m.status,
            })),
          },
        ];
      case 'crm':
        return [
          {
            title: 'CRM Clients & Accounts',
            rows: erpDbData.crmClients.map((c: any) => ({
              key: c.id,
              primary: `${c.client_code} · ${c.name}`,
              secondary: `${c.client_type} · ${c.city}`,
              meta: c.status,
            })),
          },
          {
            title: 'CRM Contacts',
            rows: erpDbData.crmContacts.map((c: any) => ({
              key: c.id,
              primary: `${c.contact_code} · ${c.full_name}`,
              secondary: `${c.role_title || 'Contact'} · ${c.client_or_company}`,
              meta: c.phone || c.email,
            })),
          },
          {
            title: 'CRM Opportunities',
            rows: erpDbData.crmOpportunities.map((o: any) => ({
              key: o.id,
              primary: `${o.opp_code} · ${o.title}`,
              secondary: `${o.client_name} · ${o.stage}`,
              meta: formatINR(Number(o.expected_value) || 0),
            })),
          },
          {
            title: 'Real Estate Properties',
            rows: erpDbData.reProperties.map((p: any) => ({
              key: p.id,
              primary: `${p.property_code} · ${p.property_name}`,
              secondary: `${p.city} · ${p.total_floors} Floors · ${p.total_units} Units`,
              meta: p.status,
            })),
          },
          {
            title: 'Real Estate Sales, Rentals & Tenants',
            rows: erpDbData.reSalesRentals.map((r: any) => ({
              key: r.id,
              primary: `${r.record_code} · ${r.party_name} (${r.unit_number})`,
              secondary: `${r.record_kind} · Start ${r.start_date}`,
              meta: r.status,
            })),
          },
          {
            title: 'Real Estate Payment Receipts',
            rows: erpDbData.rePayments.map((p: any) => ({
              key: p.id,
              primary: `${p.payment_code} · ${p.payer_name}`,
              secondary: `${p.payment_for} · ${p.payment_date}`,
              meta: formatINR(Number(p.amount) || 0),
            })),
          },
        ];
    }
  })();

  const nonEmptyBlocks = blocks.filter((b) => b.rows.length > 0);
  if (nonEmptyBlocks.length === 0) return null;

  const totalCount = nonEmptyBlocks.reduce((acc, b) => acc + b.rows.length, 0);

  return (
    <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full px-4 py-3 bg-[#F8F5EF] dark:bg-[#0B221D] border-b border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-between text-xs font-semibold text-[#26352F] dark:text-[#F0ECE3] cursor-pointer"
      >
        <span className="flex items-center gap-2">
          <Database className="w-3.5 h-3.5 text-[#27865A]" />
          <span>Synced Operational Registers ({totalCount} records)</span>
        </span>
        {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
      </button>

      {expanded && (
        <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          {nonEmptyBlocks.map((block) => (
            <div
              key={block.title}
              className="border border-[#E8DFD2] dark:border-[#1C3D34] rounded-lg overflow-hidden"
            >
              <div className="px-3 py-2 bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-between text-xs font-semibold">
                <span>{block.title}</span>
                <span className="font-mono text-[11px] text-[#B99A65]">{block.rows.length}</span>
              </div>
              <div className="max-h-48 overflow-y-auto divide-y divide-[#E8DFD2] dark:divide-[#1C3D34] text-xs">
                {block.rows.slice(0, 30).map((row) => (
                  <div
                    key={row.key}
                    className="px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-[#26352F] dark:text-[#F0ECE3] truncate">
                        {row.primary}
                      </div>
                      <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] truncate">
                        {row.secondary}
                      </div>
                    </div>
                    <span className="font-mono text-[11px] font-semibold text-[#27865A] shrink-0">
                      {row.meta}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
