import React, { useMemo, useState } from 'react';
import {
  Building2,
  FileUp,
  Layers,
  Plus,
  Trash2,
  X,
  CheckCircle2,
  FileText,
} from 'lucide-react';
import { Project, ProjectBuildingRecord } from '../../types/erp';

const PROJECT_TYPES = [
  'Residential Building',
  'Commercial Building',
  'Industrial Building',
  'Residential Colony / Township',
  'Apartment Complex',
  'Villa Development',
  'Mixed-Use Development',
  'Infrastructure Project',
  'Road Construction',
  'Bridge Construction',
  'Institutional Building',
  'Custom Project',
];

const DEPARTMENTS = [
  'Executive & PMO',
  'Engineering & Technical',
  'Site Operations',
  'Procurement & Supply Chain',
  'Estimation & Commercial',
  'Real Estate CRM',
  'QA/QC & HSE',
];

interface ProjectFormModalProps {
  initialProject?: Project | null;
  onClose: () => void;
  onSaved: (projectId: string) => void;
  onSaveProject: (
    project: Partial<Project> & { name: string },
    options?: {
      buildings?: Partial<ProjectBuildingRecord>[];
      submitForApproval?: boolean;
      files?: File[];
      docCategory?: string;
    }
  ) => Promise<{ ok: boolean; projectId?: string; error?: string }>;
}

export const ProjectFormModal: React.FC<ProjectFormModalProps> = ({
  initialProject,
  onClose,
  onSaved,
  onSaveProject,
}) => {
  const isEdit = Boolean(initialProject);
  const autoCode = useMemo(
    () => initialProject?.code || `SAMS-${Math.floor(100 + Math.random() * 899)}`,
    [initialProject?.code]
  );

  const [section, setSection] = useState<'basic' | 'type' | 'planning' | 'docs'>('basic');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: initialProject?.name || '',
    code: autoCode,
    clientName: initialProject?.clientName || '',
    description: initialProject?.description || '',
    category: initialProject?.category || 'Residential Development',
    location: initialProject?.location || '',
    city: initialProject?.city || 'Pune',
    siteAddress: initialProject?.siteAddress || initialProject?.location || '',
    projectManager: initialProject?.projectManager || 'Anil Deshpande (PM)',
    assignedEmployeesText: (initialProject?.assignedEmployees || ['Anil Deshpande', 'Sandeep Kulkarni']).join(', '),
    department: initialProject?.department || 'Executive & PMO',
    priority: (initialProject?.priority || 'High') as 'Low' | 'Medium' | 'High' | 'Critical',
    status: (initialProject?.status || 'On Track') as Project['status'],
    projectType: initialProject?.type || 'Residential Building',
    landAreaSqm: initialProject?.landAreaSqm || 12000,
    constructionAreaSqm: initialProject?.constructionAreaSqm || initialProject?.buaSqM || 24000,
    numBuildings: initialProject?.numBuildings || 1,
    numBlocks: initialProject?.numBlocks || 1,
    floors: initialProject?.floors || 12,
    basements: initialProject?.basements ?? 1,
    numApartments: initialProject?.numApartments || 48,
    numVillas: initialProject?.numVillas || 0,
    parkingCapacity: initialProject?.parkingCapacity || 60,
    landscapeAreaSqm: initialProject?.landscapeAreaSqm || 2400,
    roadInfraDetails: initialProject?.roadInfraDetails || '9m internal concrete road & stormwater drain',
    budgetCr: Number(((initialProject?.baselineBudget || 450000000) / 1e7).toFixed(2)),
    startDate: initialProject?.startDate || new Date().toISOString().slice(0, 10),
    targetDate: initialProject?.targetDate || '2028-06-30',
    durationMonths: initialProject?.durationMonths || 24,
    progress: initialProject?.progress ?? 0,
    workforceCount: initialProject?.workforceCount || 150,
    scope: initialProject?.scope || 'Turnkey Civil, MEP, Facade & External Infrastructure',
    specifications: initialProject?.specifications || 'IS 456 M40 Concrete, Fe 550D TMT, Low-E Glazing',
    submitForApproval: false,
  });

  const [customFields, setCustomFields] = useState<Array<{ key: string; value: string }>>(
    initialProject?.customFields || []
  );
  const [newCustomKey, setNewCustomKey] = useState('');
  const [newCustomVal, setNewCustomVal] = useState('');
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [docCategory, setDocCategory] = useState('Architectural Plan');

  const handleTypeSelect = (pt: string) => {
    const isTown = /township|colony/i.test(pt);
    const isVilla = /villa/i.test(pt);
    const isApt = /apartment|mixed/i.test(pt);
    const isInfra = /infra|road|bridge/i.test(pt);
    setForm((prev) => ({
      ...prev,
      projectType: pt,
      category: pt,
      numBuildings: isTown ? Math.max(4, prev.numBuildings) : isApt ? Math.max(2, prev.numBuildings) : 1,
      numVillas: isTown ? Math.max(8, prev.numVillas) : isVilla ? Math.max(10, prev.numVillas) : 0,
      floors: isVilla ? 2 : isInfra ? 1 : prev.floors < 3 ? 10 : prev.floors,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setErrorMsg('Project Name is required.');
      setSection('basic');
      return;
    }
    setSaving(true);
    setErrorMsg(null);

    const isTownship =
      /township|colony|mixed-use/i.test(form.projectType) || form.numBuildings >= 3;
    const buildingsList: Partial<ProjectBuildingRecord>[] = Array.from({
      length: Math.min(12, Math.max(1, form.numBuildings)),
    }).map((_, idx) => {
      const code = `BLD-${String.fromCharCode(65 + idx)}`;
      const cols = Math.min(3, form.numBuildings);
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      return {
        buildingCode: code,
        name: form.numBuildings > 1 ? `Building ${String.fromCharCode(65 + idx)}` : form.name,
        buildingType: form.projectType,
        floors: form.floors,
        basements: form.basements,
        apartmentsPerFloor: form.numApartments > 0 ? Math.max(2, Math.round(form.numApartments / (form.numBuildings * Math.max(1, form.floors)))) : 4,
        positionX: (col - (cols - 1) / 2) * 38,
        positionZ: (row - 0.5) * 42,
        widthM: 22,
        depthM: 16,
        floorHeightM: 3.2,
        progressPct: form.progress,
        status: form.progress >= 100 ? 'Completed' : 'In Progress',
      };
    });

    const res = await onSaveProject(
      {
        id: initialProject?.id,
        name: form.name.trim(),
        code: form.code.trim(),
        clientName: form.clientName.trim(),
        description: form.description.trim(),
        category: form.category,
        type: form.projectType,
        location: form.location.trim() || form.siteAddress.trim() || form.city,
        city: form.city.trim(),
        siteAddress: form.siteAddress.trim(),
        projectManager: form.projectManager.trim(),
        assignedEmployees: form.assignedEmployeesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        department: form.department,
        priority: form.priority,
        status: form.status,
        landAreaSqm: Number(form.landAreaSqm),
        constructionAreaSqm: Number(form.constructionAreaSqm),
        buaSqM: Number(form.constructionAreaSqm),
        numBuildings: Number(form.numBuildings),
        numBlocks: Number(form.numBlocks),
        floors: Number(form.floors),
        basements: Number(form.basements),
        numApartments: Number(form.numApartments),
        numVillas: Number(form.numVillas),
        parkingCapacity: Number(form.parkingCapacity),
        landscapeAreaSqm: Number(form.landscapeAreaSqm),
        roadInfraDetails: form.roadInfraDetails,
        baselineBudget: Math.round(Number(form.budgetCr) * 1e7),
        startDate: form.startDate,
        targetDate: form.targetDate,
        durationMonths: Number(form.durationMonths),
        progress: Number(form.progress),
        workforceCount: Number(form.workforceCount),
        scope: form.scope,
        specifications: form.specifications,
        customFields,
        isTownship,
      },
      {
        buildings: buildingsList,
        submitForApproval: !isEdit && form.submitForApproval,
        files: pendingFiles,
        docCategory,
      }
    );

    setSaving(false);
    if (!res.ok || !res.projectId) {
      setErrorMsg(res.error || 'Could not save project.');
      return;
    }
    onSaved(res.projectId);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#062B23] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <Building2 className="w-5 h-5 text-[#E8C58C]" />
            <div>
              <h2 className="text-sm font-bold">
                {isEdit ? `Edit Project — ${initialProject?.name}` : 'Create New Construction Project & 3D Twin'}
              </h2>
              <p className="text-[11px] text-[#C4D2CB]">
                Persists to Enterprise Project Registry, Multi-Building 3D BIM &amp; Connected ERP Modules
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded hover:bg-white/10">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="px-5 py-2.5 bg-[#F8F5EF] dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] flex flex-wrap gap-2 shrink-0">
          {[
            { id: 'basic', label: 'A. Basic Information' },
            { id: 'type', label: 'B. Project Type (12)' },
            { id: 'planning', label: 'C. Planning & Specs' },
            { id: 'docs', label: `D. Documents (${pendingFiles.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSection(t.id as typeof section)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                section === t.id
                  ? 'bg-[#062B23] text-white'
                  : 'bg-white dark:bg-[#0D2620] text-[#26352F] dark:text-[#C4D2CB] border border-[#E8DFD2] dark:border-[#1C3D34]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 font-medium">
              {errorMsg}
            </div>
          )}

          {section === 'basic' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div>
                <label className="block font-semibold mb-1 text-[#26352F] dark:text-[#F0ECE3]">Project Name *</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g., SAMS Emerald Residency Township"
                  className="w-full px-3 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1 text-[#26352F] dark:text-[#F0ECE3]">Auto Project ID / Code *</label>
                <input
                  required
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F] font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Client / Developer Company</label>
                <input
                  value={form.clientName}
                  onChange={(e) => setForm({ ...form, clientName: e.target.value })}
                  placeholder="e.g., Horizon Estates Pvt. Ltd."
                  className="w-full px-3 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Project Category</label>
                <input
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">City</label>
                <input
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Location Summary</label>
                <input
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  placeholder="e.g., Baner High Street Corridor, Pune"
                  className="w-full px-3 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block font-semibold mb-1">Complete Site Address</label>
                <input
                  value={form.siteAddress}
                  onChange={(e) => setForm({ ...form, siteAddress: e.target.value })}
                  placeholder="Plot / Survey Number, Sector, Landmark, PIN Code"
                  className="w-full px-3 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Project Manager</label>
                <input
                  value={form.projectManager}
                  onChange={(e) => setForm({ ...form, projectManager: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Department</label>
                <select
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]"
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Project Priority</label>
                <select
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: e.target.value as any })}
                  className="w-full px-3 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]"
                >
                  {['Low', 'Medium', 'High', 'Critical'].map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Project Status</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as Project['status'] })}
                  className="w-full px-3 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]"
                >
                  {['On Track', 'At Risk', 'Delayed', 'Completed'].map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block font-semibold mb-1">Assigned Employees (comma-separated)</label>
                <input
                  value={form.assignedEmployeesText}
                  onChange={(e) => setForm({ ...form, assignedEmployeesText: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block font-semibold mb-1">Project Description</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Summary of structural configuration, deliverables, and development objectives"
                  className="w-full px-3 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]"
                />
              </div>
            </div>
          )}

          {section === 'type' && (
            <div className="space-y-3">
              <p className="text-[#718078] dark:text-[#9BB1A7]">
                Select the construction project typology. Township, Apartment Complex, and Villa options automatically unlock multi-building &amp; external infrastructure 3D generation.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {PROJECT_TYPES.map((pt) => {
                  const selected = form.projectType === pt;
                  return (
                    <button
                      key={pt}
                      type="button"
                      onClick={() => handleTypeSelect(pt)}
                      className={`p-3 rounded-lg border text-left transition-all ${
                        selected
                          ? 'bg-[#062B23] text-white border-[#062B23] shadow-xs'
                          : 'bg-[#FAF7F2] dark:bg-[#133A2F] border-[#E8DFD2] dark:border-[#1C3D34] hover:border-[#B99A65]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">{pt}</span>
                        {selected && <CheckCircle2 className="w-4 h-4 text-[#E8C58C] shrink-0" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {section === 'planning' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Land Area (sq.m)</label>
                  <input type="number" min={0} value={form.landAreaSqm} onChange={(e) => setForm({ ...form, landAreaSqm: Number(e.target.value) })} className="w-full px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Construction Area (sq.m)</label>
                  <input type="number" min={100} value={form.constructionAreaSqm} onChange={(e) => setForm({ ...form, constructionAreaSqm: Number(e.target.value) })} className="w-full px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Buildings / Towers</label>
                  <input type="number" min={1} max={30} value={form.numBuildings} onChange={(e) => setForm({ ...form, numBuildings: Number(e.target.value) })} className="w-full px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Blocks / Wings</label>
                  <input type="number" min={1} max={30} value={form.numBlocks} onChange={(e) => setForm({ ...form, numBlocks: Number(e.target.value) })} className="w-full px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Floors (Above Ground)</label>
                  <input type="number" min={1} max={80} value={form.floors} onChange={(e) => setForm({ ...form, floors: Number(e.target.value) })} className="w-full px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Basements</label>
                  <input type="number" min={0} max={5} value={form.basements} onChange={(e) => setForm({ ...form, basements: Number(e.target.value) })} className="w-full px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Apartments / Units</label>
                  <input type="number" min={0} value={form.numApartments} onChange={(e) => setForm({ ...form, numApartments: Number(e.target.value) })} className="w-full px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Independent Villas</label>
                  <input type="number" min={0} value={form.numVillas} onChange={(e) => setForm({ ...form, numVillas: Number(e.target.value) })} className="w-full px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Parking Capacity (Bays)</label>
                  <input type="number" min={0} value={form.parkingCapacity} onChange={(e) => setForm({ ...form, parkingCapacity: Number(e.target.value) })} className="w-full px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Garden / Landscape (sq.m)</label>
                  <input type="number" min={0} value={form.landscapeAreaSqm} onChange={(e) => setForm({ ...form, landscapeAreaSqm: Number(e.target.value) })} className="w-full px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Total Budget (₹ Cr)</label>
                  <input type="number" step="0.5" min={1} value={form.budgetCr} onChange={(e) => setForm({ ...form, budgetCr: Number(e.target.value) })} className="w-full px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Current Progress (%)</label>
                  <input type="number" min={0} max={100} value={form.progress} onChange={(e) => setForm({ ...form, progress: Number(e.target.value) })} className="w-full px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Start Date</label>
                  <input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className="w-full px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Expected Completion</label>
                  <input type="date" value={form.targetDate} onChange={(e) => setForm({ ...form, targetDate: e.target.value })} className="w-full px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]" />
                </div>
                <div className="col-span-2">
                  <label className="block font-semibold mb-1">Road &amp; Infrastructure Details</label>
                  <input value={form.roadInfraDetails} onChange={(e) => setForm({ ...form, roadInfraDetails: e.target.value })} className="w-full px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]" />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Project Scope</label>
                  <textarea rows={2} value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value })} className="w-full px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Technical Specifications</label>
                  <textarea rows={2} value={form.specifications} onChange={(e) => setForm({ ...form, specifications: e.target.value })} className="w-full px-3 py-1.5 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]" />
                </div>
              </div>

              {/* Dynamic Custom Fields */}
              <div className="p-3 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] space-y-2">
                <div className="font-semibold flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#B99A65]" />
                  Additional Custom Attributes
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    value={newCustomKey}
                    onChange={(e) => setNewCustomKey(e.target.value)}
                    placeholder="Field name (e.g., RERA Reg No)"
                    className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded border border-[#E8DFD2] dark:border-[#1C3D34] bg-white dark:bg-[#0D2620]"
                  />
                  <input
                    value={newCustomVal}
                    onChange={(e) => setNewCustomVal(e.target.value)}
                    placeholder="Value (e.g., P52100049102)"
                    className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded border border-[#E8DFD2] dark:border-[#1C3D34] bg-white dark:bg-[#0D2620]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newCustomKey.trim()) return;
                      setCustomFields([...customFields, { key: newCustomKey.trim(), value: newCustomVal.trim() }]);
                      setNewCustomKey('');
                      setNewCustomVal('');
                    }}
                    className="px-3 py-1.5 rounded bg-[#062B23] text-white font-semibold inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </div>
                {customFields.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                    {customFields.map((cf, i) => (
                      <div key={i} className="flex items-center justify-between px-2.5 py-1 rounded bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34]">
                        <span className="truncate">
                          <strong>{cf.key}:</strong> {cf.value}
                        </span>
                        <button
                          type="button"
                          onClick={() => setCustomFields(customFields.filter((_, idx) => idx !== i))}
                          className="text-red-600 ml-2"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {section === 'docs' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Document Category</label>
                  <select
                    value={docCategory}
                    onChange={(e) => setDocCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] bg-[#FAF7F2] dark:bg-[#133A2F]"
                  >
                    {[
                      'Architectural Plan',
                      'Structural Drawing',
                      'Floor Plan',
                      'Elevation',
                      'Section Drawing',
                      'Site Masterplan',
                      'CAD / BIM File',
                      'BOQ / Contract Document',
                    ].map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
                {!isEdit && (
                  <label className="flex items-center gap-2 p-2.5 rounded-lg bg-[#FAF7F2] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] cursor-pointer self-end">
                    <input
                      type="checkbox"
                      checked={form.submitForApproval}
                      onChange={(e) => setForm({ ...form, submitForApproval: e.target.checked })}
                      className="accent-[#062B23]"
                    />
                    <span className="font-medium">Submit Charter to Approval Workflow (Pending Approval)</span>
                  </label>
                )}
              </div>

              <label className="block p-6 rounded-xl border-2 border-dashed border-[#B99A65] bg-[#FAF7F2] dark:bg-[#133A2F] text-center cursor-pointer hover:bg-[#F4EEE4] transition-colors">
                <FileUp className="w-8 h-8 text-[#B99A65] mx-auto mb-2" />
                <div className="font-semibold text-[#26352F] dark:text-[#F0ECE3]">
                  Drop or browse multi-file project documents (.pdf, .dwg, .dxf, .ifc, .png, .jpg, .xlsx, .docx)
                </div>
                <div className="text-[11px] text-[#718078] mt-1">
                  Up to 10 files (max 25 MB each) — stored permanently in project repository
                </div>
                <input
                  type="file"
                  multiple
                  accept=".pdf,.dwg,.dxf,.ifc,.png,.jpg,.jpeg,.xlsx,.xls,.csv,.doc,.docx"
                  className="hidden"
                  onChange={(e) => {
                    const files = Array.from(e.target.files || []);
                    setPendingFiles((prev) => [...prev, ...files]);
                    e.target.value = '';
                  }}
                />
              </label>

              {pendingFiles.length > 0 && (
                <div className="space-y-1.5">
                  {pendingFiles.map((f, idx) => (
                    <div key={idx} className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
                      <span className="flex items-center gap-2 truncate">
                        <FileText className="w-4 h-4 text-[#B99A65]" />
                        <span className="font-medium truncate">{f.name}</span>
                        <span className="text-[#718078]">({Math.round(f.size / 1024)} KB)</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setPendingFiles((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-red-600 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Footer */}
          <div className="pt-4 border-t border-[#E8DFD2] dark:border-[#1C3D34] flex items-center justify-between gap-3">
            <div className="text-[11px] text-[#718078]">
              Section {section.toUpperCase()} · {form.projectType}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-[#E8DFD2] dark:border-[#1C3D34] font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-lg bg-[#062B23] hover:bg-[#0B382D] text-white font-semibold disabled:opacity-60"
              >
                {saving
                  ? 'Saving Project...'
                  : isEdit
                    ? 'Save Project Updates'
                    : 'Create Project & Generate 3D Twin'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
