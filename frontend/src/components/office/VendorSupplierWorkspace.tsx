import React, { useState } from 'react';
import { Search } from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { ImportButton } from '../import/ImportButton';
import { formatCrores } from '../../utils/formatters';

export const VendorSupplierWorkspace: React.FC = () => {
  const { activeProject, vendors } = useERP();
  const [filterText, setFilterText] = useState('');

  const projectVendors = vendors.filter((v) => v.projectId === activeProject.id);
  const baseList = projectVendors.length > 0 ? projectVendors : vendors;
  const filtered = baseList.filter(
    (v) =>
      v.name.toLowerCase().includes(filterText.toLowerCase()) ||
      v.gstin.toLowerCase().includes(filterText.toLowerCase()) ||
      v.category.toLowerCase().includes(filterText.toLowerCase())
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-[#26352F] dark:text-[#F0ECE3]">
            GSTIN Verified Vendor &amp; Supplier Directory — {activeProject.name}
          </h1>
          <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
            Tier-1 Indian Material &amp; OEM Suppliers · Quality &amp; OTD Scoring
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-64">
            <Search className="w-3.5 h-3.5 text-[#B99A65] absolute left-3 top-2.5" />
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Filter vendor or GSTIN..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] text-xs"
            />
          </div>
          <ImportButton
            defaultEntityKey="vendors"
            entityOptions={['vendors']}
            label="Import Vendors"
            moduleTitle="Vendor Management"
            rbacModuleKey="procurement"
            variant="compact"
          />
        </div>
      </div>

      <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] text-[#718078]">
                <th className="py-2.5 px-4">Supplier Name</th>
                <th className="py-2.5 px-4">GSTIN / PAN</th>
                <th className="py-2.5 px-4">Category &amp; City</th>
                <th className="py-2.5 px-4 text-right">Quality Score</th>
                <th className="py-2.5 px-4 text-right">On-Time %</th>
                <th className="py-2.5 px-4 text-right">Active PO Value</th>
                <th className="py-2.5 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
              {filtered.map((v) => (
                <tr key={v.id}>
                  <td className="py-3 px-4 font-semibold">{v.name}</td>
                  <td className="py-3 px-4 font-mono text-xs">
                    <div>{v.gstin}</div>
                    <div className="text-[#718078]">PAN: {v.pan}</div>
                  </td>
                  <td className="py-3 px-4 text-xs">
                    <div>{v.category}</div>
                    <div className="text-[#718078]">{v.city}</div>
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-bold text-[#27865A]">{v.qualityScore}/100</td>
                  <td className="py-3 px-4 text-right font-mono">{v.onTimeDeliveryPct}%</td>
                  <td className="py-3 px-4 text-right font-mono font-semibold">{formatCrores(v.activePOValue)}</td>
                  <td className="py-3 px-4 text-xs font-semibold text-[#27865A]">{v.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
