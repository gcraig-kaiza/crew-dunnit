import { MAP_COLS, MAP_ROWS, MAP_PROPS, TILE_SIZE, ZONES } from './config';
import { Vec2, ZoneId } from './types';

export function buildCollisionGrid(): boolean[][] {
  const grid: boolean[][] = Array.from({ length: MAP_ROWS }, () =>
    Array.from({ length: MAP_COLS }, () => false)
  );
  for (const prop of MAP_PROPS) {
    if (!prop.solid) continue;
    for (let y = prop.tileY; y < prop.tileY + prop.heightTiles; y++) {
      for (let x = prop.tileX; x < prop.tileX + prop.widthTiles; x++) {
        if (y >= 0 && y < MAP_ROWS && x >= 0 && x < MAP_COLS) {
          grid[y][x] = true;
        }
      }
    }
  }
  return grid;
}

export const COLLISION_GRID = buildCollisionGrid();

export function worldToTile(pos: Vec2): { tx: number; ty: number } {
  return {
    tx: Math.max(0, Math.min(MAP_COLS - 1, Math.floor(pos.x / TILE_SIZE))),
    ty: Math.max(0, Math.min(MAP_ROWS - 1, Math.floor(pos.y / TILE_SIZE))),
  };
}

export function tileToWorldCenter(tx: number, ty: number): Vec2 {
  return {
    x: tx * TILE_SIZE + TILE_SIZE / 2,
    y: ty * TILE_SIZE + TILE_SIZE / 2,
  };
}

export function isTileBlocked(tx: number, ty: number): boolean {
  if (tx < 0 || ty < 0 || tx >= MAP_COLS || ty >= MAP_ROWS) return true;
  return COLLISION_GRID[ty][tx];
}

export function getZoneAtPosition(pos: Vec2): ZoneId {
  const { tx, ty } = worldToTile(pos);
  for (const zone of Object.values(ZONES)) {
    const b = zone.bounds;
    if (tx >= b.x && tx < b.x + b.width && ty >= b.y && ty < b.y + b.height) {
      return zone.id;
    }
  }
  // Fallback to nearest zone center
  let bestZone: ZoneId = 'foundation_area';
  let bestDist = Infinity;
  for (const zone of Object.values(ZONES)) {
    const cx = (zone.bounds.x + zone.bounds.width / 2) * TILE_SIZE;
    const cy = (zone.bounds.y + zone.bounds.height / 2) * TILE_SIZE;
    const d = Math.hypot(pos.x - cx, pos.y - cy);
    if (d < bestDist) {
      bestDist = d;
      bestZone = zone.id;
    }
  }
  return bestZone;
}

export function findNearestWalkableTile(tx: number, ty: number): { tx: number; ty: number } {
  if (!isTileBlocked(tx, ty)) return { tx, ty };
  for (let radius = 1; radius <= 6; radius++) {
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const nx = tx + dx;
        const ny = ty + dy;
        if (!isTileBlocked(nx, ny)) return { tx: nx, ty: ny };
      }
    }
  }
  return { tx: 15, ty: 8 };
}

export function getZoneWalkablePoint(zoneId: ZoneId, rng: () => number): Vec2 {
  const b = ZONES[zoneId].bounds;
  for (let attempt = 0; attempt < 20; attempt++) {
    const tx = b.x + Math.floor(rng() * b.width);
    const ty = b.y + Math.floor(rng() * b.height);
    if (!isTileBlocked(tx, ty)) {
      return tileToWorldCenter(tx, ty);
    }
  }
  const fallback = findNearestWalkableTile(
    Math.floor(b.x + b.width / 2),
    Math.floor(b.y + b.height / 2)
  );
  return tileToWorldCenter(fallback.tx, fallback.ty);
}

/**
 * Lightweight A* pathfinder on the 44x32 tile grid.
 */
export function findPath(from: Vec2, to: Vec2): Vec2[] {
  const startRaw = worldToTile(from);
  const goalRaw = worldToTile(to);
  const start = findNearestWalkableTile(startRaw.tx, startRaw.ty);
  const goal = findNearestWalkableTile(goalRaw.tx, goalRaw.ty);

  if (start.tx === goal.tx && start.ty === goal.ty) {
    return [tileToWorldCenter(goal.tx, goal.ty)];
  }

  const key = (x: number, y: number) => y * MAP_COLS + x;
  const startKey = key(start.tx, start.ty);
  const goalKey = key(goal.tx, goal.ty);

  const open: number[] = [startKey];
  const cameFrom = new Map<number, number>();
  const gScore = new Map<number, number>([[startKey, 0]]);
  const fScore = new Map<number, number>([
    [startKey, Math.abs(goal.tx - start.tx) + Math.abs(goal.ty - start.ty)],
  ]);
  const closed = new Set<number>();

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  while (open.length > 0) {
    let bestIdx = 0;
    let bestF = fScore.get(open[0]) ?? Infinity;
    for (let i = 1; i < open.length; i++) {
      const f = fScore.get(open[i]) ?? Infinity;
      if (f < bestF) {
        bestF = f;
        bestIdx = i;
      }
    }

    const current = open.splice(bestIdx, 1)[0];
    if (current === goalKey) {
      const path: Vec2[] = [];
      let cur: number | undefined = current;
      while (cur !== undefined && cur !== startKey) {
        const cx = cur % MAP_COLS;
        const cy = Math.floor(cur / MAP_COLS);
        path.push(tileToWorldCenter(cx, cy));
        cur = cameFrom.get(cur);
      }
      path.reverse();
      return path;
    }

    closed.add(current);
    const cx = current % MAP_COLS;
    const cy = Math.floor(current / MAP_COLS);
    const curG = gScore.get(current) ?? Infinity;

    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (isTileBlocked(nx, ny)) continue;
      const nKey = key(nx, ny);
      if (closed.has(nKey)) continue;

      const tentativeG = curG + 1;
      if (tentativeG < (gScore.get(nKey) ?? Infinity)) {
        cameFrom.set(nKey, current);
        gScore.set(nKey, tentativeG);
        fScore.set(nKey, tentativeG + Math.abs(goal.tx - nx) + Math.abs(goal.ty - ny));
        if (!open.includes(nKey)) {
          open.push(nKey);
        }
      }
    }
  }

  return [tileToWorldCenter(goal.tx, goal.ty)];
}

/**
 * Simple Bresenham tile line-of-sight check so walls/buildings/fencing block observation.
 */
export function hasLineOfSight(a: Vec2, b: Vec2): boolean {
  const t0 = worldToTile(a);
  const t1 = worldToTile(b);

  let x0 = t0.tx;
  let y0 = t0.ty;
  const x1 = t1.tx;
  const y1 = t1.ty;

  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;

  while (true) {
    if ((x0 !== t0.tx || y0 !== t0.ty) && (x0 !== x1 || y0 !== y1)) {
      if (isTileBlocked(x0, y0)) {
        return false;
      }
    }
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x0 += sx;
    }
    if (e2 < dx) {
      err += dx;
      y0 += sy;
    }
  }
  return true;
}
