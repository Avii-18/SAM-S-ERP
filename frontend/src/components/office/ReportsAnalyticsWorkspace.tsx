import React, { useEffect, useRef } from 'react';
import Chart from 'chart.js/auto';
import { FileSpreadsheet } from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { formatCrores, exportToExcel } from '../../utils/formatters';

export const ReportsAnalyticsWorkspace: React.FC = () => {
  const { projects, activeProject, theme, setActiveProjectId } = useERP();
  const barRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!barRef.current) return;
    const isDark = theme === 'dark';
    const textColor = isDark ? '#C4D2CB' : '#718078';
    const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(39,51,47,0.08)';

    const chart = new Chart(barRef.current, {
      type: 'bar',
      data: {
        labels: projects.map((p) => p.code),
        datasets: [
          {
            label: 'Certified RA Revenue (₹ Cr)',
            data: projects.map((p) => Number((p.certifiedWork / 1e7).toFixed(2))),
            backgroundColor: '#27865A',
            borderRadius: 4,
          },
          {
            label: 'Actual Cost Incurred (₹ Cr)',
            data: projects.map((p) => Number((p.actualCost / 1e7).toFixed(2))),
            backgroundColor: '#B99A65',
            borderRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { labels: { color: textColor, font: { size: 11 } } },
        },
        scales: {
          x: { ticks: { color: textColor }, grid: { display: false } },
          y: {
            ticks: { color: textColor, callback: (v) => `₹${v} Cr` },
            grid: { color: gridColor },
          },
        },
      },
    });
    return () => chart.destroy();
  }, [projects, theme]);

  const handleExportPL = () => {
    exportToExcel(
      'SAMS_Portfolio_PL_Report.xlsx',
      ['Code', 'Project', 'Contract Budget (INR)', 'Certified RA (INR)', 'Actual Cost (INR)', 'Gross Margin (INR)', 'Paid (INR)', 'Retention (INR)'],
      projects.map((p) => [
        p.code,
        p.name,
        p.baselineBudget,
        p.certifiedWork,
        p.actualCost,
        p.certifiedWork - p.actualCost,
        p.paidAmount,
        p.retentionAmount,
      ]),
      'Portfolio_PL'
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold text-[#26352F] dark:text-[#F0ECE3]">
            Executive Project-Wise P&amp;L &amp; Cashflow Analytics
          </h1>
          <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
            Active Focus: {activeProject.name} · Portfolio Margin &amp; Receivables Reconciliation
          </p>
        </div>
        <button
          onClick={handleExportPL}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold"
        >
          <FileSpreadsheet className="w-3.5 h-3.5" />
          <span>Export Portfolio P&amp;L Excel</span>
        </button>
      </div>

      <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5">
        <h3 className="font-display text-sm font-bold mb-3">Certified Revenue vs Actual Cost by Site (₹ Cr)</h3>
        <div className="h-[260px] relative">
          <canvas ref={barRef} />
        </div>
      </div>

      <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-[#F8F5EF]/60 dark:bg-[#133A2F] border-b border-[#E8DFD2] dark:border-[#1C3D34] text-[11px] text-[#718078]">
                <th className="py-2.5 px-4">Project</th>
                <th className="py-2.5 px-4 text-right">Contract Value</th>
                <th className="py-2.5 px-4 text-right">Certified Work</th>
                <th className="py-2.5 px-4 text-right">Actual Cost</th>
                <th className="py-2.5 px-4 text-right">Operating Margin</th>
                <th className="py-2.5 px-4 text-right">Receivable / Retention</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8DFD2] dark:divide-[#1C3D34]">
              {projects.map((p) => {
                const margin = p.certifiedWork - p.actualCost;
                const marginPct = p.certifiedWork > 0 ? ((margin / p.certifiedWork) * 100).toFixed(1) : '0.0';
                const receivable = p.certifiedWork - p.paidAmount;
                return (
                  <tr
                    key={p.id}
                    onClick={() => setActiveProjectId(p.id)}
                    className={`cursor-pointer ${
                      p.id === activeProject.id ? 'bg-[#F4EEE4] dark:bg-[#133A2F]' : 'hover:bg-[#F8F5EF] dark:hover:bg-[#182220]'
                    }`}
                  >
                    <td className="py-3 px-4">
                      <div className="font-semibold">{p.name}</div>
                      <div className="font-mono text-[11px] text-[#B99A65]">{p.code}</div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{formatCrores(p.baselineBudget)}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{formatCrores(p.certifiedWork)}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{formatCrores(p.actualCost)}</td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-[#27865A] tabular-nums">
                      {formatCrores(margin)} ({marginPct}%)
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                      <div>AR: {formatCrores(receivable)}</div>
                      <div className="text-[#B99A65]">Ret: {formatCrores(p.retentionAmount)}</div>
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
};
