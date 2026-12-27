import { AABB, BuildingConfig, Vec3 } from './mepTypes';

/**
 * 0.1 m voxel occupancy grid with rectilinear 6-neighbor A* routing (z-move cost 5x, turn penalty 3).
 * Always densifies corner-point polylines to voxel resolution BEFORE claiming boxes.
 */
export class VoxelOccupancyGrid {
  public readonly res: number;
  private readonly occupied = new Set<string>();
  private readonly bounds: AABB;
  private readonly zMoveCost: number;
  private readonly turnPenalty: number;
  private readonly maxIterations: number;

  constructor(bounds: AABB, config: BuildingConfig) {
    this.bounds = bounds;
    this.res = config.voxel.resolutionM;
    this.zMoveCost = config.voxel.zMoveCost;
    this.turnPenalty = config.voxel.turnPenalty;
    this.maxIterations = config.voxel.maxSearchIterations;
  }

  private toIdx(val: number): number {
    return Math.round(val / this.res);
  }

  private key(ix: number, iy: number, iz: number): string {
    return `${ix},${iy},${iz}`;
  }

  public get occupiedCount(): number {
    return this.occupied.size;
  }

  public claimBox(box: AABB, marginM = 0): void {
    const x0 = this.toIdx(box.minX - marginM);
    const x1 = this.toIdx(box.maxX + marginM);
    const y0 = this.toIdx(box.minY - marginM);
    const y1 = this.toIdx(box.maxY + marginM);
    const z0 = this.toIdx(box.minZ - marginM);
    const z1 = this.toIdx(box.maxZ + marginM);

    for (let ix = x0; ix <= x1; ix++) {
      for (let iy = y0; iy <= y1; iy++) {
        for (let iz = z0; iz <= z1; iz++) {
          this.occupied.add(this.key(ix, iy, iz));
        }
      }
    }
  }

  public isBoxFree(box: AABB, marginM = 0): boolean {
    if (
      box.minX < this.bounds.minX ||
      box.maxX > this.bounds.maxX ||
      box.minY < this.bounds.minY ||
      box.maxY > this.bounds.maxY ||
      box.minZ < this.bounds.minZ ||
      box.maxZ > this.bounds.maxZ
    ) {
      return false;
    }
    const x0 = this.toIdx(box.minX - marginM);
    const x1 = this.toIdx(box.maxX + marginM);
    const y0 = this.toIdx(box.minY - marginM);
    const y1 = this.toIdx(box.maxY + marginM);
    const z0 = this.toIdx(box.minZ - marginM);
    const z1 = this.toIdx(box.maxZ + marginM);

    for (let ix = x0; ix <= x1; ix++) {
      for (let iy = y0; iy <= y1; iy++) {
        for (let iz = z0; iz <= z1; iz++) {
          if (this.occupied.has(this.key(ix, iy, iz))) {
            return false;
          }
        }
      }
    }
    return true;
  }

  /**
   * CRITICAL RULE: Densify polyline segments down to voxel resolution BEFORE claiming!
   * Never claim only corner endpoints.
   */
  public claimPolyline(points: Vec3[], halfWidthM: number, halfHeightM: number): void {
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const dz = p1.z - p0.z;
      const dist = Math.hypot(dx, dy, dz);
      const steps = Math.max(1, Math.ceil(dist / (this.res * 0.9)));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const cx = p0.x + dx * t;
        const cy = p0.y + dy * t;
        const cz = p0.z + dz * t;
        this.claimBox({
          minX: cx - halfWidthM,
          maxX: cx + halfWidthM,
          minY: cy - halfHeightM,
          maxY: cy + halfHeightM,
          minZ: cz - halfWidthM,
          maxZ: cz + halfWidthM,
        });
      }
    }
  }

  /**
   * Rectilinear 6-neighbor A* (±x, ±y, ±z) with y (vertical elevation in Y-up) cost 5× and turn penalty 3.
   */
  public routeAStar(
    start: Vec3,
    goal: Vec3,
    bandYMin: number,
    bandYMax: number,
    dilationM = 0.05
  ): Vec3[] {
    const sx = this.toIdx(start.x);
    const sy = this.toIdx(start.y);
    const sz = this.toIdx(start.z);
    const gx = this.toIdx(goal.x);
    const gy = this.toIdx(goal.y);
    const gz = this.toIdx(goal.z);

    const minIy = this.toIdx(bandYMin);
    const maxIy = this.toIdx(bandYMax);
    const minIx = this.toIdx(this.bounds.minX + dilationM);
    const maxIx = this.toIdx(this.bounds.maxX - dilationM);
    const minIz = this.toIdx(this.bounds.minZ + dilationM);
    const maxIz = this.toIdx(this.bounds.maxZ - dilationM);

    const dirs: Array<[number, number, number]> = [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 0, 1],
      [0, 0, -1],
      [0, 1, 0],
      [0, -1, 0],
    ];

    interface Node {
      ix: number;
      iy: number;
      iz: number;
      g: number;
      f: number;
      dirIdx: number;
      parentKey: string | null;
      nodeKey: string;
    }

    const hCost = (ix: number, iy: number, iz: number) =>
      Math.abs(gx - ix) + Math.abs(gz - iz) + Math.abs(gy - iy) * this.zMoveCost;

    const startKey = this.key(sx, sy, sz);
    const open: Node[] = [
      { ix: sx, iy: sy, iz: sz, g: 0, f: hCost(sx, sy, sz), dirIdx: -1, parentKey: null, nodeKey: startKey },
    ];
    const gScore = new Map<string, number>([[startKey, 0]]);
    const closed = new Map<string, Node>();

    let iter = 0;
    while (open.length > 0 && iter < this.maxIterations) {
      iter++;
      let bestIdx = 0;
      for (let i = 1; i < open.length; i++) {
        if (open[i].f < open[bestIdx].f) bestIdx = i;
      }
      const cur = open.splice(bestIdx, 1)[0];
      if (closed.has(cur.nodeKey)) continue;
      closed.set(cur.nodeKey, cur);

      if (cur.ix === gx && cur.iy === gy && cur.iz === gz) {
        const rev: Vec3[] = [];
        let trace: Node | undefined = cur;
        while (trace) {
          rev.push({
            x: Number((trace.ix * this.res).toFixed(3)),
            y: Number((trace.iy * this.res).toFixed(3)),
            z: Number((trace.iz * this.res).toFixed(3)),
          });
          trace = trace.parentKey ? closed.get(trace.parentKey) : undefined;
        }
        return simplifyRectilinearPath(rev.reverse());
      }

      for (let dIdx = 0; dIdx < dirs.length; dIdx++) {
        const [dx, dy, dz] = dirs[dIdx];
        const nx = cur.ix + dx;
        const ny = cur.iy + dy;
        const nz = cur.iz + dz;
        if (nx < minIx || nx > maxIx || ny < minIy || ny > maxIy || nz < minIz || nz > maxIz) continue;
        const nKey = this.key(nx, ny, nz);
        if (closed.has(nKey)) continue;
        // Allow entering goal cell directly
        if (!(nx === gx && ny === gy && nz === gz) && this.occupied.has(nKey)) continue;

        const moveCost = dy !== 0 ? this.zMoveCost : 1;
        const turnCost = cur.dirIdx !== -1 && cur.dirIdx !== dIdx ? this.turnPenalty : 0;
        const tentativeG = cur.g + moveCost + turnCost;
        const prevBest = gScore.get(nKey);
        if (prevBest === undefined || tentativeG < prevBest) {
          gScore.set(nKey, tentativeG);
          open.push({
            ix: nx,
            iy: ny,
            iz: nz,
            g: tentativeG,
            f: tentativeG + hCost(nx, ny, nz),
            dirIdx: dIdx,
            parentKey: cur.nodeKey,
            nodeKey: nKey,
          });
        }
      }
    }

    // Deterministic rectilinear L-shaped fallback if search budget exhausted
    return simplifyRectilinearPath([
      start,
      { x: goal.x, y: start.y, z: start.z },
      { x: goal.x, y: start.y, z: goal.z },
      goal,
    ]);
  }

  /**
   * Leader–Follower parallel rack builder.
   * Tests BOTH lateral offset sides (+normal / -normal) against existing claims and walls,
   * validates offset > followerDilation + leaderHalfWidth, and chooses the unobstructed side.
   */
  public buildFollowerPath(
    leaderPoints: Vec3[],
    offsetM: number,
    leaderHalfWidthM: number,
    followerRadiusM: number,
    bandYMin: number,
    bandYMax: number
  ): Vec3[] {
    const safeOffset = Math.max(offsetM, leaderHalfWidthM + followerRadiusM + 0.04);
    const trySide = (sign: 1 | -1): Vec3[] =>
      leaderPoints.map((pt, idx) => {
        const next = leaderPoints[Math.min(leaderPoints.length - 1, idx + 1)];
        const prev = leaderPoints[Math.max(0, idx - 1)];
        const dx = next.x - prev.x;
        const dz = next.z - prev.z;
        const len = Math.hypot(dx, dz) || 1;
        const nx = (-dz / len) * sign;
        const nz = (dx / len) * sign;
        return {
          x: Number((pt.x + nx * safeOffset).toFixed(3)),
          y: pt.y,
          z: Number((pt.z + nz * safeOffset).toFixed(3)),
        };
      });

    const sidePos = trySide(1);
    const sideNeg = trySide(-1);

    const isPolylineFree = (pts: Vec3[]): boolean => {
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i];
        const p1 = pts[i + 1];
        const minX = Math.min(p0.x, p1.x) - followerRadiusM;
        const maxX = Math.max(p0.x, p1.x) + followerRadiusM;
        const minZ = Math.min(p0.z, p1.z) - followerRadiusM;
        const maxZ = Math.max(p0.z, p1.z) + followerRadiusM;
        if (!this.isBoxFree({ minX, maxX, minY: p0.y - followerRadiusM, maxY: p0.y + followerRadiusM, minZ, maxZ })) {
          return false;
        }
      }
      return true;
    };

    if (isPolylineFree(sidePos)) return sidePos;
    if (isPolylineFree(sideNeg)) return sideNeg;
    // Fallback to A* between follower endpoints if both sides partially blocked
    return this.routeAStar(sidePos[0], sidePos[sidePos.length - 1], bandYMin, bandYMax, followerRadiusM);
  }
}

function simplifyRectilinearPath(pts: Vec3[]): Vec3[] {
  if (pts.length <= 2) return pts;
  const out: Vec3[] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = out[out.length - 1];
    const b = pts[i];
    const c = pts[i + 1];
    const sameX = Math.abs(a.x - b.x) < 1e-4 && Math.abs(b.x - c.x) < 1e-4;
    const sameY = Math.abs(a.y - b.y) < 1e-4 && Math.abs(b.y - c.y) < 1e-4;
    const sameZ = Math.abs(a.z - b.z) < 1e-4 && Math.abs(b.z - c.z) < 1e-4;
    if ((sameX && sameY) || (sameX && sameZ) || (sameY && sameZ)) {
      continue;
    }
    out.push(b);
  }
  out.push(pts[pts.length - 1]);
  return out;
}
