import { QuadBounds, QuadCellSnapshot, SqmCoord } from '../types/core';

export interface ShardNodeRef {
  nodeId: string;
  sqmX: number;
  sqmY: number;
}

interface QuadNode {
  cellId: string;
  depth: number;
  bounds: QuadBounds;
  children: QuadNode[] | null;
  authorityNodeId: string | null;
  replicaNodeIds: string[];
  nodesInside: ShardNodeRef[];
}

export interface ShardHandoffEvent {
  fromNodeId: string;
  toNodeId: string;
  cellId: string;
  reason: string;
}

/**
 * Hierarchical Quadtree Spatial Sharding ("Shrinking Radius"):
 * - First node online owns authority & state replicas for the entire macro-region.
 * - As new nodes join near existing coordinates, the cell subdivides into 4 quadrants
 *   and transfers authority + state copies of sub-cells to the closest local nodes,
 *   dynamically shrinking the original node's responsibility radius.
 */
export class DynamicQuadtreeShard {
  private readonly rootBounds: QuadBounds;
  private readonly minCellSize: number;
  private readonly maxDepth: number;
  private root: QuadNode;
  private previousAuthorities = new Map<string, string>();

  constructor(halfExtentSqm = 64, minCellSize = 16, maxDepth = 3) {
    this.rootBounds = {
      minX: -halfExtentSqm,
      minY: -halfExtentSqm,
      maxX: halfExtentSqm,
      maxY: halfExtentSqm
    };
    this.minCellSize = minCellSize;
    this.maxDepth = maxDepth;
    this.root = this.createNode('Q', 0, this.rootBounds);
  }

  private createNode(cellId: string, depth: number, bounds: QuadBounds): QuadNode {
    return {
      cellId,
      depth,
      bounds,
      children: null,
      authorityNodeId: null,
      replicaNodeIds: [],
      nodesInside: []
    };
  }

  public rebuild(activeNodes: ShardNodeRef[]): {
    cells: QuadCellSnapshot[];
    handoffs: ShardHandoffEvent[];
  } {
    const newRoot = this.createNode('Q', 0, this.rootBounds);
    const sorted = [...activeNodes].sort((a, b) => a.nodeId.localeCompare(b.nodeId));
    for (const n of sorted) {
      this.insertNode(newRoot, n);
    }

    const leaves: QuadNode[] = [];
    this.collectLeaves(newRoot, leaves);

    const handoffs: ShardHandoffEvent[] = [];
    const nextAuthorities = new Map<string, string>();

    for (const leaf of leaves) {
      const center = this.getCenter(leaf.bounds);
      // Closest node in cell (or globally closest if leaf is empty after subdivision) becomes authority
      const pool = leaf.nodesInside.length > 0 ? leaf.nodesInside : sorted;
      if (pool.length > 0) {
        const ranked = [...pool].sort((a, b) => {
          const da = Math.hypot(a.sqmX - center.x, a.sqmY - center.y);
          const db = Math.hypot(b.sqmX - center.x, b.sqmY - center.y);
          return da !== db ? da - db : a.nodeId.localeCompare(b.nodeId);
        });
        leaf.authorityNodeId = ranked[0].nodeId;
        leaf.replicaNodeIds = ranked.slice(0, 3).map((r) => r.nodeId);
        nextAuthorities.set(leaf.cellId, leaf.authorityNodeId);

        const prevAuth = this.findPreviousAuthorityForPoint(center);
        if (prevAuth && prevAuth !== leaf.authorityNodeId) {
          handoffs.push({
            fromNodeId: prevAuth,
            toNodeId: leaf.authorityNodeId,
            cellId: leaf.cellId,
            reason: `Subdivisão espacial (${leaf.bounds.maxX - leaf.bounds.minX}m): transferência de autoridade e réplica`
          });
        }
      }
    }

    this.root = newRoot;
    this.previousAuthorities = nextAuthorities;

    return {
      cells: leaves.map((l) => this.toSnapshot(l)),
      handoffs
    };
  }

  private findPreviousAuthorityForPoint(pt: SqmCoord): string | null {
    // Check if an exact leaf existed or fall back to previous root/parent authority
    const leaves: QuadNode[] = [];
    this.collectLeaves(this.root, leaves);
    for (const l of leaves) {
      if (this.contains(l.bounds, pt.x, pt.y) && l.authorityNodeId) {
        return l.authorityNodeId;
      }
    }
    return this.previousAuthorities.get('Q') ?? null;
  }

  private insertNode(node: QuadNode, ref: ShardNodeRef): void {
    if (!this.contains(node.bounds, ref.sqmX, ref.sqmY)) return;

    if (node.children !== null) {
      for (const ch of node.children) {
        this.insertNode(ch, ref);
      }
      return;
    }

    node.nodesInside.push(ref);
    const width = node.bounds.maxX - node.bounds.minX;
    // Subdivide as soon as > 1 node occupies the same cell and we haven't hit minCellSize
    if (node.nodesInside.length > 1 && node.depth < this.maxDepth && width / 2 >= this.minCellSize) {
      this.subdivide(node);
      const existing = [...node.nodesInside];
      node.nodesInside = [];
      for (const item of existing) {
        for (const ch of node.children!) {
          this.insertNode(ch, item);
        }
      }
    }
  }

  private subdivide(node: QuadNode): void {
    const { minX, minY, maxX, maxY } = node.bounds;
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;
    const d = node.depth + 1;
    node.children = [
      this.createNode(`${node.cellId}-NW`, d, { minX, minY: midY, maxX: midX, maxY }),
      this.createNode(`${node.cellId}-NE`, d, { minX: midX, minY: midY, maxX, maxY }),
      this.createNode(`${node.cellId}-SW`, d, { minX, minY, maxX: midX, maxY: midY }),
      this.createNode(`${node.cellId}-SE`, d, { minX: midX, minY, maxX, maxY: midY })
    ];
  }

  private collectLeaves(node: QuadNode, out: QuadNode[]): void {
    if (node.children === null) {
      out.push(node);
      return;
    }
    for (const ch of node.children) {
      this.collectLeaves(ch, out);
    }
  }

  private contains(b: QuadBounds, x: number, y: number): boolean {
    return x >= b.minX && x <= b.maxX && y >= b.minY && y <= b.maxY;
  }

  private getCenter(b: QuadBounds): SqmCoord {
    return {
      x: (b.minX + b.maxX) / 2,
      y: (b.minY + b.maxY) / 2
    };
  }

  public getCellAt(sqmX: number, sqmY: number): QuadCellSnapshot | null {
    let cur: QuadNode | null = this.root;
    while (cur && cur.children !== null) {
      cur = cur.children.find((ch) => this.contains(ch.bounds, sqmX, sqmY)) ?? null;
    }
    return cur ? this.toSnapshot(cur) : null;
  }

  private toSnapshot(node: QuadNode): QuadCellSnapshot {
    const center = this.getCenter(node.bounds);
    const halfW = (node.bounds.maxX - node.bounds.minX) / 2;
    return {
      cellId: node.cellId,
      depth: node.depth,
      bounds: { ...node.bounds },
      centerSqm: center,
      radiusSqm: halfW,
      authorityNodeId: node.authorityNodeId,
      replicaNodeIds: [...node.replicaNodeIds],
      nodeCount: node.nodesInside.length
    };
  }
}
