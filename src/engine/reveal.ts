import type { Pt } from './pathGraph';

/**
 * The item reveal: the explorer raises an item, a trail of light runs along the
 * route to what it opens, and rings burst there. Timing only (no drawing), so
 * it is testable; mapView draws it.
 */
export const RISE_MS = 900;
export const BURST_MS = 800;
/** Scene pixels per millisecond for the trail's head. */
export const TRAIL_SPEED = 0.09;
export const TRAIL_MIN_MS = 900;
export const TRAIL_MAX_MS = 2400;

export interface RevealTimeline {
  readonly rise: number;
  readonly trail: number;
  readonly burst: number;
  readonly total: number;
}

export function revealTimeline(pathLength: number): RevealTimeline {
  const trail = Math.min(TRAIL_MAX_MS, Math.max(TRAIL_MIN_MS, pathLength / TRAIL_SPEED));
  return { rise: RISE_MS, trail, burst: BURST_MS, total: RISE_MS + trail + BURST_MS };
}

export interface RevealFrame {
  readonly phase: 'rise' | 'trail' | 'burst' | 'done';
  /** 0–1 through the rise (stays 1 after). */
  readonly rise: number;
  /** How far along the path the trail's head is, in scene pixels. */
  readonly head: number;
  /** 0–1 through the burst (0 before it). */
  readonly burst: number;
}

const easeOut = (x: number) => 1 - (1 - x) ** 3;
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);

/** Where the reveal is `t` ms after it started, on a path this long. */
export function revealAt(t: number, pathLength: number): RevealFrame {
  const tl = revealTimeline(pathLength);
  if (t < tl.rise) return { phase: 'rise', rise: easeOut(Math.max(0, t) / tl.rise), head: 0, burst: 0 };
  if (t < tl.rise + tl.trail) return { phase: 'trail', rise: 1, head: easeInOut((t - tl.rise) / tl.trail) * pathLength, burst: 0 };
  if (t < tl.total) return { phase: 'burst', rise: 1, head: pathLength, burst: easeOut((t - tl.rise - tl.trail) / tl.burst) };
  return { phase: 'done', rise: 1, head: pathLength, burst: 1 };
}

export function pathLength(path: readonly Pt[]): number {
  let len = 0;
  for (let i = 1; i < path.length; i++) len += Math.hypot(path[i]!.x - path[i - 1]!.x, path[i]!.y - path[i - 1]!.y);
  return len;
}

/** The point `d` scene pixels along a path (clamped to its ends). */
export function pointAlong(path: readonly Pt[], d: number): Pt {
  if (!path.length) return { x: 0, y: 0 };
  let left = Math.max(0, d);
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!;
    const b = path[i]!;
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    if (left <= seg) return seg ? { x: a.x + ((b.x - a.x) * left) / seg, y: a.y + ((b.y - a.y) * left) / seg } : { ...a };
    left -= seg;
  }
  return { ...path[path.length - 1]! };
}
