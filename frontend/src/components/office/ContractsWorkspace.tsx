import React from 'react';
import { Scale } from 'lucide-react';
import { useERP } from '../../context/ERPContext';

export const ContractsWorkspace: React.FC = () => {
  const { activeProject, contracts } = useERP();
  const projectClauses = contracts.filter((c) => c.projectId === activeProject.id);
  const displayClauses = projectClauses.length > 0 ? projectClauses : contracts;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-xl font-bold text-[#26352F] dark:text-[#F0ECE3]">
          Contracts &amp; Claims — {activeProject.name}
        </h1>
        <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
          {activeProject.contractType} · Price Escalation, Monsoon EOT &amp; MahaRERA Safeguards
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {displayClauses.map((cl) => (
          <div
            key={cl.id}
            className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 flex flex-wrap items-start justify-between gap-4"
          >
            <div className="max-w-3xl">
              <div className="flex items-center gap-2 text-xs font-mono text-[#B99A65]">
                <Scale className="w-3.5 h-3.5" />
                <span>{cl.clauseRef}</span>
                <span>·</span>
                <span>{cl.framework}</span>
              </div>
              <h3 className="font-display text-base font-bold mt-1">{cl.title}</h3>
              <p className="text-sm text-[#718078] dark:text-[#9BB1A7] mt-1.5 leading-relaxed">
                {cl.summary}
              </p>
            </div>
            <div className="text-right shrink-0">
              <div
                className={`text-xs font-semibold ${
                  cl.riskExposure === 'High'
                    ? 'text-[#DC5555]'
                    : cl.riskExposure === 'Medium'
                    ? 'text-[#D69A28]'
                    : 'text-[#27865A]'
                }`}
              >
                {cl.riskExposure} Exposure
              </div>
              <div className="text-xs text-[#718078] dark:text-[#9BB1A7] mt-1">
                Status: {cl.claimStatus}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
