import type { Facing } from '../art/sprites/character';
import type { Pt } from './pathGraph';

/**
 * The explorer on the map: stands at a stop, walks a route at a steady pace,
 * then celebrates. Time-driven and pure (no drawing), so it is testable.
 */
export type HeroMode = 'idle' | 'walk' | 'celebrate' | 'victory';

export interface HeroPose {
  readonly x: number;
  readonly y: number;
  readonly facing: Facing;
  readonly mode: HeroMode;
  /** Milliseconds spent in the current mode (drives animation frames). */
  readonly t: number;
}

/** Scene pixels per millisecond. */
export const WALK_SPEED = 0.06;
export const CELEBRATE_MS = 1400;
export const VICTORY_MS = 2600;
/** A footstep every this many milliseconds of walking (for its sound). */
export const STEP_MS = 280;

export function facingOf(dx: number, dy: number, fallback: Facing = 'down'): Facing {
  if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return fallback;
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
}

export class HeroController {
  private x: number;
  private y: number;
  private facing: Facing = 'down';
  private mode: HeroMode = 'idle';
  private t = 0;
  private path: Pt[] = [];
  private then: HeroMode = 'idle';
  private arrived: (() => void) | undefined;
  /** Moved by keys: walking with no route, until halted. */
  private steering = false;
  /** Walking time since the last footstep. */
  private stride = 0;
  /** Called on each footstep while walking (its sound). */
  onStep: (() => void) | undefined;

  constructor(at: Pt, private readonly speed = WALK_SPEED) {
    this.x = at.x;
    this.y = at.y;
  }

  /** Jump to a stop without walking (scene change, reduced motion). */
  place(at: Pt): void {
    this.x = at.x;
    this.y = at.y;
    this.path = [];
    this.steering = false;
    this.set('idle');
  }

  /** Walk a route, then play `then` (idle, celebrate or victory). */
  walk(route: readonly Pt[], then: HeroMode = 'idle', arrived?: () => void): void {
    this.path = route.filter((p, i) => i > 0 || Math.hypot(p.x - this.x, p.y - this.y) > 0.5).map((p) => ({ x: p.x, y: p.y }));
    this.then = then;
    this.arrived = arrived;
    this.steering = false;
    if (this.path.length) this.set('walk');
    else this.finish();
  }

  /**
   * Steered by the learner (keys, inside an interior): move to the next spot
   * at once, facing the way it moved. The walk cycle keeps playing while
   * steering continues; `halt` stands still again.
   */
  steer(to: Pt, facing: Facing): void {
    this.path = [];
    this.arrived = undefined;
    this.then = 'idle';
    this.x = to.x;
    this.y = to.y;
    this.facing = facing;
    this.steering = true;
    if (this.mode !== 'walk') this.set('walk');
  }

  /** Stop steering (or walking) and stand. */
  halt(): void {
    this.path = [];
    this.arrived = undefined;
    this.steering = false;
    if (this.mode === 'walk') this.set('idle');
  }

  get busy(): boolean {
    return this.mode !== 'idle';
  }

  update(dt: number): void {
    this.t += dt;
    if (this.mode === 'walk') {
      this.stride += dt;
      if (this.stride >= STEP_MS) {
        this.stride %= STEP_MS;
        this.onStep?.();
      }
    }
    if (this.mode === 'walk' && this.steering) return;
    if (this.mode === 'walk') {
      let budget = dt * this.speed;
      while (budget > 0 && this.path.length) {
        const target = this.path[0]!;
        const dx = target.x - this.x;
        const dy = target.y - this.y;
        const d = Math.hypot(dx, dy);
        this.facing = facingOf(dx, dy, this.facing);
        if (d <= budget) {
          this.x = target.x;
          this.y = target.y;
          this.path.shift();
          budget -= d;
        } else {
          this.x += (dx / d) * budget;
          this.y += (dy / d) * budget;
          budget = 0;
        }
      }
      if (!this.path.length) this.finish();
    } else if (this.mode === 'celebrate' && this.t >= CELEBRATE_MS) this.set('idle');
    else if (this.mode === 'victory' && this.t >= VICTORY_MS) this.set('idle');
  }

  pose(): HeroPose {
    return { x: this.x, y: this.y, facing: this.facing, mode: this.mode, t: this.t };
  }

  private finish() {
    const cb = this.arrived;
    this.arrived = undefined;
    if (this.then !== 'idle') this.facing = 'down';
    this.set(this.then);
    cb?.();
  }

  private set(mode: HeroMode) {
    // The first footstep comes soon after setting off.
    if (mode === 'walk' && this.mode !== 'walk') this.stride = STEP_MS * 0.6;
    this.mode = mode;
    this.t = 0;
  }
}
