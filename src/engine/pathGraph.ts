/**
 * Walkable graph built from a scene's painted paths. Vertices closer than
 * `snap` pixels are merged, so a branch that starts on a vertex of the main
 * road joins it. Quest structures attach to the nearest segment (splitting it)
 * so the explorer walks right up to their door.
 */
export interface Pt {
  readonly x: number;
  readonly y: number;
}

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

export class PathGraph {
  readonly points: Pt[] = [];
  private readonly adj: Set<number>[] = [];

  constructor(private readonly snap = 2) {}

  static fromPaths(paths: readonly (readonly Pt[])[], snap = 2): PathGraph {
    const g = new PathGraph(snap);
    for (const path of paths) {
      let prev = -1;
      for (const p of path) {
        const v = g.vertex(p);
        if (prev >= 0 && prev !== v) g.link(prev, v);
        prev = v;
      }
    }
    return g;
  }

  /** The vertex at `p`, created if none lies within `snap`. */
  vertex(p: Pt): number {
    const found = this.points.findIndex((q) => dist(p, q) <= this.snap);
    if (found >= 0) return found;
    this.points.push({ x: p.x, y: p.y });
    this.adj.push(new Set());
    return this.points.length - 1;
  }

  link(a: number, b: number): void {
    this.adj[a]!.add(b);
    this.adj[b]!.add(a);
  }

  neighbours(v: number): readonly number[] {
    return [...this.adj[v]!];
  }

  /** Vertex nearest to `p`. */
  nearest(p: Pt): number {
    let best = 0;
    for (let i = 1; i < this.points.length; i++) if (dist(p, this.points[i]!) < dist(p, this.points[best]!)) best = i;
    return best;
  }

  /**
   * Join `p` to the graph: project it onto the nearest segment, split that
   * segment there, and add a short spur to `p`. Returns `p`'s vertex.
   */
  attach(p: Pt): number {
    let best: { a: number; b: number; q: Pt; d: number } | null = null;
    this.adj.forEach((ns, a) => {
      for (const b of ns) {
        if (b < a) continue;
        const A = this.points[a]!;
        const B = this.points[b]!;
        const len2 = (B.x - A.x) ** 2 + (B.y - A.y) ** 2;
        const t = len2 ? Math.max(0, Math.min(1, ((p.x - A.x) * (B.x - A.x) + (p.y - A.y) * (B.y - A.y)) / len2)) : 0;
        const q = { x: A.x + (B.x - A.x) * t, y: A.y + (B.y - A.y) * t };
        const d = dist(p, q);
        if (!best || d < best.d) best = { a, b, q, d };
      }
    });
    if (!best) return this.vertex(p);
    const { a, b, q } = best as { a: number; b: number; q: Pt };
    let on: number;
    if (dist(q, this.points[a]!) <= this.snap) on = a;
    else if (dist(q, this.points[b]!) <= this.snap) on = b;
    else {
      on = this.vertex(q);
      this.adj[a]!.delete(b);
      this.adj[b]!.delete(a);
      this.link(a, on);
      this.link(on, b);
    }
    if (dist(p, this.points[on]!) <= this.snap) return on;
    const end = this.vertex(p);
    this.link(on, end);
    return end;
  }

  /** Shortest walk from vertex `from` to vertex `to` (Dijkstra); empty when unreachable. */
  route(from: number, to: number): Pt[] {
    const n = this.points.length;
    const d = new Array<number>(n).fill(Infinity);
    const prev = new Array<number>(n).fill(-1);
    const done = new Array<boolean>(n).fill(false);
    d[from] = 0;
    for (;;) {
      let u = -1;
      for (let i = 0; i < n; i++) if (!done[i] && d[i]! < Infinity && (u < 0 || d[i]! < d[u]!)) u = i;
      if (u < 0) return [];
      if (u === to) break;
      done[u] = true;
      for (const v of this.adj[u]!) {
        const nd = d[u]! + dist(this.points[u]!, this.points[v]!);
        if (nd < d[v]!) {
          d[v] = nd;
          prev[v] = u;
        }
      }
    }
    const out: Pt[] = [];
    for (let v = to; v >= 0; v = prev[v]!) out.unshift(this.points[v]!);
    return out;
  }
}
