import React, { useEffect, useRef, useState, useMemo } from 'react';
import * as d3 from 'd3';
import { ZoomIn, ZoomOut, RotateCcw, Diamond, GitBranch, X } from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { MilestoneGate, WBSPhase } from '../../types/erp';
import {
  formatDisplayDate,
  isoMonthDate,
  monthLabelShort,
  syncMilestoneDates,
  syncWBSPhaseDates,
} from '../../utils/pmoIndianEngine';

type PhaseFilter = 'All' | 'Active' | 'Critical' | 'Done';

export const PMOMilestoneTimeline: React.FC = () => {
  const {
    activeProject,
    wbsPhases,
    milestones,
    updateWBSPhase,
    updateWBSPhaseProgress,
    updateMilestoneGate,
    theme,
  } = useERP();

  const svgRef = useRef<SVGSVGElement>(null);
  const zoomBehaviorRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);

  const [filter, setFilter] = useState<PhaseFilter>('All');
  const [showLinks, setShowLinks] = useState(true);
  const [showGates, setShowGates] = useState(true);
  const [zoomLevel, setZoomLevel] = useState(1);

  const [tooltip, setTooltip] = useState<{
    x: number;
    y: number;
    title: string;
    subtitle: string;
  } | null>(null);

  const [editingPhase, setEditingPhase] = useState<WBSPhase | null>(null);
  const [editingMilestone, setEditingMilestone] = useState<MilestoneGate | null>(null);

  const projectPhases = useMemo(() => {
    const raw = wbsPhases.filter((p) => p.projectId === activeProject.id);
    const list =
      raw.length > 0
        ? raw
        : [
            {
              id: `${activeProject.id}-1`,
              projectId: activeProject.id,
              wbsCode: '1.0',
              name: 'Mobilisation & Statutory NOCs',
              startMonth: 1,
              durationMonths: 3,
              progress: 100,
              weightPct: 10,
              isCritical: true,
              predecessorIds: [],
              owner: 'PMO Cell',
              status: 'Completed' as const,
            },
            {
              id: `${activeProject.id}-2`,
              projectId: activeProject.id,
              wbsCode: '2.0',
              name: 'Substructure & Piling',
              startMonth: 3,
              durationMonths: 4,
              progress: 100,
              weightPct: 20,
              isCritical: true,
              predecessorIds: [`${activeProject.id}-1`],
              owner: 'Site Civil',
              status: 'Completed' as const,
            },
            {
              id: `${activeProject.id}-3`,
              projectId: activeProject.id,
              wbsCode: '3.0',
              name: 'Superstructure RCC & Steel',
              startMonth: 6,
              durationMonths: 8,
              progress: Math.min(100, activeProject.progress + 10),
              weightPct: 35,
              isCritical: true,
              predecessorIds: [`${activeProject.id}-2`],
              owner: 'Site Civil',
              status: 'In Progress' as const,
            },
            {
              id: `${activeProject.id}-4`,
              projectId: activeProject.id,
              wbsCode: '4.0',
              name: 'MEP & Facade Systems',
              startMonth: 11,
              durationMonths: 7,
              progress: Math.max(0, activeProject.progress - 15),
              weightPct: 25,
              isCritical: false,
              predecessorIds: [`${activeProject.id}-3`],
              owner: 'MEP Lead',
              status: 'In Progress' as const,
            },
            {
              id: `${activeProject.id}-5`,
              projectId: activeProject.id,
              wbsCode: '5.0',
              name: 'Testing, Fire NOC & OC Handover',
              startMonth: 18,
              durationMonths: 6,
              progress: activeProject.progress > 80 ? 40 : 0,
              weightPct: 10,
              isCritical: true,
              predecessorIds: [`${activeProject.id}-4`],
              owner: 'Director',
              status: 'Planned' as const,
            },
          ];

    return list
      .map((ph) =>
        syncWBSPhaseDates(
          ph,
          activeProject.startDate,
          activeProject.workDaysPerWeek || 6,
          Boolean(ph.startDate && ph.finishDate)
        )
      )
      .sort((a, b) => a.wbsCode.localeCompare(b.wbsCode, undefined, { numeric: true }));
  }, [wbsPhases, activeProject]);

  const projectMilestones = useMemo(() => {
    const raw = milestones.filter((m) => m.projectId === activeProject.id);
    const list =
      raw.length > 0
        ? raw
        : [
            {
              id: `${activeProject.id}-G1`,
              projectId: activeProject.id,
              code: 'G1',
              title: 'Substructure Completion',
              baselineMonth: 7,
              forecastMonth: 7,
              status: 'Completed' as const,
              phaseId: `${activeProject.id}-2`,
            },
            {
              id: `${activeProject.id}-G2`,
              projectId: activeProject.id,
              code: 'G2',
              title: 'Superstructure Top-Out',
              baselineMonth: 14,
              forecastMonth: 14.5,
              status: 'On-Track' as const,
              phaseId: `${activeProject.id}-3`,
            },
            {
              id: `${activeProject.id}-G3`,
              projectId: activeProject.id,
              code: 'G3',
              title: 'OC & Authority Handover',
              baselineMonth: 24,
              forecastMonth: 24,
              status: 'On-Track' as const,
              phaseId: `${activeProject.id}-5`,
            },
          ];
    return list.map((ms) =>
      syncMilestoneDates(ms, activeProject.startDate, Boolean(ms.targetDate || ms.forecastDate))
    );
  }, [milestones, activeProject]);

  const filteredPhases = useMemo(() => {
    return projectPhases.filter((p) => {
      if (filter === 'Active') return p.status === 'In Progress' || p.status === 'At Risk';
      if (filter === 'Critical') return p.isCritical;
      if (filter === 'Done') return p.status === 'Completed' || p.progress === 100;
      return true;
    });
  }, [projectPhases, filter]);

  const maxTimelineMonth = useMemo(() => {
    const phaseMax = projectPhases.reduce(
      (mx, ph) => Math.max(mx, Math.ceil(ph.startMonth + ph.durationMonths)),
      0
    );
    const gateMax = projectMilestones.reduce(
      (mx, ms) => Math.max(mx, Math.ceil(Math.max(ms.baselineMonth, ms.forecastMonth))),
      0
    );
    return Math.max(activeProject.durationMonths || 24, phaseMax, gateMax, 24);
  }, [activeProject.durationMonths, projectPhases, projectMilestones]);

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const isDark = theme === 'dark';
    const labelColW = 240;
    const totalW = 980;
    const rightPad = 24;
    const milestoneLaneH = showGates ? 68 : 28;
    const rowH = 38;
    const bottomPad = activeProject.startDate ? 46 : 36;
    const totalH = milestoneLaneH + Math.max(filteredPhases.length, 1) * rowH + bottomPad;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();
    svg.attr('viewBox', `0 0 ${totalW} ${totalH}`).attr('height', totalH);

    const maxMonth = maxTimelineMonth;
    const xBase = d3
      .scaleLinear()
      .domain([0, maxMonth])
      .range([labelColW, totalW - rightPad]);

    const defs = svg.append('defs');
    defs
      .append('clipPath')
      .attr('id', 'timeline-clip')
      .append('rect')
      .attr('x', labelColW)
      .attr('y', 0)
      .attr('width', totalW - labelColW - rightPad + 8)
      .attr('height', totalH);

    const pattern = defs
      .append('pattern')
      .attr('id', 'critical-hatch')
      .attr('width', 6)
      .attr('height', 6)
      .attr('patternUnits', 'userSpaceOnUse')
      .attr('patternTransform', 'rotate(45)');
    pattern
      .append('line')
      .attr('x1', 0)
      .attr('y1', 0)
      .attr('x2', 0)
      .attr('y2', 6)
      .attr('stroke', 'rgba(184,92,80,0.45)')
      .attr('stroke-width', 2);

    const chartGroup = svg.append('g').attr('clip-path', 'url(#timeline-clip)');
    const labelsGroup = svg.append('g');

    labelsGroup
      .append('rect')
      .attr('x', 0)
      .attr('y', 0)
      .attr('width', labelColW)
      .attr('height', totalH)
      .attr('fill', isDark ? '#0D2620' : '#FFFFFF');

    labelsGroup
      .append('line')
      .attr('x1', labelColW)
      .attr('y1', 0)
      .attr('x2', labelColW)
      .attr('y2', totalH)
      .attr('stroke', isDark ? '#1C3D34' : '#E8DFD2');

    if (showGates) {
      labelsGroup
        .append('text')
        .attr('x', 12)
        .attr('y', 36)
        .attr('fill', isDark ? '#E8C58C' : '#B99A65')
        .attr('font-size', '11px')
        .attr('font-weight', '700')
        .text('CONTRACT MILESTONE GATES');
    }

    const renderScene = (xScale: d3.ScaleLinear<number, number>) => {
      chartGroup.selectAll('*').remove();

      const step = maxMonth > 36 ? 4 : 2;
      const ticks = d3.range(0, maxMonth + 1, step);
      chartGroup
        .selectAll('line.grid-v')
        .data(ticks)
        .enter()
        .append('line')
        .attr('class', 'grid-v')
        .attr('x1', (d) => xScale(d))
        .attr('x2', (d) => xScale(d))
        .attr('y1', 16)
        .attr('y2', totalH - bottomPad)
        .attr('stroke', isDark ? 'rgba(255,255,255,0.06)' : 'rgba(39,51,47,0.08)');

      // Month axis labels
      chartGroup
        .selectAll('text.axis-m')
        .data(ticks)
        .enter()
        .append('text')
        .attr('class', 'axis-m')
        .attr('x', (d) => xScale(d))
        .attr('y', activeProject.startDate ? totalH - 22 : totalH - 12)
        .attr('text-anchor', 'middle')
        .attr('fill', isDark ? '#9BB1A7' : '#718078')
        .attr('font-size', '10px')
        .attr('font-family', 'JetBrains Mono, monospace')
        .text((d) => `M${d}`);

      // Calendar date row synced to project startDate
      if (activeProject.startDate) {
        chartGroup
          .selectAll('text.axis-date')
          .data(ticks)
          .enter()
          .append('text')
          .attr('class', 'axis-date')
          .attr('x', (d) => xScale(d))
          .attr('y', totalH - 9)
          .attr('text-anchor', 'middle')
          .attr('fill', isDark ? '#E8C58C' : '#B99A65')
          .attr('font-size', '9px')
          .attr('font-family', 'JetBrains Mono, monospace')
          .text((d) => {
            const label = monthLabelShort(Math.max(1, d), activeProject.startDate);
            return label.includes('·') ? label.split('·')[1].trim() : '';
          });
      }

      filteredPhases.forEach((_, idx) => {
        const y = milestoneLaneH + idx * rowH;
        chartGroup
          .append('line')
          .attr('x1', labelColW)
          .attr('x2', totalW - rightPad)
          .attr('y1', y)
          .attr('y2', y)
          .attr('stroke', isDark ? 'rgba(255,255,255,0.05)' : 'rgba(39,51,47,0.06)');
      });

      if (showLinks) {
        const phasePos = new Map<string, { x1: number; x2: number; y: number }>();
        filteredPhases.forEach((ph, idx) => {
          phasePos.set(ph.id, {
            x1: xScale(ph.startMonth),
            x2: xScale(ph.startMonth + ph.durationMonths),
            y: milestoneLaneH + idx * rowH + rowH / 2,
          });
        });

        filteredPhases.forEach((ph) => {
          const target = phasePos.get(ph.id);
          if (!target) return;
          ph.predecessorIds.forEach((predId) => {
            const src = phasePos.get(predId);
            if (!src) return;
            const midX = src.x2 + 8;
            const pathStr = `M ${src.x2} ${src.y} L ${midX} ${src.y} L ${midX} ${target.y} L ${target.x1} ${target.y}`;
            chartGroup
              .append('path')
              .attr('d', pathStr)
              .attr('fill', 'none')
              .attr('stroke', isDark ? '#9BB1A7' : '#B99A65')
              .attr('stroke-width', 1.2)
              .attr('stroke-opacity', 0.55);
          });
        });
      }

      filteredPhases.forEach((ph, idx) => {
        const y = milestoneLaneH + idx * rowH + 8;
        const barH = 22;
        const x1 = xScale(ph.startMonth);
        const w = Math.max(12, xScale(ph.startMonth + ph.durationMonths) - x1);
        const fillW = (w * ph.progress) / 100;
        const dateSpanText =
          ph.startDate && ph.finishDate
            ? `${formatDisplayDate(ph.startDate)} → ${formatDisplayDate(ph.finishDate)} (M${ph.startMonth}–M${Number(
                (ph.startMonth + ph.durationMonths).toFixed(1)
              )})`
            : `M${ph.startMonth}–M${Number((ph.startMonth + ph.durationMonths).toFixed(1))}`;

        const barGroup = chartGroup
          .append('g')
          .style('cursor', 'pointer')
          .on('mouseenter', (event) => {
            setTooltip({
              x: event.clientX,
              y: event.clientY,
              title: `${ph.wbsCode} ${ph.name}`,
              subtitle: `${dateSpanText} · ${ph.progress}% Complete · Owner: ${ph.owner}`,
            });
          })
          .on('mouseleave', () => setTooltip(null))
          .on('click', () => setEditingPhase(ph));

        barGroup
          .append('rect')
          .attr('x', x1)
          .attr('y', y)
          .attr('width', w)
          .attr('height', barH)
          .attr('rx', 5)
          .attr('fill', isDark ? '#133A2F' : '#F8F5EF')
          .attr('stroke', ph.isCritical ? '#DC5555' : isDark ? '#2F433F' : '#D5C7B6')
          .attr('stroke-width', ph.isCritical ? 1.4 : 1);

        if (ph.isCritical) {
          barGroup
            .append('rect')
            .attr('x', x1)
            .attr('y', y)
            .attr('width', w)
            .attr('height', barH)
            .attr('rx', 5)
            .attr('fill', 'url(#critical-hatch)');
        }

        if (fillW > 0) {
          barGroup
            .append('rect')
            .attr('x', x1)
            .attr('y', y)
            .attr('width', fillW)
            .attr('height', barH)
            .attr('rx', 5)
            .attr('fill', ph.progress === 100 ? '#27865A' : ph.status === 'At Risk' ? '#D69A28' : '#062B23');
        }

        barGroup
          .append('text')
          .attr('x', x1 + w + 6)
          .attr('y', y + 15)
          .attr('fill', isDark ? '#F0ECE3' : '#26352F')
          .attr('font-size', '10px')
          .attr('font-family', 'JetBrains Mono, monospace')
          .text(`${ph.progress}%`);
      });

      if (showGates) {
        const symbolGen = d3.symbol().type(d3.symbolDiamond).size(110);
        const gateColor = (st: MilestoneGate['status']) =>
          st === 'Completed'
            ? '#27865A'
            : st === 'On-Track'
            ? '#B99A65'
            : st === 'At-Risk'
            ? '#D69A28'
            : '#DC5555';

        projectMilestones.forEach((ms) => {
          const bx = xScale(ms.baselineMonth);
          const fx = xScale(ms.forecastMonth);
          const cy = 32;

          if (Math.abs(fx - bx) > 2) {
            chartGroup
              .append('line')
              .attr('x1', bx)
              .attr('y1', cy)
              .attr('x2', fx)
              .attr('y2', cy)
              .attr('stroke', '#D69A28')
              .attr('stroke-width', 1.8)
              .attr('stroke-dasharray', '3,2');
            chartGroup
              .append('circle')
              .attr('cx', bx)
              .attr('cy', cy)
              .attr('r', 3)
              .attr('fill', 'none')
              .attr('stroke', '#B99A65');
          }

          const dateNote = ms.forecastDate
            ? ` · Forecast ${formatDisplayDate(ms.forecastDate)}`
            : ms.targetDate
            ? ` · Target ${formatDisplayDate(ms.targetDate)}`
            : '';

          const mg = chartGroup
            .append('g')
            .attr('transform', `translate(${fx}, ${cy})`)
            .style('cursor', 'pointer')
            .on('mouseenter', (event) => {
              setTooltip({
                x: event.clientX,
                y: event.clientY,
                title: `${ms.code}: ${ms.title}`,
                subtitle: `Baseline M${ms.baselineMonth} → Forecast M${ms.forecastMonth}${dateNote} · ${ms.status}`,
              });
            })
            .on('mouseleave', () => setTooltip(null))
            .on('click', () => setEditingMilestone(ms));

          mg.append('path')
            .attr('d', symbolGen() || '')
            .attr('fill', gateColor(ms.status))
            .attr('stroke', isDark ? '#0D2620' : '#FFFFFF')
            .attr('stroke-width', 1.5);

          mg.append('text')
            .attr('y', 20)
            .attr('text-anchor', 'middle')
            .attr('fill', isDark ? '#F0ECE3' : '#26352F')
            .attr('font-size', '10px')
            .attr('font-weight', '600')
            .text(ms.code);
        });
      }

      const ddX = xScale(activeProject.currentMonth);
      const ddLabel = activeProject.startDate
        ? `Data Date: ${monthLabelShort(activeProject.currentMonth, activeProject.startDate)}`
        : `Data Date: M${activeProject.currentMonth}`;

      chartGroup
        .append('line')
        .attr('x1', ddX)
        .attr('x2', ddX)
        .attr('y1', 10)
        .attr('y2', totalH - bottomPad)
        .attr('stroke', '#DC5555')
        .attr('stroke-width', 1.5)
        .attr('stroke-dasharray', '4,3');

      chartGroup
        .append('text')
        .attr('x', ddX + 4)
        .attr('y', 16)
        .attr('fill', '#DC5555')
        .attr('font-size', '10px')
        .attr('font-weight', '700')
        .attr('font-family', 'JetBrains Mono, monospace')
        .text(ddLabel);
    };

    filteredPhases.forEach((ph, idx) => {
      const y = milestoneLaneH + idx * rowH + 23;
      const g = labelsGroup
        .append('g')
        .style('cursor', 'pointer')
        .on('click', () => setEditingPhase(ph));

      g.append('text')
        .attr('x', 10)
        .attr('y', y)
        .attr('fill', ph.isCritical ? '#DC5555' : isDark ? '#E8C58C' : '#B99A65')
        .attr('font-size', '11px')
        .attr('font-family', 'JetBrains Mono, monospace')
        .attr('font-weight', '600')
        .text(ph.wbsCode);

      const truncated = ph.name.length > 26 ? `${ph.name.slice(0, 25)}…` : ph.name;
      g.append('text')
        .attr('x', 42)
        .attr('y', y)
        .attr('fill', isDark ? '#F0ECE3' : '#26352F')
        .attr('font-size', '12px')
        .attr('font-weight', '500')
        .text(truncated);
    });

    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, 4])
      .translateExtent([
        [0, 0],
        [totalW, totalH],
      ])
      .on('zoom', (event) => {
        const rescaledX = event.transform.rescaleX(xBase);
        setZoomLevel(Number(event.transform.k.toFixed(1)));
        renderScene(rescaledX);
      });

    zoomBehaviorRef.current = zoom;
    svg.call(zoom);
    renderScene(xBase);
  }, [filteredPhases, projectMilestones, activeProject, maxTimelineMonth, showLinks, showGates, theme]);

  const handleZoomStep = (factor: number) => {
    if (!svgRef.current || !zoomBehaviorRef.current) return;
    d3.select(svgRef.current)
      .transition()
      .duration(200)
      .call(zoomBehaviorRef.current.scaleBy, factor);
  };

  const handleResetZoom = () => {
    if (!svgRef.current || !zoomBehaviorRef.current) return;
    d3.select(svgRef.current)
      .transition()
      .duration(200)
      .call(zoomBehaviorRef.current.transform, d3.zoomIdentity);
  };

  return (
    <div className="bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-sm font-bold text-[#26352F] dark:text-[#F0ECE3]">
            Interactive Construction Phase &amp; Milestone Gate Timeline
          </h3>
          <p className="text-xs text-[#718078] dark:text-[#9BB1A7]">
            {activeProject.startDate
              ? `Calendar Linked: ${formatDisplayDate(activeProject.startDate)} → ${formatDisplayDate(
                  isoMonthDate(activeProject.startDate, maxTimelineMonth - 1, true)
                )} · Click any bar or gate to edit dates & progress`
              : 'Scroll or zoom 1x–4x · Click any WBS bar or Diamond gate to live-update schedule & EVM'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34]">
            {(['All', 'Active', 'Critical', 'Done'] as PhaseFilter[]).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  filter === f
                    ? 'bg-[#062B23] text-white'
                    : 'text-[#718078] dark:text-[#9BB1A7] hover:text-[#26352F] dark:hover:text-white'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <button
            onClick={() => setShowLinks((v) => !v)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap ${
              showLinks
                ? 'bg-[#F8F5EF] dark:bg-[#133A2F] border-[#B99A65] text-[#26352F] dark:text-[#F0ECE3]'
                : 'border-[#E8DFD2] dark:border-[#1C3D34] text-[#718078]'
            }`}
          >
            <GitBranch className="w-3.5 h-3.5" />
            <span>Links</span>
          </button>

          <button
            onClick={() => setShowGates((v) => !v)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap ${
              showGates
                ? 'bg-[#F8F5EF] dark:bg-[#133A2F] border-[#B99A65] text-[#26352F] dark:text-[#F0ECE3]'
                : 'border-[#E8DFD2] dark:border-[#1C3D34] text-[#718078]'
            }`}
          >
            <Diamond className="w-3.5 h-3.5" />
            <span>Gates</span>
          </button>

          <div className="flex items-center gap-1 border border-[#E8DFD2] dark:border-[#1C3D34] rounded-lg px-1.5 py-1 bg-[#F8F5EF]/60 dark:bg-[#133A2F]">
            <button onClick={() => handleZoomStep(0.8)} className="p-1 hover:text-[#B99A65]" title="Zoom Out">
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono text-[11px] px-1 tabular-nums">{zoomLevel}x</span>
            <button onClick={() => handleZoomStep(1.25)} className="p-1 hover:text-[#B99A65]" title="Zoom In">
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button onClick={handleResetZoom} className="p-1 hover:text-[#B99A65]" title="Reset Zoom">
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#718078] dark:text-[#9BB1A7]">
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-2.5 rounded-xs bg-[#27865A] inline-block" /> Completed
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-2.5 rounded-xs bg-[#062B23] inline-block" /> In Progress
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-2.5 rounded-xs border border-[#DC5555] bg-[#DC5555]/20 inline-block" /> Critical Path
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rotate-45 bg-[#D69A28] inline-block" /> At-Risk Gate
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-4 border-t-2 border-dashed border-[#DC5555] inline-block" /> Data Date (
          {activeProject.startDate
            ? monthLabelShort(activeProject.currentMonth, activeProject.startDate)
            : `M${activeProject.currentMonth}`}
          )
        </span>
      </div>

      <div className="w-full overflow-x-auto border border-[#E8DFD2] dark:border-[#1C3D34] rounded-lg">
        <svg ref={svgRef} className="w-full min-w-[780px] block select-none" />
      </div>

      {tooltip && (
        <div
          className="fixed z-50 pointer-events-none px-3 py-2 rounded-lg bg-[#062B23] text-[#F4EEE4] text-xs shadow-xl border border-[#B99A65]/40 max-w-xs"
          style={{ left: tooltip.x + 12, top: tooltip.y + 12 }}
        >
          <div className="font-semibold">{tooltip.title}</div>
          <div className="text-[#E8C58C] mt-0.5">{tooltip.subtitle}</div>
        </div>
      )}

      {/* Inline Phase Date & Progress Editor Modal */}
      {editingPhase && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <div className="font-mono text-xs text-[#B99A65] dark:text-[#E8C58C]">
                  WBS {editingPhase.wbsCode} · Weight {editingPhase.weightPct}%
                </div>
                <h4 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3] mt-0.5">
                  {editingPhase.name}
                </h4>
              </div>
              <button onClick={() => setEditingPhase(null)} className="p-1 text-[#718078]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-medium mb-1">Start Date</label>
                <input
                  type="date"
                  value={editingPhase.startDate || ''}
                  onChange={(e) => {
                    const nextStart = e.target.value;
                    if (!nextStart) return;
                    const updated = syncWBSPhaseDates(
                      { ...editingPhase, startDate: nextStart },
                      activeProject.startDate,
                      activeProject.workDaysPerWeek || 6,
                      true
                    );
                    setEditingPhase(updated);
                    updateWBSPhase(editingPhase.id, {
                      startDate: updated.startDate,
                      finishDate: updated.finishDate,
                      startMonth: updated.startMonth,
                      durationMonths: updated.durationMonths,
                      workingDays: updated.workingDays,
                    });
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Finish Date</label>
                <input
                  type="date"
                  value={editingPhase.finishDate || ''}
                  onChange={(e) => {
                    const nextFinish = e.target.value;
                    if (!nextFinish) return;
                    const updated = syncWBSPhaseDates(
                      { ...editingPhase, finishDate: nextFinish },
                      activeProject.startDate,
                      activeProject.workDaysPerWeek || 6,
                      true
                    );
                    setEditingPhase(updated);
                    updateWBSPhase(editingPhase.id, {
                      startDate: updated.startDate,
                      finishDate: updated.finishDate,
                      startMonth: updated.startMonth,
                      durationMonths: updated.durationMonths,
                      workingDays: updated.workingDays,
                    });
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium mb-2">
                <span>Physical Progress</span>
                <span className="font-mono font-bold text-[#27865A]">{editingPhase.progress}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={editingPhase.progress}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setEditingPhase({ ...editingPhase, progress: val });
                  updateWBSPhaseProgress(editingPhase.id, val);
                }}
                className="w-full accent-[#27865A]"
              />
              <p className="text-[11px] text-[#718078] dark:text-[#9BB1A7] mt-2">
                Changing dates or progress recalculates the Gantt timeline, S-Curve graph &amp; EVM SPI in real time.
              </p>
            </div>
            <div className="flex justify-end">
              <button
                onClick={() => setEditingPhase(null)}
                className="px-4 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inline Milestone Gate Editor Modal */}
      {editingMilestone && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-[#0D2620] border border-[#E8DFD2] dark:border-[#1C3D34] rounded-xl p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <div className="font-mono text-xs text-[#B99A65] dark:text-[#E8C58C]">
                  Milestone Gate {editingMilestone.code} · Baseline M{editingMilestone.baselineMonth}
                </div>
                <h4 className="font-display text-base font-bold text-[#26352F] dark:text-[#F0ECE3] mt-0.5">
                  {editingMilestone.title}
                </h4>
              </div>
              <button onClick={() => setEditingMilestone(null)} className="p-1 text-[#718078]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Forecast Date</label>
                <input
                  type="date"
                  value={editingMilestone.forecastDate || editingMilestone.targetDate || ''}
                  onChange={(e) => {
                    const fd = e.target.value;
                    if (!fd) return;
                    const updated = syncMilestoneDates(
                      { ...editingMilestone, forecastDate: fd },
                      activeProject.startDate,
                      true
                    );
                    setEditingMilestone(updated);
                    updateMilestoneGate(editingMilestone.id, {
                      forecastDate: updated.forecastDate,
                      forecastMonth: updated.forecastMonth,
                    });
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Forecast Month</label>
                <input
                  type="number"
                  step={0.5}
                  min={1}
                  max={72}
                  value={editingMilestone.forecastMonth}
                  onChange={(e) => {
                    const fm = Number(e.target.value);
                    const updated = syncMilestoneDates(
                      { ...editingMilestone, forecastMonth: fm },
                      activeProject.startDate,
                      false
                    );
                    setEditingMilestone(updated);
                    updateMilestoneGate(editingMilestone.id, {
                      forecastMonth: updated.forecastMonth,
                      forecastDate: updated.forecastDate,
                    });
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] font-mono text-sm"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-medium mb-1">Gate Status</label>
                <select
                  value={editingMilestone.status}
                  onChange={(e) => {
                    const st = e.target.value as MilestoneGate['status'];
                    setEditingMilestone({ ...editingMilestone, status: st });
                    updateMilestoneGate(editingMilestone.id, { status: st });
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-[#F8F5EF] dark:bg-[#133A2F] border border-[#E8DFD2] dark:border-[#1C3D34] text-sm"
                >
                  <option value="Completed">Completed</option>
                  <option value="On-Track">On-Track</option>
                  <option value="At-Risk">At-Risk</option>
                  <option value="Delayed">Delayed</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                onClick={() => setEditingMilestone(null)}
                className="px-4 py-2 rounded-lg bg-[#062B23] text-white text-xs font-semibold"
              >
                Save Gate
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
