import { SqmCoord } from '../types/core';

export class PathfindingAStar {
  /**
   * 8-directional A* pathfinding on discrete SQM grid without diagonal corner-cutting.
   */
  public static findPath(
    start: SqmCoord,
    goal: SqmCoord,
    isWalkable: (x: number, y: number) => boolean,
    maxIterations = 2500
  ): SqmCoord[] {
    if (start.x === goal.x && start.y === goal.y) return [];
    if (!isWalkable(goal.x, goal.y)) return [];

    const key = (x: number, y: number) => `${x},${y}`;
    const open: Array<{ x: number; y: number; g: number; f: number }> = [
      { x: start.x, y: start.y, g: 0, f: Math.hypot(goal.x - start.x, goal.y - start.y) }
    ];
    const gScore = new Map<string, number>([[key(start.x, start.y), 0]]);
    const cameFrom = new Map<string, string>();
    const closed = new Set<string>();

    const dirs: Array<[number, number, number]> = [
      [1, 0, 1],
      [-1, 0, 1],
      [0, 1, 1],
      [0, -1, 1],
      [1, 1, 1.414],
      [1, -1, 1.414],
      [-1, 1, 1.414],
      [-1, -1, 1.414]
    ];

    let iters = 0;
    while (open.length > 0 && iters < maxIterations) {
      iters += 1;
      open.sort((a, b) => a.f - b.f);
      const cur = open.shift()!;
      const ck = key(cur.x, cur.y);

      if (cur.x === goal.x && cur.y === goal.y) {
        const path: SqmCoord[] = [];
        let k: string | undefined = ck;
        while (k && cameFrom.has(k)) {
          const [px, py] = k.split(',').map(Number);
          path.unshift({ x: px, y: py });
          k = cameFrom.get(k);
        }
        return path;
      }

      closed.add(ck);

      for (const [dx, dy, cost] of dirs) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        const nk = key(nx, ny);
        if (closed.has(nk) || !isWalkable(nx, ny)) continue;

        if (dx !== 0 && dy !== 0) {
          if (!isWalkable(cur.x + dx, cur.y) || !isWalkable(cur.x, cur.y + dy)) continue;
        }

        const tentG = cur.g + cost;
        const prevG = gScore.get(nk);
        if (prevG === undefined || tentG < prevG) {
          cameFrom.set(nk, ck);
          gScore.set(nk, tentG);
          const f = tentG + Math.hypot(goal.x - nx, goal.y - ny);
          const existing = open.find((o) => o.x === nx && o.y === ny);
          if (existing) {
            existing.g = tentG;
            existing.f = f;
          } else {
            open.push({ x: nx, y: ny, g: tentG, f });
          }
        }
      }
    }

    return [];
  }

  /**
   * Bresenham SQM line-of-sight raycast for modern firearm targeting.
   */
  public static traceLineOfSight(
    from: SqmCoord,
    to: SqmCoord,
    isOpaque: (x: number, y: number) => boolean
  ): { clear: boolean; blockedAt: SqmCoord | null; line: SqmCoord[] } {
    const line: SqmCoord[] = [];
    let x0 = from.x;
    let y0 = from.y;
    const x1 = to.x;
    const y1 = to.y;

    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;

    while (true) {
      line.push({ x: x0, y: y0 });
      if (!(x0 === from.x && y0 === from.y) && !(x0 === to.x && y0 === to.y)) {
        if (isOpaque(x0, y0)) {
          return { clear: false, blockedAt: { x: x0, y: y0 }, line };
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

    return { clear: true, blockedAt: null, line };
  }
}
