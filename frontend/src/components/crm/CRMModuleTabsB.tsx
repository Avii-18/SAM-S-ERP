import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  IndianRupee,
  KeyRound,
  Pencil,
  Plus,
  Settings2,
  Trash2,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { crmApi } from '../../services/crmApi';
import type {
  CRMTabId,
  CrmLiveBooking,
  CrmLiveCollection,
  CrmLiveCustomer,
  CrmLiveHandover,
  CrmLiveTicket,
  CrmLiveUnit,
  CrmLiveWorkspaceData,
  CrmProjectRate,
  CrmStatutoryConfig,
} from '../../types/erp';
import { formatCrores, formatINR, exportToExcel } from '../../utils/formatters';
import {
  DEFECT_CATEGORIES,
  MILESTONE_PLAN,
  addDaysIso,
  calcGrossDemand,
  calcOverdueInterest,
  isOverdueDemand,
  statusToneClass,
  todayIso,
} from './crmUtils';

interface CRMModuleTabsBProps {
  activeTab: CRMTabId;
  cfg: CrmStatutoryConfig;
  projects: CrmProjectRate[];
  units: CrmLiveUnit[];
  bookings: CrmLiveBooking[];
  customers: CrmLiveCustomer[];
  collections: CrmLiveCollection[];
  handovers: CrmLiveHandover[];
  tickets: CrmLiveTicket[];
  onWorkspaceUpdated: (data: CrmLiveWorkspaceData, toast?: string) => void;
  onError: (msg: string) => void;
  onOpenSettings: () => void;
  onExportMisCsv: () => void;
}

export const CRMModuleTabsB: React.FC<CRMModuleTabsBProps> = ({
  activeTab,
  cfg,
  projects,
  units,
  bookings,
  customers,
  collections,
  handovers,
  tickets,
  onWorkspaceUpdated,
  onError,
  onOpenSettings,
  onExportMisCsv,
}) => {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showCustModal, setShowCustModal] = useState(false);
  const [editingCustId, setEditingCustId] = useState<string | null>(null);
  const [custForm, setCustForm] = useState({
    name: '',
    type: 'Resident',
    pan: '',
    aadhaar4: '',
    mobile: '+91 ',
    email: '',
    city: 'Mumbai',
    gender: 'Male',
    kyc: 'Verified',
  });

  const [showColModal, setShowColModal] = useState(false);
  const [editingColId, setEditingColId] = useState<string | null>(null);
  const [colForm, setColForm] = useState({
    customer: bookings[0]?.customer || '',
    unit: bookings[0]?.unit || '',
    milestone: MILESTONE_PLAN[0][0],
    amount: 2500000,
    due: addDaysIso(todayIso(), 15),
    mode: 'NEFT/RTGS',
    txn: '',
    status: 'Demand Raised',
  });

  const [showHandoverModal, setShowHandoverModal] = useState(false);
  const [editingHandoverId, setEditingHandoverId] = useState<string | null>(null);
  const [handoverForm, setHandoverForm] = useState({
    unit: bookings[0]?.unit || units[0]?.no || '',
    customer: bookings[0]?.customer || '',
    dues: 'Pending',
    oc: 'Pending',
    elec: 'Pending',
    fire: 'Pending',
    status: 'Not Ready',
    keyHandoverDate: '',
  });

  const [showTicketModal, setShowTicketModal] = useState(false);
  const [editingTicketId, setEditingTicketId] = useState<string | null>(null);
  const [ticketForm, setTicketForm] = useState({
    unit: units[0]?.no || 'W-3001',
    customer: '',
    cat: DEFECT_CATEGORIES[0],
    desc: '',
    staff: 'Suresh Sawant (MEP)',
    priority: 'High',
    status: 'Open',
  });

  const [showProjModal, setShowProjModal] = useState(false);
  const [editingProjId, setEditingProjId] = useState<string | null>(null);
  const [projForm, setProjForm] = useState({
    name: '',
    loc: '',
    ward: 'K/W-Ward',
    rera: 'P51800045',
    rate: 38000,
    rr: 25000,
    stM: 6,
    stF: 5,
    slabPct: 40,
    possDate: '2027-12-31',
  });

  const runMutation = async (
    key: string,
    fn: () => Promise<Awaited<ReturnType<typeof crmApi.fetchWorkspace>>>,
    toastMsg?: string
  ) => {
    setBusyId(key);
    const res = await fn();
    setBusyId(null);
    if (!res.ok || !res.data) {
      onError(res.error || 'CRM action failed.');
      return false;
    }
    onWorkspaceUpdated(res.data, toastMsg);
    return true;
  };

  // 8. CUSTOMERS 360° (PAN / KYC)
  if (activeTab === 'kyc') {
    return (
      <div className="space-y-4">
        <div className="erp-card p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-bold flex items-center gap-2">
              <Users className="w-4 h-4 text-[#B99A65]" />
              <span>Customers 360° (PAN, Masked Aadhaar &amp; Female Rebate KYC)</span>
            </h3>
            <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
              Tracks Resident / NRI / OCI buyers, verified PAN profiles, and 1% Maharashtra female stamp duty eligibility
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingCustId(null);
              setCustForm({
                name: '',
                type: 'Resident',
                pan: '',
                aadhaar4: '',
                mobile: '+91 ',
                email: '',
                city: 'Mumbai',
                gender: 'Male',
                kyc: 'Verified',
              });
              setShowCustModal(true);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Customer KYC</span>
          </button>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {customers.map((c) => (
            <div key={c.id} className="erp-card p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-semibold text-sm text-[#26352F] dark:text-[#F0ECE3]">
                    {c.name}
                  </div>
                  <div className="text-[11px] font-mono text-[#718078] dark:text-[#9BB1A7]">
                    {c.clientCode} · {c.type} · {c.city}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      runMutation(
                        `kyc-${c.id}`,
                        () =>
                          crmApi.saveCustomer(
                            { ...c, kyc: c.kyc === 'Verified' ? 'Pending Docs' : 'Verified' },
                            c.id
                          ),
                        `Updated KYC for ${c.name}`
                      )
                    }
                    className={`px-2 py-0.5 rounded border text-[11px] font-semibold cursor-pointer ${statusToneClass(
                      c.kyc
                    )}`}
                  >
                    {c.kyc}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCustId(c.id);
                      setCustForm({
                        name: c.name,
                        type: c.type || 'Resident',
                        pan: c.pan || '',
                        aadhaar4: c.aadhaar4 || '',
                        mobile: c.mobile || '+91 ',
                        email: c.email || '',
                        city: c.city || 'Mumbai',
                        gender: c.gender || 'Male',
                        kyc: c.kyc || 'Verified',
                      });
                      setShowCustModal(true);
                    }}
                    className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 text-[#718078] dark:text-[#CBD5E1] cursor-pointer"
                    title="Edit Customer KYC"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={busyId === `del-cu-${c.id}`}
                    onClick={() =>
                      runMutation(
                        `del-cu-${c.id}`,
                        () => crmApi.deleteCustomer(c.id),
                        `Deleted customer ${c.name}`
                      )
                    }
                    className="p-1 rounded hover:bg-[#EF4444]/15 text-[#EF4444] cursor-pointer"
                    title="Delete Customer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] font-mono bg-[#F8F5EF] dark:bg-[#133A2F] p-2.5 rounded-lg">
                <div>PAN: {c.pan || '—'}</div>
                <div>Aadhaar: XXXX-{c.aadhaar4 || '0000'}</div>
                <div>Mob: {c.mobile}</div>
                <div>Gender: {c.gender}</div>
              </div>
              {c.email && (
                <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7] truncate">
                  {c.email}
                </div>
              )}
              {c.gender === 'Female' && (
                <div className="text-[11px] text-[#27865A] dark:text-[#6EE7B7] font-medium">
                  Eligible for 1% Maharashtra Stamp Duty Women&apos;s Rebate
                </div>
              )}
            </div>
          ))}
        </div>

        {showCustModal && (
          <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await runMutation(
                  'save-cust',
                  () => crmApi.saveCustomer(custForm, editingCustId || undefined),
                  editingCustId
                    ? `Updated Customer KYC for ${custForm.name}`
                    : `Saved Customer KYC for ${custForm.name}`
                );
                if (ok) {
                  setShowCustModal(false);
                  setEditingCustId(null);
                }
              }}
              className="w-full max-w-md erp-card p-5 space-y-3"
            >
              <div className="flex justify-between items-center">
                <h4 className="font-display font-bold text-sm">
                  {editingCustId ? 'Update Customer 360° KYC' : 'Add Customer 360° KYC'}
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    setShowCustModal(false);
                    setEditingCustId(null);
                  }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Full Name"
                  value={custForm.name}
                  onChange={(e) => setCustForm({ ...custForm, name: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                />
                <input
                  required
                  placeholder="PAN (e.g. ABCPM1234K)"
                  value={custForm.pan}
                  onChange={(e) => setCustForm({ ...custForm, pan: e.target.value.toUpperCase() })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono uppercase"
                />
                <input
                  placeholder="Aadhaar Last 4 Digits"
                  maxLength={4}
                  value={custForm.aadhaar4}
                  onChange={(e) => setCustForm({ ...custForm, aadhaar4: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                />
                <input
                  placeholder="Mobile"
                  value={custForm.mobile}
                  onChange={(e) => setCustForm({ ...custForm, mobile: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                />
                <input
                  type="email"
                  placeholder="Email Address"
                  value={custForm.email}
                  onChange={(e) => setCustForm({ ...custForm, email: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                />
                <input
                  placeholder="City"
                  value={custForm.city}
                  onChange={(e) => setCustForm({ ...custForm, city: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                />
                <select
                  value={custForm.type}
                  onChange={(e) => setCustForm({ ...custForm, type: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                >
                  <option>Resident</option>
                  <option>NRI</option>
                  <option>OCI</option>
                </select>
                <select
                  value={custForm.gender}
                  onChange={(e) => setCustForm({ ...custForm, gender: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                >
                  <option>Male</option>
                  <option>Female</option>
                </select>
                <select
                  value={custForm.kyc}
                  onChange={(e) => setCustForm({ ...custForm, kyc: e.target.value })}
                  className="col-span-2 px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                >
                  <option value="Verified">KYC Verified</option>
                  <option value="Pending Docs">Pending Docs</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowCustModal(false);
                    setEditingCustId(null);
                  }}
                  className="px-3 py-1.5 text-xs border border-[#E8DFD2] dark:border-[#1C3D34] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs bg-[#062B23] text-white rounded-lg font-semibold"
                >
                  {editingCustId ? 'Update KYC' : 'Save KYC'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // 9. COLLECTIONS & ESCROW (₹)
  if (activeTab === 'collections') {
    const verifiedCols = collections.filter(
      (c) => c.status === 'Verified' || c.status === 'Cleared to RERA Escrow'
    );
    const verifiedBase = verifiedCols.reduce((s, c) => s + c.amount, 0);
    const overdueList = collections.filter(isOverdueDemand);

    return (
      <div className="space-y-4">
        <div className="grid sm:grid-cols-4 gap-3.5">
          <div className="erp-card p-3.5">
            <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">Verified Ex-GST</div>
            <div className="font-mono tabular-nums text-lg font-bold text-[#27865A] mt-1">
              {formatCrores(verifiedBase)}
            </div>
          </div>
          <div className="erp-card p-3.5">
            <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
              {cfg.esc}% RERA Escrow Account
            </div>
            <div className="font-mono tabular-nums text-lg font-bold text-[#062B23] dark:text-[#E8C58C] mt-1">
              {formatCrores((verifiedBase * cfg.esc) / 100)}
            </div>
          </div>
          <div className="erp-card p-3.5">
            <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
              {100 - cfg.esc}% Developer Free
            </div>
            <div className="font-mono tabular-nums text-lg font-bold mt-1">
              {formatCrores((verifiedBase * (100 - cfg.esc)) / 100)}
            </div>
          </div>
          <div className="erp-card p-3.5">
            <div className="text-[11px] text-[#718078] dark:text-[#9BB1A7]">
              Overdue Demands ({overdueList.length})
            </div>
            <div className="font-mono tabular-nums text-lg font-bold text-[#DC5555] mt-1">
              {formatCrores(overdueList.reduce((s, c) => s + calcGrossDemand(c, units, cfg), 0))}
            </div>
          </div>
        </div>

        <div className="erp-card p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-display font-bold">
            <IndianRupee className="w-4 h-4 text-[#B99A65]" />
            <span>Milestone Demands, RTGS/NEFT Receipts &amp; SBI MCLR + 2% Interest</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingColId(null);
              setColForm({
                customer: bookings[0]?.customer || '',
                unit: bookings[0]?.unit || '',
                milestone: MILESTONE_PLAN[0][0],
                amount: 2500000,
                due: addDaysIso(todayIso(), 15),
                mode: 'NEFT/RTGS',
                txn: '',
                status: 'Demand Raised',
              });
              setShowColModal(true);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Raise / Record Receipt</span>
          </button>
        </div>

        <div className="erp-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F5EF] dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                  <th className="py-2.5 px-4">Demand &amp; Customer</th>
                  <th className="py-2.5 px-4">Milestone</th>
                  <th className="py-2.5 px-4 text-right">Base (₹)</th>
                  <th className="py-2.5 px-4 text-right">Gross Incl. GST</th>
                  <th className="py-2.5 px-4 text-right">Delay Interest</th>
                  <th className="py-2.5 px-4">Due / Mode</th>
                  <th className="py-2.5 px-4">Status / Verify</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                {collections.map((c) => {
                  const gross = calcGrossDemand(c, units, cfg);
                  const interest = calcOverdueInterest(c, units, cfg);
                  const overdue = isOverdueDemand(c);
                  const isVerified = c.status === 'Verified' || c.status === 'Cleared to RERA Escrow';
                  return (
                    <tr key={c.id}>
                      <td className="py-2.5 px-4">
                        <div className="font-semibold">
                          {c.customer} ({c.unit})
                        </div>
                        <div className="font-mono text-[11px] text-[#B99A65]">
                          {c.demandNo} {c.txn ? `· ${c.txn}` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-4">{c.milestone}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        {formatINR(c.amount)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold">
                        {formatINR(gross)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#DC5555]">
                        {interest > 0 ? formatINR(interest) : '—'}
                      </td>
                      <td className="py-2.5 px-4">
                        <div className={`font-mono ${overdue ? 'text-[#DC5555] font-semibold' : ''}`}>
                          {c.due}
                        </div>
                        <div className="text-[11px] text-[#718078]">{c.mode || 'Awaiting payment'}</div>
                      </td>
                      <td className="py-2.5 px-4">
                        {isVerified ? (
                          <span className="inline-flex items-center gap-1 text-[#27865A] dark:text-[#6EE7B7] font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Verified (70% Escrow)</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={busyId === c.id}
                            onClick={() =>
                              runMutation(
                                c.id,
                                () => crmApi.verifyCollection(c.id),
                                `Verified ${c.demandNo} and credited 70% RERA Escrow`
                              )
                            }
                            className="px-2.5 py-1 rounded-lg bg-[#27865A] hover:bg-[#1E6B47] text-white text-[11px] font-semibold cursor-pointer"
                          >
                            Verify RTGS
                          </button>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingColId(c.id);
                              setColForm({
                                customer: c.customer,
                                unit: c.unit,
                                milestone: c.milestone,
                                amount: c.amount,
                                due: c.due,
                                mode: c.mode || 'NEFT/RTGS',
                                txn: c.txn || '',
                                status: c.status || 'Demand Raised',
                              });
                              setShowColModal(true);
                            }}
                            className="p-1.5 rounded-lg text-[#718078] dark:text-[#CBD5E1] hover:bg-[#062B23]/10 dark:hover:bg-white/10 cursor-pointer"
                            title="Edit Demand / Receipt"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busyId === `del-col-${c.id}`}
                            onClick={() =>
                              runMutation(
                                `del-col-${c.id}`,
                                () => crmApi.deleteCollection(c.id),
                                `Deleted demand ${c.demandNo}`
                              )
                            }
                            className="p-1.5 rounded-lg text-[#EF4444] hover:bg-[#EF4444]/15 cursor-pointer"
                            title="Delete Demand / Receipt"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {showColModal && (
          <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await runMutation(
                  'save-col',
                  () => crmApi.saveCollection(colForm, editingColId || undefined),
                  editingColId
                    ? `Updated demand/receipt for ${colForm.unit}`
                    : `Saved demand for ${colForm.unit}`
                );
                if (ok) {
                  setShowColModal(false);
                  setEditingColId(null);
                }
              }}
              className="w-full max-w-md erp-card p-5 space-y-3"
            >
              <div className="flex justify-between items-center">
                <h4 className="font-display font-bold text-sm">
                  {editingColId ? 'Update Demand / Receipt' : 'Raise Demand / Record Receipt'}
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    setShowColModal(false);
                    setEditingColId(null);
                  }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Buyer Name"
                  value={colForm.customer}
                  onChange={(e) => setColForm({ ...colForm, customer: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                />
                <input
                  required
                  placeholder="Unit No"
                  value={colForm.unit}
                  onChange={(e) => setColForm({ ...colForm, unit: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                />
                <select
                  value={colForm.milestone}
                  onChange={(e) => setColForm({ ...colForm, milestone: e.target.value })}
                  className="col-span-2 px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                >
                  {MILESTONE_PLAN.map(([m]) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="0"
                  placeholder="Ex-GST Demand (₹)"
                  value={colForm.amount}
                  onChange={(e) => setColForm({ ...colForm, amount: Number(e.target.value) })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                />
                <input
                  type="date"
                  value={colForm.due}
                  onChange={(e) => setColForm({ ...colForm, due: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                />
                <select
                  value={colForm.mode}
                  onChange={(e) => setColForm({ ...colForm, mode: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                >
                  <option value="NEFT/RTGS">NEFT/RTGS</option>
                  <option value="Bank Disbursement">Bank Disbursement</option>
                  <option value="Cheque">Cheque</option>
                  <option value="UPI / IMPS">UPI / IMPS</option>
                </select>
                <input
                  placeholder="UTR / Cheque Ref"
                  value={colForm.txn}
                  onChange={(e) => setColForm({ ...colForm, txn: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                />
                <select
                  value={colForm.status}
                  onChange={(e) => setColForm({ ...colForm, status: e.target.value })}
                  className="col-span-2 px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                >
                  <option value="Demand Raised">Demand Raised</option>
                  <option value="Verified">Verified (Credited to 70% Escrow)</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowColModal(false);
                    setEditingColId(null);
                  }}
                  className="px-3 py-1.5 text-xs border border-[#E8DFD2] dark:border-[#1C3D34] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs bg-[#062B23] text-white rounded-lg font-semibold"
                >
                  {editingColId ? 'Update Demand' : 'Save Demand'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // 10. BMC OC & POSSESSION
  if (activeTab === 'handover') {
    return (
      <div className="space-y-4">
        <div className="erp-card p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-bold flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#B99A65]" />
              <span>BMC Occupation Certificate (OC), Fire NOC &amp; Gate-Locked Possession</span>
            </h3>
            <p className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-0.5">
              Possession cannot unlock until all 4 statutory gates clear: Full Dues/TDS 26QB, BMC OC Received, Electric Meter Installed, and MFB Fire NOC Issued.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingHandoverId(null);
              setHandoverForm({
                unit: bookings[0]?.unit || units[0]?.no || '',
                customer: bookings[0]?.customer || '',
                dues: 'Pending',
                oc: 'Pending',
                elec: 'Pending',
                fire: 'Pending',
                status: 'Not Ready',
                keyHandoverDate: todayIso(),
              });
              setShowHandoverModal(true);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Handover Gate</span>
          </button>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          {handovers.map((h) => (
            <div key={h.id} className="erp-card p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-sm">
                    {h.unit} · {h.customer}
                  </div>
                  <div className="font-mono text-[11px] text-[#718078]">
                    Target Key Date: {h.keyHandoverDate || 'Pending OC'}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`px-2.5 py-0.5 rounded border text-xs font-semibold ${statusToneClass(
                      h.status
                    )}`}
                  >
                    {h.status}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingHandoverId(h.id);
                      setHandoverForm({
                        unit: h.unit,
                        customer: h.customer,
                        dues: h.dues,
                        oc: h.oc,
                        elec: h.elec,
                        fire: h.fire,
                        status: h.status,
                        keyHandoverDate: h.keyHandoverDate || todayIso(),
                      });
                      setShowHandoverModal(true);
                    }}
                    className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 text-[#718078] dark:text-[#CBD5E1] cursor-pointer"
                    title="Edit Gate Checklist"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={busyId === `del-ho-${h.id}`}
                    onClick={() =>
                      runMutation(
                        `del-ho-${h.id}`,
                        () => crmApi.deleteHandover(h.id),
                        `Removed handover checklist for ${h.unit}`
                      )
                    }
                    className="p-1 rounded hover:bg-[#EF4444]/15 text-[#EF4444] cursor-pointer"
                    title="Delete Handover Record"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F]">
                  <span className="text-[#718078] block text-[10px]">Dues &amp; 26QB</span>
                  <span className="font-medium">{h.dues}</span>
                </div>
                <div className="p-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F]">
                  <span className="text-[#718078] block text-[10px]">BMC OC</span>
                  <span className="font-medium">{h.oc}</span>
                </div>
                <div className="p-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F]">
                  <span className="text-[#718078] block text-[10px]">Electric Meter</span>
                  <span className="font-medium">{h.elec}</span>
                </div>
                <div className="p-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F]">
                  <span className="text-[#718078] block text-[10px]">Fire NOC (MFB)</span>
                  <span className="font-medium">{h.fire}</span>
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-2">
                {h.status !== 'Ready for Possession' && h.status !== 'Possession Given' && (
                  <button
                    type="button"
                    disabled={busyId === `ho-${h.id}`}
                    onClick={() =>
                      runMutation(
                        `ho-${h.id}`,
                        () =>
                          crmApi.saveHandover(
                            {
                              ...h,
                              dues: 'Cleared (TDS 26QB proof received)',
                              oc: 'Received',
                              elec: 'Meter Installed',
                              fire: 'NOC Issued',
                              status: 'Ready for Possession',
                            },
                            h.id
                          ),
                        `Verified all 4 BMC/Fire/Dues gates for ${h.unit}`
                      )
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold cursor-pointer"
                  >
                    Clear Gates &amp; Unlock
                  </button>
                )}
                {h.status === 'Ready for Possession' && (
                  <button
                    type="button"
                    disabled={busyId === `ho-give-${h.id}`}
                    onClick={() =>
                      runMutation(
                        `ho-give-${h.id}`,
                        () =>
                          crmApi.saveHandover(
                            {
                              ...h,
                              keyHandoverDate: h.keyHandoverDate || todayIso(),
                              status: 'Possession Given',
                            },
                            h.id
                          ),
                        `Handed over keys for ${h.unit} & marked unit Handover`
                      )
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#27865A] hover:bg-[#1E6B47] text-white text-xs font-semibold cursor-pointer"
                  >
                    Confirm Key Handover
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {showHandoverModal && (
          <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await runMutation(
                  'save-ho',
                  () => crmApi.saveHandover(handoverForm, editingHandoverId || undefined),
                  `Saved handover gates for ${handoverForm.unit}`
                );
                if (ok) {
                  setShowHandoverModal(false);
                  setEditingHandoverId(null);
                }
              }}
              className="w-full max-w-md erp-card p-5 space-y-3"
            >
              <div className="flex justify-between items-center">
                <h4 className="font-display font-bold text-sm">
                  {editingHandoverId ? `Edit Handover Gates — ${handoverForm.unit}` : 'New Handover Gate Checklist'}
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    setShowHandoverModal(false);
                    setEditingHandoverId(null);
                  }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Unit No"
                  value={handoverForm.unit}
                  onChange={(e) => setHandoverForm({ ...handoverForm, unit: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                />
                <input
                  required
                  placeholder="Allottee Name"
                  value={handoverForm.customer}
                  onChange={(e) => setHandoverForm({ ...handoverForm, customer: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                />
                <select
                  value={handoverForm.dues}
                  onChange={(e) => setHandoverForm({ ...handoverForm, dues: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                >
                  <option value="Pending">Dues: Pending</option>
                  <option value="Cleared (TDS 26QB proof received)">Dues: Cleared (26QB)</option>
                </select>
                <select
                  value={handoverForm.oc}
                  onChange={(e) => setHandoverForm({ ...handoverForm, oc: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                >
                  <option value="Pending">BMC OC: Pending</option>
                  <option value="Applied to BMC">BMC OC: Applied</option>
                  <option value="Received">BMC OC: Received</option>
                </select>
                <select
                  value={handoverForm.elec}
                  onChange={(e) => setHandoverForm({ ...handoverForm, elec: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                >
                  <option value="Pending">Meter: Pending</option>
                  <option value="Applied">Meter: Applied</option>
                  <option value="Meter Installed">Meter Installed</option>
                </select>
                <select
                  value={handoverForm.fire}
                  onChange={(e) => setHandoverForm({ ...handoverForm, fire: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                >
                  <option value="Pending">Fire NOC: Pending</option>
                  <option value="Applied (MFB)">Fire NOC: Applied</option>
                  <option value="NOC Issued">Fire NOC Issued</option>
                </select>
                <select
                  value={handoverForm.status}
                  onChange={(e) => setHandoverForm({ ...handoverForm, status: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                >
                  <option value="Not Ready">Not Ready</option>
                  <option value="Ready for Possession">Ready for Possession</option>
                  <option value="Possession Given">Possession Given</option>
                </select>
                <input
                  type="date"
                  value={handoverForm.keyHandoverDate}
                  onChange={(e) =>
                    setHandoverForm({ ...handoverForm, keyHandoverDate: e.target.value })
                  }
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowHandoverModal(false);
                    setEditingHandoverId(null);
                  }}
                  className="px-3 py-1.5 text-xs border border-[#E8DFD2] dark:border-[#1C3D34] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs bg-[#062B23] text-white rounded-lg font-semibold"
                >
                  Save Handover
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // 11. SNAGS & DLP (5-YR RERA)
  if (activeTab === 'dlp') {
    return (
      <div className="space-y-4">
        <div className="erp-card p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-bold flex items-center gap-2">
              <Wrench className="w-4 h-4 text-[#B99A65]" />
              <span>Defect Liability Period (5-Year RERA Sec 14(3) · 30-Day Rectification SLA)</span>
            </h3>
            <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
              Mandatory promoter rectification within 30 days of defect reporting at zero charge to allottee
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingTicketId(null);
              setTicketForm({
                unit: units[0]?.no || 'W-3001',
                customer: '',
                cat: DEFECT_CATEGORIES[0],
                desc: '',
                staff: 'Suresh Sawant (MEP)',
                priority: 'High',
                status: 'Open',
              });
              setShowTicketModal(true);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Log Snag Ticket</span>
          </button>
        </div>

        <div className="erp-card divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
          {tickets.map((t) => {
            const slaDeadline = addDaysIso(t.date, 30);
            const breached = t.status !== 'Resolved' && slaDeadline < todayIso();
            return (
              <div key={t.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 font-mono text-[11px] text-[#B99A65]">
                    <span>{t.ticketNo}</span>
                    <span>·</span>
                    <span>{t.unit}</span>
                    <span>·</span>
                    <span>{t.cat}</span>
                    <span>·</span>
                    <span>{t.priority}</span>
                    {breached && (
                      <span className="text-[#DC5555] font-bold">SLA BREACHED ({slaDeadline})</span>
                    )}
                  </div>
                  <div className="font-semibold text-sm text-[#26352F] dark:text-[#F0ECE3] mt-0.5">
                    {t.desc}
                  </div>
                  <div className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-0.5">
                    Allottee: {t.customer || 'Resident'} · Assigned: {t.staff || 'Site Engineer'} · Reported {t.date}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <select
                    value={t.status}
                    onChange={(e) =>
                      runMutation(
                        t.id,
                        () => crmApi.saveTicket({ ...t, status: e.target.value }, t.id),
                        `Updated snag ${t.ticketNo} to ${e.target.value}`
                      )
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-medium"
                  >
                    <option>Open</option>
                    <option>In Progress</option>
                    <option>Resolved</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTicketId(t.id);
                      setTicketForm({
                        unit: t.unit,
                        customer: t.customer,
                        cat: t.cat,
                        desc: t.desc,
                        staff: t.staff || 'Suresh Sawant (MEP)',
                        priority: t.priority || 'Normal',
                        status: t.status || 'Open',
                      });
                      setShowTicketModal(true);
                    }}
                    className="p-1.5 rounded-lg text-[#718078] dark:text-[#CBD5E1] hover:bg-[#062B23]/10 dark:hover:bg-white/10 cursor-pointer"
                    title="Edit Snag Ticket"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={busyId === `del-tck-${t.id}`}
                    onClick={() =>
                      runMutation(
                        `del-tck-${t.id}`,
                        () => crmApi.deleteTicket(t.id),
                        `Deleted snag ticket ${t.ticketNo}`
                      )
                    }
                    className="p-1.5 rounded-lg text-[#EF4444] hover:bg-[#EF4444]/15 cursor-pointer"
                    title="Delete Snag Ticket"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {showTicketModal && (
          <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await runMutation(
                  'save-tck',
                  () => crmApi.saveTicket(ticketForm, editingTicketId || undefined),
                  editingTicketId
                    ? `Updated DLP snag for ${ticketForm.unit}`
                    : `Logged DLP snag for ${ticketForm.unit}`
                );
                if (ok) {
                  setShowTicketModal(false);
                  setEditingTicketId(null);
                }
              }}
              className="w-full max-w-md erp-card p-5 space-y-3"
            >
              <div className="flex justify-between items-center">
                <h4 className="font-display font-bold text-sm">
                  {editingTicketId ? 'Update DLP Snag Ticket' : 'Log 5-Year DLP Snag Ticket'}
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    setShowTicketModal(false);
                    setEditingTicketId(null);
                  }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Unit (e.g. W-3001)"
                  value={ticketForm.unit}
                  onChange={(e) => setTicketForm({ ...ticketForm, unit: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                />
                <select
                  value={ticketForm.cat}
                  onChange={(e) => setTicketForm({ ...ticketForm, cat: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                >
                  {DEFECT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  placeholder="Assigned Engineer"
                  value={ticketForm.staff}
                  onChange={(e) => setTicketForm({ ...ticketForm, staff: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                />
                <select
                  value={ticketForm.priority}
                  onChange={(e) => setTicketForm({ ...ticketForm, priority: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                >
                  <option value="High">Priority: High</option>
                  <option value="Normal">Priority: Normal</option>
                  <option value="Urgent">Priority: Urgent</option>
                </select>
              </div>
              <input
                placeholder="Resident / Allottee Name"
                value={ticketForm.customer}
                onChange={(e) => setTicketForm({ ...ticketForm, customer: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
              />
              <textarea
                required
                rows={3}
                placeholder="Describe defect / seepage / MEP snag..."
                value={ticketForm.desc}
                onChange={(e) => setTicketForm({ ...ticketForm, desc: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowTicketModal(false);
                    setEditingTicketId(null);
                  }}
                  className="px-3 py-1.5 text-xs border border-[#E8DFD2] dark:border-[#1C3D34] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs bg-[#062B23] text-white rounded-lg font-semibold"
                >
                  {editingTicketId ? 'Update Ticket' : 'Create Ticket'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // 12. PROJECTS & RERA RATES
  if (activeTab === 'projects') {
    return (
      <div className="space-y-4">
        <div className="erp-card p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-bold">
              Projects, MahaRERA Registrations &amp; Carpet/Ready-Reckoner Rates
            </h3>
            <p className="text-xs text-[#718078] dark:text-[#9BB1A7] font-mono">
              Active Statutory Norms: GST {cfg.gst}% / {cfg.gstC}% · SBI MCLR {cfg.mclr}% (+2% Delay) · {cfg.esc}% RERA Escrow · Reg Cap ₹{cfg.regCap.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenSettings}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold hover:border-[#B99A65] cursor-pointer"
            >
              <Settings2 className="w-3.5 h-3.5 text-[#B99A65]" />
              <span>Statutory Settings</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingProjId(null);
                setProjForm({
                  name: '',
                  loc: '',
                  ward: 'K/W-Ward',
                  rera: 'P51800045',
                  rate: 38000,
                  rr: 25000,
                  stM: 6,
                  stF: 5,
                  slabPct: 40,
                  possDate: '2027-12-31',
                });
                setShowProjModal(true);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Project Rate</span>
            </button>
          </div>
        </div>

        <div className="erp-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F5EF] dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                  <th className="py-2.5 px-4">Project &amp; Micro-Market</th>
                  <th className="py-2.5 px-4">BMC Ward &amp; MahaRERA No</th>
                  <th className="py-2.5 px-4 text-right">Base Rate (₹/sf)</th>
                  <th className="py-2.5 px-4 text-right">Ready Reckoner (₹/sf)</th>
                  <th className="py-2.5 px-4 text-right">Stamp Duty (M / F)</th>
                  <th className="py-2.5 px-4 text-right">Slab %</th>
                  <th className="py-2.5 px-4">RERA Possession</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                {projects.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 px-4">
                      <div className="font-semibold">{p.name}</div>
                      <div className="text-[11px] text-[#718078]">{p.loc}</div>
                    </td>
                    <td className="py-2.5 px-4 font-mono">
                      <div>{p.ward}</div>
                      <div className="text-[11px] text-[#B99A65]">{p.rera}</div>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold">
                      {formatINR(p.rate)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                      {formatINR(p.rr)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                      {p.stM}% / {p.stF}%
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-[#27865A]">
                      {p.slabPct}%
                    </td>
                    <td className="py-2.5 px-4 font-mono">{p.possDate}</td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProjId(p.id);
                            setProjForm({
                              name: p.name,
                              loc: p.loc,
                              ward: p.ward,
                              rera: p.rera,
                              rate: p.rate,
                              rr: p.rr,
                              stM: p.stM,
                              stF: p.stF,
                              slabPct: p.slabPct,
                              possDate: p.possDate,
                            });
                            setShowProjModal(true);
                          }}
                          className="p-1.5 rounded-lg text-[#718078] dark:text-[#CBD5E1] hover:bg-[#062B23]/10 dark:hover:bg-white/10 cursor-pointer"
                          title="Edit Project Rate"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busyId === `del-pr-${p.id}`}
                          onClick={() =>
                            runMutation(
                              `del-pr-${p.id}`,
                              () => crmApi.deleteProject(p.id),
                              `Deleted project rate ${p.name}`
                            )
                          }
                          className="p-1.5 rounded-lg text-[#EF4444] hover:bg-[#EF4444]/15 cursor-pointer"
                          title="Delete Project Rate"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {showProjModal && (
          <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await runMutation(
                  'save-proj',
                  () => crmApi.saveProject(projForm, editingProjId || undefined),
                  editingProjId
                    ? `Updated project rate for ${projForm.name}`
                    : `Added project rate for ${projForm.name}`
                );
                if (ok) {
                  setShowProjModal(false);
                  setEditingProjId(null);
                }
              }}
              className="w-full max-w-lg erp-card p-5 space-y-3"
            >
              <div className="flex justify-between items-center">
                <h4 className="font-display font-bold text-sm">
                  {editingProjId ? `Edit Project Rate — ${projForm.name}` : 'Add Project & RERA Rate'}
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    setShowProjModal(false);
                    setEditingProjId(null);
                  }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Short Name (e.g. Chembur)"
                  value={projForm.name}
                  onChange={(e) => setProjForm({ ...projForm, name: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                />
                <input
                  required
                  placeholder="Location / Tower Name"
                  value={projForm.loc}
                  onChange={(e) => setProjForm({ ...projForm, loc: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
                />
                <input
                  placeholder="BMC Ward (e.g. K/W-Ward)"
                  value={projForm.ward}
                  onChange={(e) => setProjForm({ ...projForm, ward: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                />
                <input
                  placeholder="MahaRERA Reg No"
                  value={projForm.rera}
                  onChange={(e) => setProjForm({ ...projForm, rera: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                />
                <input
                  type="number"
                  placeholder="Base Rate ₹/sf"
                  value={projForm.rate}
                  onChange={(e) => setProjForm({ ...projForm, rate: Number(e.target.value) })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                />
                <input
                  type="number"
                  placeholder="Ready Reckoner ₹/sf"
                  value={projForm.rr}
                  onChange={(e) => setProjForm({ ...projForm, rr: Number(e.target.value) })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                />
                <input
                  type="number"
                  step="0.5"
                  placeholder="Male Stamp Duty %"
                  value={projForm.stM}
                  onChange={(e) => setProjForm({ ...projForm, stM: Number(e.target.value) })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                />
                <input
                  type="number"
                  step="0.5"
                  placeholder="Female Stamp Duty %"
                  value={projForm.stF}
                  onChange={(e) => setProjForm({ ...projForm, stF: Number(e.target.value) })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                />
                <input
                  type="number"
                  placeholder="Slab Completion %"
                  value={projForm.slabPct}
                  onChange={(e) => setProjForm({ ...projForm, slabPct: Number(e.target.value) })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                />
                <input
                  type="date"
                  placeholder="RERA Possession Date"
                  value={projForm.possDate}
                  onChange={(e) => setProjForm({ ...projForm, possDate: e.target.value })}
                  className="px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-mono"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowProjModal(false);
                    setEditingProjId(null);
                  }}
                  className="px-3 py-1.5 text-xs border border-[#E8DFD2] dark:border-[#1C3D34] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs bg-[#062B23] text-white rounded-lg font-semibold"
                >
                  {editingProjId ? 'Update Project Rate' : 'Save Project Rate'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // 13. MIS & STATUTORY REPORTS
  if (activeTab === 'mis') {
    const totalAV = bookings.reduce((s, b) => s + b.av, 0);
    const unsoldVal = units
      .filter((u) => u.status === 'Available' || u.status === 'On Hold')
      .reduce((s, u) => s + u.area * u.rate, 0);
    const verifiedBase = collections
      .filter((c) => c.status === 'Verified' || c.status === 'Cleared to RERA Escrow')
      .reduce((s, c) => s + c.amount, 0);

    return (
      <div className="space-y-4">
        <div className="erp-card p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-bold">
              MIS &amp; Statutory Compliance Reports (MahaRERA / Escrow / TDS 26QB)
            </h3>
            <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
              Consolidated portfolio reconciliation across Mumbai towers ({cfg.esc}% RERA Escrow vs {100 - cfg.esc}% Developer Free)
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onExportMisCsv}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] text-xs font-semibold hover:border-[#B99A65] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#B99A65]" />
              <span>Export MIS CSV</span>
            </button>
            <button
              type="button"
              onClick={() =>
                exportToExcel(
                  'Mumbai_CRM_Sales_Escrow_MIS.xlsx',
                  ['Unit', 'Project', 'Floor', 'Config', 'Carpet SqFt', 'Rate/SqFt', 'Value INR', 'Status', 'Allottee'],
                  units.map((u) => [
                    u.no,
                    u.project,
                    u.floor,
                    u.type,
                    u.area,
                    u.rate,
                    u.area * u.rate,
                    u.status,
                    u.buyerName || '-',
                  ]),
                  'CRM_Portfolio_MIS'
                )
              }
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#062B23] text-white text-xs font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Excel Workbook</span>
            </button>
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <div className="erp-card p-4">
            <div className="text-xs text-[#718078] dark:text-[#9BB1A7]">Total Booked Agreement Value</div>
            <div className="font-mono tabular-nums text-xl font-bold mt-1">
              {formatCrores(totalAV)}
            </div>
            <div className="text-[11px] text-[#718078] mt-1">{bookings.length} active allotments</div>
          </div>
          <div className="erp-card p-4">
            <div className="text-xs text-[#718078] dark:text-[#9BB1A7]">
              {cfg.esc}% Designated RERA Escrow
            </div>
            <div className="font-mono tabular-nums text-xl font-bold text-[#27865A] mt-1">
              {formatCrores((verifiedBase * cfg.esc) / 100)}
            </div>
            <div className="text-[11px] text-[#718078] mt-1">
              Ex-GST verified base: {formatCrores(verifiedBase)}
            </div>
          </div>
          <div className="erp-card p-4">
            <div className="text-xs text-[#718078] dark:text-[#9BB1A7]">Unsold Carpet Inventory</div>
            <div className="font-mono tabular-nums text-xl font-bold text-[#B99A65] mt-1">
              {formatCrores(unsoldVal)}
            </div>
            <div className="text-[11px] text-[#718078] mt-1">
              {units.filter((u) => u.status === 'Available' || u.status === 'On Hold').length} open units
            </div>
          </div>
        </div>

        <div className="erp-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8F5EF] dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] text-[#718078] dark:text-[#9BB1A7]">
                  <th className="py-2.5 px-4">Project</th>
                  <th className="py-2.5 px-4">MahaRERA Reg</th>
                  <th className="py-2.5 px-4 text-right">Units Sold / Total</th>
                  <th className="py-2.5 px-4 text-right">Booked Sales (₹ Cr)</th>
                  <th className="py-2.5 px-4 text-right">Unsold Stock (₹ Cr)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
                {projects.map((p) => {
                  const pUnits = units.filter((u) => u.project === p.name);
                  const pSold = pUnits.filter((u) => u.status === 'Booked' || u.status === 'Handover');
                  const pBookings = bookings.filter((b) =>
                    pUnits.some((u) => u.no === b.unit)
                  );
                  const bookedSum = pBookings.reduce((s, b) => s + b.av, 0);
                  const unsoldSum = pUnits
                    .filter((u) => u.status === 'Available' || u.status === 'On Hold')
                    .reduce((s, u) => s + u.area * u.rate, 0);
                  return (
                    <tr key={p.id}>
                      <td className="py-2.5 px-4 font-semibold">{p.name}</td>
                      <td className="py-2.5 px-4 font-mono text-[#B99A65]">{p.rera}</td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        {pSold.length} / {pUnits.length}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold">
                        {formatCrores(bookedSum)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                        {formatCrores(unsoldSum)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
