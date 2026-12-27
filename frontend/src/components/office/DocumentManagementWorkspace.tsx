import React, { useState } from 'react';
import { Plus, FileText, X } from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { ImportButton } from '../import/ImportButton';
import { DocumentRecord } from '../../types/erp';

export const DocumentManagementWorkspace: React.FC = () => {
  const { activeProject, documents, addDocument } = useERP();
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    docNumber: 'BMC-NOC-2026-19',
    title: '',
    category: 'IFC Drawing' as DocumentRecord['category'],
    revision: 'Rev 01',
    issuedBy: 'Tata Consulting Engineers',
  });

  const projectDocs = documents.filter((d) => d.projectId === activeProject.id);
  const list = projectDocs.length > 0 ? projectDocs : documents;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-[#26352F] dark:text-[#F0ECE3]">
            Document Control, IFC Drawings &amp; Statutory NOCs — {activeProject.name}
          </h1>
          <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
            MCGM/BMC Commencement · MahaRERA Filings · Mumbai Fire Brigade · IFC Blueprints
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ImportButton
            entityOptions={['engineering_documents', 'document_approvals']}
            label="Import Excel / CSV"
            moduleTitle="Document Control"
            rbacModuleKey="pmo"
            variant="compact"
          />
          <button
            onClick={() => setShowAdd(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Register Document</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {list.map((doc) => (
          <div
            key={doc.id}
            className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-4 flex items-start gap-3"
          >
            <div className="p-2.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] text-[#B99A65] shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-[#B99A65]">{doc.docNumber} · {doc.revision}</span>
                <span className={`text-xs font-semibold ${doc.status === 'Approved / IFC' ? 'text-[#27865A]' : 'text-[#D69A28]'}`}>
                  {doc.status}
                </span>
              </div>
              <h4 className="font-semibold text-sm mt-1">{doc.title}</h4>
              <div className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-1">
                {doc.category} · Issued by {doc.issuedBy} ({doc.issueDate})
              </div>
            </div>
          </div>
        ))}
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addDocument({
                ...form,
                projectId: activeProject.id,
                issueDate: '2026-11-18',
                status: 'Approved / IFC',
              });
              setShowAdd(false);
            }}
            className="w-full max-w-md bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-3"
          >
            <div className="flex justify-between items-center">
              <h4 className="font-display font-bold text-sm">Register Drawing / Statutory NOC</h4>
              <button type="button" onClick={() => setShowAdd(false)}><X className="w-4 h-4" /></button>
            </div>
            <input required placeholder="Document / Drawing Number" value={form.docNumber} onChange={(e) => setForm({ ...form, docNumber: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] font-mono text-sm" />
            <input required placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] text-sm" />
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as DocumentRecord['category'] })} className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] text-sm">
              <option>IFC Drawing</option>
              <option>RERA NOC</option>
              <option>Municipal / BMC</option>
              <option>Fire & Aviation</option>
              <option>Structural Audit</option>
            </select>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAdd(false)} className="px-3 py-1.5 text-xs border rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-1.5 text-xs bg-[#062B23] text-white rounded-lg font-semibold">Save Document</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
