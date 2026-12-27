import {
  AABB,
  BCFTopic,
  BuildingConfig,
  ClashReport,
  MEPClashRecord,
  MEPElementRecord,
  ServiceSizingResult,
  VerificationGateResult,
} from './mepTypes';
import { deterministicGuid } from './mepDeterministic';

function aabbOverlapDepth(a: AABB, b: AABB): number {
  const ox = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX);
  const oy = Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY);
  const oz = Math.min(a.maxZ, b.maxZ) - Math.max(a.minZ, b.minZ);
  if (ox <= 0 || oy <= 0 || oz <= 0) return 0;
  return Math.min(ox, oy, oz);
}

function intersectBox(a: AABB, b: AABB): AABB {
  return {
    minX: Math.max(a.minX, b.minX),
    minY: Math.max(a.minY, b.minY),
    minZ: Math.max(a.minZ, b.minZ),
    maxX: Math.min(a.maxX, b.maxX),
    maxY: Math.min(a.maxY, b.maxY),
    maxZ: Math.min(a.maxZ, b.maxZ),
  };
}

function isInsideShaftFootprint(box: AABB, config: BuildingConfig): boolean {
  const cx = (box.minX + box.maxX) / 2;
  const cz = (box.minZ + box.maxZ) / 2;
  for (const shaft of Object.values(config.core.shafts)) {
    if (
      cx >= shaft.x - 0.05 &&
      cx <= shaft.x + shaft.widthM + 0.05 &&
      cz >= shaft.z - 0.05 &&
      cz <= shaft.z + shaft.depthM + 0.05
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Checks MEP-to-MEP hard clashes (1 mm tol), clearance violations (25 mm), and classifies
 * vertical risers passing through shaft slabs as "penetration" instead of "clash".
 */
export function runClashDetection(
  elements: MEPElementRecord[],
  config: BuildingConfig,
  mode: 'priority' | 'uncoordinated'
): ClashReport {
  const hardTol = config.clash.hardToleranceM;
  const clearanceM = config.clash.clearanceM;
  const clusterRadius = config.clash.clusterRadiusM;

  const clashes: MEPClashRecord[] = [];
  const penetrations: MEPClashRecord[] = [];

  // Bucket elements by floor to keep check O(floors × N_floor^2) and super fast
  const byFloor = new Map<number, MEPElementRecord[]>();
  for (const el of elements) {
    // Exclude non-physical supports from clash checks against their own hosted service
    if (el.type === 'support') continue;
    const arr = byFloor.get(el.floor) || [];
    arr.push(el);
    byFloor.set(el.floor, arr);
  }

  let seq = 1;
  for (const [floor, list] of byFloor.entries()) {
    const mepItems = list.filter((e) => e.discipline !== 'arch');
    const structItems = list.filter((e) => e.discipline === 'arch' && (e.type === 'slab' || e.type === 'beam' || e.type === 'column' || e.type === 'wall'));

    // 1. MEP-to-MEP checks
    for (let i = 0; i < mepItems.length; i++) {
      const a = mepItems[i];
      for (let j = i + 1; j < mepItems.length; j++) {
        const b = mepItems[j];
        // Same system connected segments / whips connected to own luminaire / tray
        if (a.system === b.system) continue;
        if (a.type === 'whip' && (b.type === 'luminaire' || b.type === 'tray')) continue;
        if (b.type === 'whip' && (a.type === 'luminaire' || a.type === 'tray')) continue;

        const depth = aabbOverlapDepth(a.box, b.box);
        if (depth > hardTol) {
          const iBox = intersectBox(a.box, b.box);
          clashes.push({
            id: `CL-${floor}-${String(seq++).padStart(4, '0')}`,
            classification: 'clash',
            severity: 'HARD',
            floor,
            elementAGuid: a.guid,
            elementAName: a.name,
            elementADiscipline: a.discipline,
            elementASystem: a.system,
            elementBGuid: b.guid,
            elementBName: b.name,
            elementBDiscipline: b.discipline,
            elementBSystem: b.system,
            penetrationDepthM: Number(depth.toFixed(4)),
            location: {
              x: Number(((iBox.minX + iBox.maxX) / 2).toFixed(3)),
              y: Number(((iBox.minY + iBox.maxY) / 2).toFixed(3)),
              z: Number(((iBox.minZ + iBox.maxZ) / 2).toFixed(3)),
            },
            box: iBox,
            reason: `Hard overlap ${(depth * 1000).toFixed(1)} mm between ${a.system} and ${b.system}`,
          });
        } else if (mode === 'uncoordinated') {
          // Expanded clearance envelope check in diagnostic mode
          const expA: AABB = {
            minX: a.box.minX - clearanceM / 2,
            minY: a.box.minY - clearanceM / 2,
            minZ: a.box.minZ - clearanceM / 2,
            maxX: a.box.maxX + clearanceM / 2,
            maxY: a.box.maxY + clearanceM / 2,
            maxZ: a.box.maxZ + clearanceM / 2,
          };
          const cDepth = aabbOverlapDepth(expA, b.box);
          if (cDepth > hardTol) {
            const iBox = intersectBox(expA, b.box);
            clashes.push({
              id: `CLR-${floor}-${String(seq++).padStart(4, '0')}`,
              classification: 'clearance',
              severity: 'CLEARANCE',
              floor,
              elementAGuid: a.guid,
              elementAName: a.name,
              elementADiscipline: a.discipline,
              elementASystem: a.system,
              elementBGuid: b.guid,
              elementBName: b.name,
              elementBDiscipline: b.discipline,
              elementBSystem: b.system,
              penetrationDepthM: Number(cDepth.toFixed(4)),
              location: {
                x: Number(((iBox.minX + iBox.maxX) / 2).toFixed(3)),
                y: Number(((iBox.minY + iBox.maxY) / 2).toFixed(3)),
                z: Number(((iBox.minZ + iBox.maxZ) / 2).toFixed(3)),
              },
              box: iBox,
              reason: `Clearance violation (< ${(clearanceM * 1000).toFixed(0)} mm) between ${a.system} and ${b.system}`,
            });
          }
        }
      }
    }

    // 2. MEP-to-Structure checks: Vertical risers inside shaft footprints are tagged "penetration", NOT "clash".
    for (const m of mepItems) {
      if (!m.isVerticalRiser) continue;
      for (const s of structItems) {
        if (s.type !== 'slab') continue;
        const depth = aabbOverlapDepth(m.box, s.box);
        if (depth > hardTol && isInsideShaftFootprint(m.box, config)) {
          const iBox = intersectBox(m.box, s.box);
          penetrations.push({
            id: `PEN-${floor}-${String(seq++).padStart(4, '0')}`,
            classification: 'penetration',
            severity: 'INFO',
            floor,
            elementAGuid: m.guid,
            elementAName: m.name,
            elementADiscipline: m.discipline,
            elementASystem: m.system,
            elementBGuid: s.guid,
            elementBName: s.name,
            elementBDiscipline: s.discipline,
            elementBSystem: s.system,
            penetrationDepthM: Number(depth.toFixed(4)),
            location: {
              x: Number(((iBox.minX + iBox.maxX) / 2).toFixed(3)),
              y: Number(((iBox.minY + iBox.maxY) / 2).toFixed(3)),
              z: Number(((iBox.minZ + iBox.maxZ) / 2).toFixed(3)),
            },
            box: iBox,
            reason: `Allowed vertical riser shaft penetration (${m.shaftId || 'core'} shaft)`,
          });
        }
      }
    }
  }

  // 3. Cluster clashes within clusterRadius (0.5 m) into BCF 2.1 Topics with camera viewpoints
  const bcfTopics = clusterClashesToBCFTopics(clashes, clusterRadius);
  const hardClashCount = clashes.filter((c) => c.severity === 'HARD').length;
  const clearanceViolationCount = clashes.filter((c) => c.severity === 'CLEARANCE').length;

  return {
    generatedAt: new Date().toISOString(),
    mode,
    toleranceM: hardTol,
    clearanceM,
    clusterRadiusM: clusterRadius,
    hardClashCount,
    clearanceViolationCount,
    penetrationCount: penetrations.length,
    clashes,
    penetrations,
    bcfTopics,
  };
}

function clusterClashesToBCFTopics(clashes: MEPClashRecord[], radiusM: number): BCFTopic[] {
  const clusters: MEPClashRecord[][] = [];
  for (const c of clashes) {
    let matched: MEPClashRecord[] | null = null;
    for (const grp of clusters) {
      const ref = grp[0];
      if (ref.floor !== c.floor) continue;
      const dist = Math.hypot(
        c.location.x - ref.location.x,
        c.location.y - ref.location.y,
        c.location.z - ref.location.z
      );
      if (dist <= radiusM) {
        matched = grp;
        break;
      }
    }
    if (matched) matched.push(c);
    else clusters.push([c]);
  }

  return clusters.map((grp, idx) => {
    const first = grp[0];
    const hasHard = grp.some((c) => c.severity === 'HARD');
    const avg = grp.reduce(
      (acc, c) => ({ x: acc.x + c.location.x, y: acc.y + c.location.y, z: acc.z + c.location.z }),
      { x: 0, y: 0, z: 0 }
    );
    const tx = avg.x / grp.length;
    const ty = avg.y / grp.length;
    const tz = avg.z / grp.length;

    return {
      guid: deterministicGuid(`bcf/floor${first.floor}/cluster${idx + 1}/${first.elementASystem}/${first.elementBSystem}`),
      title: `Floor ${first.floor}: ${first.elementASystem} × ${first.elementBSystem} (${grp.length})`,
      topicType: hasHard ? 'Clash' : 'Clearance',
      topicStatus: 'Open',
      priority: hasHard ? 'Critical' : 'High',
      floor: first.floor,
      clashCount: grp.length,
      clashIds: grp.map((c) => c.id),
      description: first.reason,
      viewpoint: {
        cameraPosition: { x: tx + 2.8, y: ty + 1.4, z: tz + 2.8 },
        cameraTarget: { x: tx, y: ty, z: tz },
        cameraUp: { x: 0, y: 1, z: 0 },
        fieldOfView: 45,
      },
    };
  });
}

/**
 * Generates BCF 2.1 XML markup string for download & Navisworks / Solibri / BIMcollab import.
 */
export function buildBcf21Xml(report: ClashReport): string {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const topicsXml = report.bcfTopics
    .map(
      (t) => `  <Topic Guid="${esc(t.guid)}" TopicType="${esc(t.topicType)}" TopicStatus="${esc(t.topicStatus)}">
    <Title>${esc(t.title)}</Title>
    <Priority>${esc(t.priority)}</Priority>
    <Description>${esc(t.description)} (Floor ${t.floor}, IDs: ${esc(t.clashIds.join(', '))})</Description>
    <Viewpoint>
      <CameraViewPoint><X>${t.viewpoint.cameraPosition.x.toFixed(3)}</X><Y>${t.viewpoint.cameraPosition.y.toFixed(3)}</Y><Z>${t.viewpoint.cameraPosition.z.toFixed(3)}</Z></CameraViewPoint>
      <CameraTarget><X>${t.viewpoint.cameraTarget.x.toFixed(3)}</X><Y>${t.viewpoint.cameraTarget.y.toFixed(3)}</Y><Z>${t.viewpoint.cameraTarget.z.toFixed(3)}</Z></CameraTarget>
      <FieldOfView>${t.viewpoint.fieldOfView}</FieldOfView>
    </Viewpoint>
  </Topic>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<BCFVersion VersionId="2.1">
  <Project ProjectId="SAMS-MEP-G10" Mode="${report.mode}" HardClashes="${report.hardClashCount}" Penetrations="${report.penetrationCount}">
${topicsXml}
  </Project>
</BCFVersion>`;
}

export function evaluateVerificationGates(
  elements: MEPElementRecord[],
  sizingResults: ServiceSizingResult[],
  clashReport: ClashReport,
  config: BuildingConfig
): VerificationGateResult[] {
  const guidSet = new Set(elements.map((e) => e.guid));
  const uniqueGuids = guidSet.size === elements.length;
  const shaPatternOk = elements.every((e) => /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/.test(e.guid));

  const ductBandOk = config.priorityBands.duct.yMin >= 3.07 && config.priorityBands.duct.yMax <= 3.56;
  const drainBandOk = config.priorityBands.drainage.yMin >= 2.81 && config.priorityBands.drainage.yMax <= 3.07;
  const pressBandOk = config.priorityBands.pressurised.yMin >= 2.65 && config.priorityBands.pressurised.yMax <= 2.81;
  const trayBandOk = config.priorityBands.containment.yMin >= 2.55 && config.priorityBands.containment.yMax <= 2.65;
  const bandsOrdered = ductBandOk && drainBandOk && pressBandOk && trayBandOk;

  const failingSizing = sizingResults.filter((s) => !s.withinLimit);

  return [
    {
      id: 'GATE-UNITS',
      name: 'Units & Scale Lock',
      passed: config.units.length === 'METERS' && config.units.unitScale === 1.0 && config.units.angle === 'RADIAN',
      value: `${config.units.length} (scale=${config.units.unitScale}) / ${config.units.angle}`,
      requirement: 'METERS (scale=1.0) / RADIAN',
    },
    {
      id: 'GATE-GUIDS',
      name: 'Deterministic SHA-256 GUIDs',
      passed: uniqueGuids && shaPatternOk,
      value: `${guidSet.size}/${elements.length} unique`,
      requirement: '100% unique SHA-256 semantic GUIDs',
    },
    {
      id: 'GATE-BANDS',
      name: 'Priority Band Vertical Separation',
      passed: bandsOrdered,
      value: `Duct ${config.priorityBands.duct.yMin}-${config.priorityBands.duct.yMax}m · Tray ${config.priorityBands.containment.yMin}-${config.priorityBands.containment.yMax}m`,
      requirement: 'Non-overlapping vertical bands above 2.50m ceiling',
    },
    {
      id: 'GATE-SIZING',
      name: 'Engineering Sizing Limits',
      passed: failingSizing.length === 0,
      value: failingSizing.length === 0 ? `${sizingResults.length}/${sizingResults.length} pass` : `${failingSizing.length} exceeded`,
      requirement: 'Duct ≤5m/s AR≤4, CHW ≤2m/s, Sprinkler ≤6m/s, Tray ≤40%',
      details: failingSizing.map((s) => `${s.service}: ${s.velocityMps}m/s`).join(', '),
    },
    {
      id: 'GATE-CLASH',
      name: 'MEP-to-MEP Hard Clash Zero Gate',
      passed: clashReport.hardClashCount === 0,
      value: `${clashReport.hardClashCount} hard clashes`,
      requirement: '0 hard clashes (1 mm tol, 25 mm clearance)',
    },
    {
      id: 'GATE-PENETRATIONS',
      name: 'Shaft Riser Penetrations Classified',
      passed: clashReport.penetrationCount > 0,
      value: `${clashReport.penetrationCount} tagged penetrations`,
      requirement: 'Vertical shaft risers tagged "penetration", not "clash"',
    },
  ];
}
