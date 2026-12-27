import {
  DPRRecord,
  EquipmentLog,
  MaterialRequisition,
  NCRRecord,
  PANRCMApproval,
  Project,
  PTWRecord,
  RABill,
  WIRRecord,
} from '../types/erp';
import {
  BIMVisualState,
  BuildingElement,
  BuildingFloor,
  ConstructionActivity,
  ConstructionPhase15,
  IntelligenceRecommendationItem,
  ProjectBIMBundle,
} from '../types/bim3d';
import { formatCrores } from './formatters';

export const BIM_STATUS_COLORS: Record<
  BIMVisualState,
  { hex: string; bgClass: string; textClass: string; borderClass: string; label: string }
> = {
  Completed: {
    hex: '#22C55E',
    bgClass: 'bg-[#22C55E]/15',
    textClass: 'text-[#15803D] dark:text-[#4ADE80]',
    borderClass: 'border-[#22C55E]/40',
    label: 'Completed',
  },
  'In Progress': {
    hex: '#3B82F6',
    bgClass: 'bg-[#3B82F6]/15',
    textClass: 'text-[#1D4ED8] dark:text-[#60A5FA]',
    borderClass: 'border-[#3B82F6]/40',
    label: 'In Progress',
  },
  'Not Started': {
    hex: '#94A3B8',
    bgClass: 'bg-[#94A3B8]/15',
    textClass: 'text-[#475569] dark:text-[#94A3B8]',
    borderClass: 'border-[#94A3B8]/40',
    label: 'Not Started',
  },
  Delayed: {
    hex: '#F97316',
    bgClass: 'bg-[#F97316]/15',
    textClass: 'text-[#C2410C] dark:text-[#FB923C]',
    borderClass: 'border-[#F97316]/40',
    label: 'Delayed',
  },
  Critical: {
    hex: '#EF4444',
    bgClass: 'bg-[#EF4444]/15',
    textClass: 'text-[#B91C1C] dark:text-[#DC5555]',
    borderClass: 'border-[#EF4444]/40',
    label: 'Critical Issue',
  },
};

export function deriveVisualState(
  progressPct: number,
  delayDays = 0,
  hasCriticalIssue = false
): BIMVisualState {
  if (hasCriticalIssue) return 'Critical';
  if (progressPct >= 100) return 'Completed';
  if (delayDays > 0) return 'Delayed';
  if (progressPct > 0) return 'In Progress';
  return 'Not Started';
}

/**
 * Calculates overall physical construction completion using weighted quantities,
 * strictly separate from schedule elapsed % and budget utilization %.
 */
export function computeWeightedPhysicalProgress(elements: BuildingElement[]): number {
  if (elements.length === 0) return 0;
  let totalWeight = 0;
  let earnedWeight = 0;
  for (const el of elements) {
    const w = Math.max(0.01, el.weightQty);
    totalWeight += w;
    earnedWeight += (Math.max(0, Math.min(100, el.progressPct)) / 100) * w;
  }
  return totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 0;
}

export function computeScheduleProgressPct(project: Project): number {
  if (!project.durationMonths || project.durationMonths <= 0) return 0;
  return Math.min(100, Math.round((project.currentMonth / project.durationMonths) * 100));
}

export function computeBudgetUtilizationPct(project: Project): number {
  if (!project.baselineBudget || project.baselineBudget <= 0) return 0;
  return Math.round((project.actualCost / project.baselineBudget) * 100);
}

export function recomputeFloorsFromElements(
  floors: BuildingFloor[],
  elements: BuildingElement[],
  activities: ConstructionActivity[]
): BuildingFloor[] {
  return floors.map((floor) => {
    const floorEls = elements.filter((e) => e.floorId === floor.id);
    if (floorEls.length === 0) return floor;

    const avgCat = (cats: BuildingElement['category'][], fallback: number) => {
      const matched = floorEls.filter((e) => cats.includes(e.category));
      if (matched.length === 0) return fallback;
      const sumW = matched.reduce((s, e) => s + e.weightQty, 0);
      return sumW > 0
        ? Math.round(matched.reduce((s, e) => s + e.progressPct * e.weightQty, 0) / sumW)
        : Math.round(matched.reduce((s, e) => s + e.progressPct, 0) / matched.length);
    };

    const completionPct = computeWeightedPhysicalProgress(floorEls);
    const hasCriticalIssue = floorEls.some((e) => e.status === 'Critical');
    const maxDelay = floorEls.reduce((m, e) => Math.max(m, e.delayDays), 0);
    const pendingActivitiesCount = activities.filter(
      (a) => a.floorId === floor.id && a.progressPct < 100
    ).length;

    const status = deriveVisualState(completionPct, maxDelay, hasCriticalIssue);

    return {
      ...floor,
      completionPct,
      slabProgress: avgCat(['Slab', 'Foundation'], floor.slabProgress),
      columnProgress: avgCat(['Columns'], floor.columnProgress),
      beamProgress: avgCat(['Beams'], floor.beamProgress),
      wallProgress: avgCat(['Walls', 'Facade'], floor.wallProgress),
      electricalProgress: avgCat(['Electrical'], floor.electricalProgress),
      plumbingProgress: avgCat(['Plumbing', 'HVAC'], floor.plumbingProgress),
      flooringProgress: avgCat(['Finishing'], floor.flooringProgress),
      finishingProgress: avgCat(['Finishing', 'Facade'], floor.finishingProgress),
      pendingActivitiesCount,
      hasCriticalIssue,
      status,
      actualCompletionDate:
        completionPct === 100
          ? floor.actualCompletionDate || new Date().toISOString().slice(0, 10)
          : undefined,
    };
  });
}

export function getActiveConstructionPhase(phases: ConstructionPhase15[]): ConstructionPhase15 | null {
  const applicable = phases.filter((p) => p.isApplicable);
  const inProg =
    applicable.find((p) => p.status === 'Critical') ||
    applicable.find((p) => p.status === 'Delayed') ||
    applicable.find((p) => p.status === 'In Progress') ||
    applicable.find((p) => p.completionPct > 0 && p.completionPct < 100) ||
    applicable.find((p) => p.completionPct < 100) ||
    applicable[applicable.length - 1];
  return inProg || null;
}

export function deriveProjectHealth(bundle: ProjectBIMBundle): BIMVisualState {
  const active = bundle.phases.filter((p) => p.isApplicable);
  if (
    active.some((p) => p.status === 'Critical') ||
    bundle.elements.some((e) => e.status === 'Critical')
  ) {
    return 'Critical';
  }
  if (
    active.some((p) => p.status === 'Delayed' || p.delayDays > 0) ||
    bundle.activities.some((a) => a.status === 'Delayed')
  ) {
    return 'Delayed';
  }
  const weighted = computeWeightedPhysicalProgress(bundle.elements);
  if (weighted >= 100) return 'Completed';
  if (weighted > 0) return 'In Progress';
  return 'Not Started';
}

export interface SamsIntelligenceInput {
  project: Project;
  bundle: ProjectBIMBundle;
  dprs: DPRRecord[];
  equipmentLogs: EquipmentLog[];
  mrs: MaterialRequisition[];
  ncrs: NCRRecord[];
  wirs: WIRRecord[];
  ptws: PTWRecord[];
  raBills: RABill[];
  approvals: PANRCMApproval[];
}

export function buildSamsConstructionIntelligence(
  input: SamsIntelligenceInput
): IntelligenceRecommendationItem[] {
  const { project, bundle, dprs, equipmentLogs, mrs, ncrs, wirs, ptws, raBills, approvals } = input;
  const approvalsState = bundle.recommendationApprovals || {};

  const applicablePhases = bundle.phases
    .filter((p) => p.isApplicable)
    .sort((a, b) => a.phaseNumber - b.phaseNumber);

  const weightedPct = computeWeightedPhysicalProgress(bundle.elements);
  const schedulePct = computeScheduleProgressPct(project);
  const budgetPct = computeBudgetUtilizationPct(project);

  const completedPhases = applicablePhases.filter((p) => p.completionPct >= 100);
  const currentPhase = getActiveConstructionPhase(applicablePhases);
  const nextCandidate = applicablePhases.find(
    (p) =>
      p.completionPct < 100 &&
      p.phaseNumber > (currentPhase?.phaseNumber ?? 0) &&
      p.dependencies.every((depNo) => {
        const dep = applicablePhases.find((d) => d.phaseNumber === depNo);
        return !dep || dep.completionPct >= 90;
      })
  );

  const openNcrs = ncrs.filter((n) => n.status === 'Open');
  const holdWirs = wirs.filter((w) => w.result !== 'Approved');
  const delayedActivities = bundle.activities.filter(
    (a) => a.status === 'Delayed' || a.status === 'Critical' || a.delayDays > 0
  );
  const upcomingActivities = bundle.activities.filter(
    (a) => a.progressPct < 100 && a.status !== 'Completed'
  );
  const openApprovals = approvals.filter((a) => a.status !== 'Approved');
  const suspendedPtws = ptws.filter((p) => p.status === 'Suspended (High Wind)');
  const pendingMrs = mrs.filter((m) => m.status === 'Pending Approval');

  const getApprovalState = (key: string) =>
    approvalsState[key] || 'Awaiting Personnel Review';

  const items: IntelligenceRecommendationItem[] = [];

  // 1. Recommended Next Construction Phase
  const latestCompleted = completedPhases[completedPhases.length - 1];
  items.push({
    category: 'Next Construction Phase',
    title: nextCandidate
      ? `Phase ${nextCandidate.phaseNumber}: ${nextCandidate.name}`
      : currentPhase
      ? `Continue Active Phase ${currentPhase.phaseNumber}: ${currentPhase.name}`
      : 'Project Near Final Handover',
    summary: latestCompleted
      ? `Phase ${latestCompleted.phaseNumber} (${latestCompleted.name}) has reached ${latestCompleted.completionPct}% completion. ${
          nextCandidate
            ? `Phase ${nextCandidate.phaseNumber} (${nextCandidate.name}) can be considered next, subject to engineering sign-off, QA/QC WIR release (${holdWirs.length} pending), and statutory clearances (${openApprovals.length} open).`
            : `Focus remains on completing active Phase ${currentPhase?.phaseNumber} (${currentPhase?.completionPct}% done).`
        }`
      : `Active execution is in ${currentPhase ? `Phase ${currentPhase.phaseNumber}: ${currentPhase.name} (${currentPhase.completionPct}%)` : 'initial mobilization'}. Advance prerequisites before unlocking downstream phases.`,
    priority: openNcrs.length > 0 ? 'High' : 'Advisory',
    supportingRecords: [
      ...completedPhases.slice(-2).map((p) => `Phase ${p.phaseNumber}: ${p.completionPct}%`),
      `${openApprovals.length} open PANRCM approvals`,
      `${holdWirs.length} WIR holds/snags`,
    ],
    missingData:
      applicablePhases.length === 0
        ? 'Missing data: No applicable construction phases configured for this project.'
        : undefined,
    requiresApproval: true,
    approvalState: getApprovalState('next-phase'),
  });

  // 2. Recommended Upcoming Activities
  items.push({
    category: 'Upcoming Activities',
    title:
      upcomingActivities.length > 0
        ? `${upcomingActivities.slice(0, 2).map((a) => a.title).join(' · ')}`
        : 'All scheduled BIM activities are complete',
    summary:
      upcomingActivities.length > 0
        ? `${upcomingActivities.length} activities remain open across ${bundle.floors.filter((f) => f.completionPct < 100).length} incomplete floors. Top priority: ${upcomingActivities[0].code} — ${upcomingActivities[0].title} (${upcomingActivities[0].progressPct}% complete, assigned to ${upcomingActivities[0].assignedContractor}).`
        : 'Zero open activities recorded; transition to Final Handover & DLP snag closure.',
    priority: 'Advisory',
    supportingRecords: upcomingActivities
      .slice(0, 3)
      .map((a) => `${a.code} (${a.progressPct}% · ${a.status})`),
    missingData:
      bundle.activities.length === 0
        ? 'Missing data: No construction activities linked to floors.'
        : undefined,
    requiresApproval: true,
    approvalState: getApprovalState('upcoming-activities'),
  });

  // 3. Activities / Gates Required Before Next Phase
  items.push({
    category: 'Pre-Phase Prerequisites',
    title: `${openNcrs.length} Open NCRs · ${holdWirs.length} Pending WIRs · ${openApprovals.length} Authority NOCs`,
    summary:
      openNcrs.length > 0 || holdWirs.length > 0 || openApprovals.length > 0
        ? `Before authorizing the next structural or finishing phase, QA/QC & Statutory personnel must resolve: ${
            openNcrs[0] ? `${openNcrs[0].ncrNo} (${openNcrs[0].issueDescription})` : 'no open NCRs'
          }; clear ${holdWirs.length} WIR inspection gate(s); and verify ${openApprovals.length} pending PANRCM clearances.`
        : 'All recorded QA/QC WIRs and NCR gates for active floors are cleared; proceed to PM formal sign-off.',
    priority: openNcrs.length > 0 ? 'Critical' : 'Optimal',
    supportingRecords: [
      ...openNcrs.slice(0, 2).map((n) => `${n.ncrNo}: ${n.severity}`),
      ...holdWirs.slice(0, 2).map((w) => `${w.wirNo}: ${w.result}`),
      ...openApprovals.slice(0, 2).map((a) => `Approval #${a.id}: ${a.name}`),
    ],
    missingData:
      wirs.length === 0
        ? 'Missing data: No QA/QC WIR inspection records logged in ERP for this project.'
        : undefined,
    requiresApproval: true,
    approvalState: getApprovalState('prerequisites'),
  });

  // 4. Potential Project Delays
  const maxDelay = delayedActivities.reduce((m, a) => Math.max(m, a.delayDays), 0);
  const spiRatio = Number((weightedPct / Math.max(1, schedulePct)).toFixed(2));
  items.push({
    category: 'Potential Delays',
    title:
      delayedActivities.length > 0
        ? `${delayedActivities.length} Delayed / Critical Activities (Max ${maxDelay}d slip)`
        : spiRatio < 0.92
        ? `Schedule Lag Alert (Physical ${weightedPct}% vs Time ${schedulePct}%)`
        : 'No Active Critical Delay Flags',
    summary:
      delayedActivities.length > 0
        ? `${delayedActivities.map((d) => `${d.code} (+${d.delayDays}d)`).join(', ')} are flagged Delayed/Critical. Combined with ${suspendedPtws.length} wind-suspended PTW(s), critical path slippage threatens planned completion (${project.targetDate}).`
        : `Weighted physical progress (${weightedPct}%) vs elapsed schedule (${schedulePct}%) yields trajectory index ${spiRatio}. ${
            suspendedPtws.length > 0 ? `${suspendedPtws.length} high-wind PTW suspension recorded.` : 'Monitor monsoon & statutory review lead times.'
          }`,
    priority: delayedActivities.length > 0 || spiRatio < 0.9 ? 'Critical' : 'Optimal',
    supportingRecords: [
      ...delayedActivities.slice(0, 3).map((d) => `${d.code}: ${d.delayDays}d delay`),
      ...suspendedPtws.map((p) => `${p.permitNo}: ${p.status}`),
      `Elapsed Schedule: M${project.currentMonth}/${project.durationMonths} (${schedulePct}%)`,
    ],
    requiresApproval: true,
    approvalState: getApprovalState('delays'),
  });

  // 5. Resource Requirements
  items.push({
    category: 'Resource Requirements',
    title: `${project.cranesCount} Tower Cranes · ${equipmentLogs.length} Plant Logs Recorded`,
    summary:
      equipmentLogs.length > 0
        ? `Active site runs ${project.cranesCount} heavy crane(s) with ${equipmentLogs.reduce((s, e) => s + e.operatingHrs, 0)} logged operating hrs and ${equipmentLogs.reduce((s, e) => s + e.downtimeHrs, 0)} downtime hrs. Maintain hoist & RMC pump availability for upper-floor cycles.`
        : `Project profile lists ${project.cranesCount} crane(s), but detailed daily Equipment Logs are absent for ${project.code}. Log crane & batching plant hours to verify hoist bottleneck capacity.`,
    priority: equipmentLogs.length === 0 ? 'High' : 'Advisory',
    supportingRecords:
      equipmentLogs.length > 0
        ? equipmentLogs.slice(0, 3).map((e) => `${e.equipmentName}: ${e.operatingHrs}h run / ${e.dieselLiters}L`)
        : [`Project Asset Count: ${project.cranesCount} Cranes`],
    missingData:
      equipmentLogs.length === 0
        ? 'Missing data: Daily Equipment & Diesel Logs not recorded for this project.'
        : undefined,
    requiresApproval: true,
    approvalState: getApprovalState('resources'),
  });

  // 6. Workforce Allocation Suggestions
  const latestDpr = dprs[0];
  const dprHeadcount = latestDpr
    ? latestDpr.masons + latestDpr.barBenders + latestDpr.carpenters + latestDpr.helpers + latestDpr.mepTechs
    : 0;
  items.push({
    category: 'Workforce Allocation',
    title: latestDpr
      ? `${dprHeadcount} Operatives in Latest DPR vs ${project.workforceCount} Planned Baseline`
      : `${project.workforceCount} Baseline Operatives (DPR Missing)`,
    summary: latestDpr
      ? `Latest DPR (${latestDpr.date}) reports ${latestDpr.masons} masons, ${latestDpr.barBenders} bar-benders, ${latestDpr.carpenters} carpenters, ${latestDpr.mepTechs} MEP techs. ${
          dprHeadcount < project.workforceCount * 0.85
            ? 'Deployment is >15% below planned strength — mobilize additional MEP & finishing gang capacity.'
            : 'Trade deployment aligns with active floor slab & MEP cycle.'
        }`
      : `Baseline workforce is ${project.workforceCount}, however no Daily Progress Report (DPR) trade breakdown exists in the database for ${project.code}.`,
    priority: latestDpr && dprHeadcount < project.workforceCount * 0.85 ? 'High' : 'Advisory',
    supportingRecords: latestDpr
      ? [`DPR ${latestDpr.date}: ${dprHeadcount} total workforce`, `Baseline Target: ${project.workforceCount}`]
      : [`Project Workforce Baseline: ${project.workforceCount}`],
    missingData: !latestDpr
      ? 'Missing data: No Site DPR records available to verify real-time trade headcount.'
      : undefined,
    requiresApproval: true,
    approvalState: getApprovalState('workforce'),
  });

  // 7. Material Procurement Suggestions
  items.push({
    category: 'Material Procurement',
    title: `${pendingMrs.length} Pending Material Requisitions · ${mrs.length} Total MRs`,
    summary:
      mrs.length > 0
        ? `${pendingMrs.length} Material Requisition(s) await approval (${
            pendingMrs[0] ? `${pendingMrs[0].mrNumber}: ${pendingMrs[0].qty} ${pendingMrs[0].unit} ${pendingMrs[0].materialName}` : 'all current MRs cleared'
          }). Align Fe 550D steel, M50 RMC, and MEP riser deliveries ahead of upcoming floor pours.`
        : `No Material Requisitions (MRs) found in Procurement for ${project.code}. Raise MRs linked to active BOQ quantities to avoid stockout delays.`,
    priority: pendingMrs.length > 0 ? 'High' : 'Advisory',
    supportingRecords:
      mrs.length > 0
        ? mrs.slice(0, 3).map((m) => `${m.mrNumber}: ${m.materialName} (${m.status})`)
        : ['Procurement MR table empty for project'],
    missingData:
      mrs.length === 0
        ? 'Missing data: No Material Requisition records logged for this project.'
        : undefined,
    requiresApproval: true,
    approvalState: getApprovalState('procurement'),
  });

  // 8. Milestone Predictions
  const criticalFloors = bundle.floors.filter((f) => f.hasCriticalIssue || f.status === 'Delayed');
  items.push({
    category: 'Milestone Predictions',
    title: `Target Handover ${project.targetDate} · ${criticalFloors.length} Floor Gates Watchlisted`,
    summary: `Next major phase gate (${currentPhase?.name || 'Execution'}) planned end: ${
      currentPhase?.plannedEndDate || project.targetDate
    }. ${
      criticalFloors.length > 0
        ? `${criticalFloors.map((f) => f.name).join(', ')} show active delay/critical flags requiring recovery shifts.`
        : 'Current floor gates track within baseline tolerance.'
    }`,
    priority: criticalFloors.length > 0 ? 'High' : 'Optimal',
    supportingRecords: [
      `Target Completion: ${project.targetDate}`,
      ...bundle.floors
        .filter((f) => f.completionPct > 0 && f.completionPct < 100)
        .slice(0, 3)
        .map((f) => `${f.name}: ${f.completionPct}% (${f.plannedCompletionDate})`),
    ],
    requiresApproval: true,
    approvalState: getApprovalState('milestones'),
  });

  // 9. Potential Cost Overruns
  const cpi = Number(
    (((weightedPct / 100) * project.baselineBudget) / Math.max(1, project.actualCost)).toFixed(2)
  );
  const eac = Math.round(project.baselineBudget / Math.max(0.45, cpi));
  const varianceCr = (eac - project.baselineBudget) / 10000000;
  items.push({
    category: 'Cost Overrun Risk',
    title:
      cpi < 0.95
        ? `Overrun Warning: CPI ${cpi} · Est. Variance +₹${varianceCr.toFixed(2)} Cr`
        : `Cost Within Control: CPI ${cpi} · Utilization ${budgetPct}%`,
    summary: `Baseline Budget ${formatCrores(project.baselineBudget)} vs Actual Spend ${formatCrores(
      project.actualCost
    )} (${budgetPct}% spent vs ${weightedPct}% physical work earned). Certified RA Value: ${formatCrores(
      project.certifiedWork
    )} across ${raBills.length} RA Bill(s).`,
    priority: cpi < 0.95 ? 'Critical' : 'Optimal',
    supportingRecords: [
      `Actual Cost: ${formatCrores(project.actualCost)}`,
      `Certified RA: ${formatCrores(project.certifiedWork)} (${raBills.length} bills)`,
      `Computed CPI: ${cpi} · EAC: ${formatCrores(eac)}`,
    ],
    missingData:
      raBills.length === 0
        ? 'Missing data: No RA Bill certification records found in Finance for this project.'
        : undefined,
    requiresApproval: true,
    approvalState: getApprovalState('cost-overrun'),
  });

  // 10. Project Completion Forecast
  const remainingMonths = Math.max(0, project.durationMonths - project.currentMonth);
  const forecastVarianceMonths = spiRatio < 1 ? Math.round(((1 - spiRatio) * remainingMonths) * 10) / 10 : 0;
  items.push({
    category: 'Completion Forecast',
    title:
      forecastVarianceMonths > 0.3
        ? `Forecast Slip: +${forecastVarianceMonths} Months beyond ${project.targetDate}`
        : `On Track for ${project.targetDate} (${remainingMonths} months remaining)`,
    summary: `Based on weighted physical velocity (${weightedPct}% achieved in ${project.currentMonth} months vs ${schedulePct}% linear time), ${
      forecastVarianceMonths > 0.3
        ? `maintaining current pace projects +${forecastVarianceMonths} months delay unless delayed activities and open approvals are expedited.`
        : 'project remains aligned with contractual completion window subject to monthly QA/QC & statutory adherence.'
    }`,
    priority: forecastVarianceMonths > 0.5 ? 'High' : 'Optimal',
    supportingRecords: [
      `Weighted Physical: ${weightedPct}%`,
      `Schedule Elapsed: ${schedulePct}% (M${project.currentMonth}/${project.durationMonths})`,
      `Remaining Budget: ${formatCrores(Math.max(0, project.baselineBudget - project.actualCost))}`,
    ],
    requiresApproval: true,
    approvalState: getApprovalState('completion-forecast'),
  });

  return items;
}
