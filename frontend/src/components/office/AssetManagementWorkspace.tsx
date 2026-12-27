import React from 'react';
import { useERP } from '../../context/ERPContext';
import { ImportButton } from '../import/ImportButton';
import { formatINR } from '../../utils/formatters';

export const AssetManagementWorkspace: React.FC = () => {
  const { activeProject, assets } = useERP();
  const projectAssets = assets.filter((a) => a.projectId === activeProject.id);
  const list = projectAssets.length > 0 ? projectAssets : assets;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-[#26352F] dark:text-[#F0ECE3]">
            Plant, Machinery &amp; Fleet Assets — {activeProject.name}
          </h1>
          <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
            Tower Cranes · Leica Total Stations · Kirloskar DG Sets · Site Pickups &amp; CAD Workstations
          </p>
        </div>
        <ImportButton
          entityOptions={['equipment_assets', 'equipment_maintenance']}
          label="Import Equipment &amp; Maintenance"
          moduleTitle="Equipment & Machinery"
          rbacModuleKey="procurement"
          variant="compact"
        />
      </div>

      <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] text-[#718078]">
                <th className="py-2.5 px-4">Asset Code</th>
                <th className="py-2.5 px-4">Equipment / Model</th>
                <th className="py-2.5 px-4">Category</th>
                <th className="py-2.5 px-4 text-right">Hire / Run Rate</th>
                <th className="py-2.5 px-4 text-right">Utilization</th>
                <th className="py-2.5 px-4">Next Service</th>
                <th className="py-2.5 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
              {list.map((a) => (
                <tr key={a.id}>
                  <td className="py-3 px-4 font-mono font-semibold text-[#B99A65]">{a.assetCode}</td>
                  <td className="py-3 px-4">
                    <div className="font-semibold">{a.name}</div>
                    <div className="text-xs text-[#718078]">{a.makeModel}</div>
                  </td>
                  <td className="py-3 px-4 text-xs">{a.category}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{formatINR(a.dailyRateINR)}/day</td>
                  <td className="py-3 px-4 text-right font-mono font-bold text-[#27865A]">{a.utilizationPct}%</td>
                  <td className="py-3 px-4 font-mono text-xs">{a.nextServiceDate}</td>
                  <td className="py-3 px-4 text-xs font-semibold text-[#27865A]">{a.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
