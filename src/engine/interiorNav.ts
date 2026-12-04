import type { Interior, Point, Rect } from '../content/interiors';

/**
 * Walking inside an interior: where the explorer's feet may stand, sliding
 * along walls when steered by keys, and a route around furniture when the
 * learner taps a spot or a point. A coarse grid is enough for a room.
 */
export const CELL = 4;
/** How close the explorer's feet must be to a point's stand to use it. */
export const REACH = 16;
/** The explorer's feet, centred on its position. */
const FOOT = { w: 8, h: 4 };

const hits = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

export function canStand(d: Interior, x: number, y: number): boolean {
  const f = { x: x - FOOT.w / 2, y: y - FOOT.h, w: FOOT.w, h: FOOT.h };
  if (f.x < 0 || f.y < 0 || f.x + f.w > d.width || f.y + f.h > d.height) return false;
  return !d.solid.some((s) => hits(f, s));
}

/** Move by (dx, dy), sliding along whatever blocks one axis. */
export function slide(d: Interior, at: Point, dx: number, dy: number): Point {
  if (canStand(d, at.x + dx, at.y + dy)) return { x: at.x + dx, y: at.y + dy };
  if (dx && canStand(d, at.x + dx, at.y)) return { x: at.x + dx, y: at.y };
  if (dy && canStand(d, at.x, at.y + dy)) return { x: at.x, y: at.y + dy };
  return at;
}

export const inRect = (p: Point, r: Rect) => p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;

/** A route from `from` to (the free spot nearest) `to`, as points to walk through; empty when there is none. */
export function route(d: Interior, from: Point, to: Point): Point[] {
  const cols = Math.floor(d.width / CELL);
  const rows = Math.floor(d.height / CELL);
  const centre = (c: number) => ({ x: (c % cols) * CELL + CELL / 2, y: Math.floor(c / cols) * CELL + CELL / 2 });
  const free = new Uint8Array(cols * rows);
  for (let c = 0; c < free.length; c++) {
    const p = centre(c);
    free[c] = canStand(d, p.x, p.y) ? 1 : 0;
  }
  const cellOf = (p: Point) => Math.min(rows - 1, Math.max(0, Math.floor(p.y / CELL))) * cols + Math.min(cols - 1, Math.max(0, Math.floor(p.x / CELL)));
  const nearestFree = (c: number) => {
    if (free[c]) return c;
    let best = -1;
    let bd = Infinity;
    const t = centre(c);
    for (let i = 0; i < free.length; i++) {
      if (!free[i]) continue;
      const p = centre(i);
      const dd = (p.x - t.x) ** 2 + (p.y - t.y) ** 2;
      if (dd < bd) [bd, best] = [dd, i];
    }
    return best;
  };
  const start = nearestFree(cellOf(from));
  const goal = nearestFree(cellOf(to));
  if (start < 0 || goal < 0) return [];
  const prev = new Int32Array(cols * rows).fill(-1);
  prev[start] = start;
  const queue = [start];
  const steps = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
  while (queue.length) {
    const c = queue.shift()!;
    if (c === goal) break;
    const cx = c % cols;
    const cy = Math.floor(c / cols);
    for (const [sx, sy] of steps) {
      const nx = cx + sx;
      const ny = cy + sy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const n = ny * cols + nx;
      // No cutting corners past furniture.
      if (!free[n] || prev[n] !== -1 || (sx && sy && (!free[cy * cols + nx] || !free[ny * cols + cx]))) continue;
      prev[n] = c;
      queue.push(n);
    }
  }
  if (prev[goal] === -1) return [];
  const cells: number[] = [];
  for (let c = goal; c !== start; c = prev[c]!) cells.push(c);
  cells.reverse();
  // Keep only the turns.
  const pts = cells.map(centre);
  const out: Point[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = out.at(-1) ?? from;
    const b = pts[i]!;
    const c = pts[i + 1];
    if (c && Math.sign(b.x - a.x) === Math.sign(c.x - b.x) && Math.sign(b.y - a.y) === Math.sign(c.y - b.y)) continue;
    out.push(b);
  }
  const end = free[cellOf(to)] && canStand(d, to.x, to.y) ? to : out.at(-1);
  if (end && out.length) out[out.length - 1] = end;
  return out;
}

/** The point whose spot is within reach of the explorer, nearest first. */
export function pointInReach<P extends { stand: Point }>(points: readonly P[], at: Point, reach = 14): P | null {
  let best: P | null = null;
  let bd = reach;
  for (const p of points) {
    const dd = Math.hypot(p.stand.x - at.x, p.stand.y - at.y);
    if (dd <= bd) [bd, best] = [dd, p];
  }
  return best;
}
