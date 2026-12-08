import type { Outcome } from '../domain/journal';
import { music, type MusicPlayer } from './music';
import { effectSeconds, renderEffect, SFX, type EffectId } from './sfx';

/**
 * Plays the sound effects (docs/proposals/game-audio.md §3.2, ADR 0032):
 * each rendered once, the first time it is wanted, then played from memory
 * into the effects bus. Nothing sounds before the first gesture, or while
 * effects are off. Limits keep them from piling up: the same effect never
 * twice within a moment, footsteps at most about four a second, and a
 * button's tick gives way to anything richer the same click sets off.
 */

/** Sample rate of the rendered effects: their noise and bells want more than the music's 22 kHz. */
export const EFFECTS_RATE = 32000;

/** The shortest gap between two plays of one effect (s); footsteps have their own. */
const MIN_GAP = 0.06;
export const STEP_GAP = 0.24;

/** Fanfares dip the music under them. */
export const FANFARES: ReadonlySet<EffectId> = new Set(['complete', 'levelUp', 'mastery', 'worldOpen', 'bossWin']);

export type Surface = 'dirt' | 'wood' | 'stone';
const STEP: Readonly<Record<Surface, EffectId>> = { dirt: 'stepDirt', wood: 'stepWood', stone: 'stepStone' };

/**
 * The one effect an outcome plays, the most important first (§3.2): the boss,
 * a world opened, a level, mastery, an item, a place completed, a place
 * unlocked, evidence. A check marked on its own is stamped; nothing else, nothing.
 */
export function effectFor(o: Outcome, command?: string): EffectId | null {
  if (o.boss) return o.boss.passed ? 'bossWin' : 'bossNotYet';
  if (o.worldsOpened.length) return 'worldOpen';
  if (o.levelUp) return 'levelUp';
  if (o.skill || o.mastered.length) return 'mastery';
  if (o.items.length) return 'item';
  if (o.completed.length) return 'complete';
  if (o.unlocked.length) return 'unlock';
  if (o.xp > 0) return 'evidence';
  return command === 'markCheck' ? 'check' : null;
}

export class EffectsPlayer {
  private buffers = new Map<EffectId, AudioBuffer>();
  private last = new Map<string, number>();
  private on = true;
  private tickTimer: ReturnType<typeof setTimeout> | null = null;
  /** The last effects played, newest last (for tests and the sound board). */
  readonly played: EffectId[] = [];

  constructor(
    private readonly player: MusicPlayer = music,
    private readonly now: () => number = () => performance.now() / 1000,
  ) {}

  /** Effects switched on (and not muted). */
  enable(on: boolean): void {
    this.on = on;
    if (!on) this.cancelTick();
  }

  /**
   * Play an effect. False when it is not heard: effects off, no sound yet, or
   * the same one just played. `force` (the sound board) plays it even with
   * effects switched off and past the limits; muted, the volume is still 0.
   */
  play(id: EffectId, opts: { rate?: number; force?: boolean } = {}): boolean {
    if (id !== 'tick') this.cancelTick();
    if (!this.on && !opts.force) return false;
    const t = this.now();
    const key = id.startsWith('step') ? 'step' : id;
    const gap = key === 'step' ? STEP_GAP : MIN_GAP;
    if (!opts.force && t - (this.last.get(key) ?? -Infinity) < gap) return false;
    const ctx = this.player.audio();
    const bus = this.player.bus('effects');
    if (!ctx || !bus) return false;
    this.last.set(key, t);
    const source = ctx.createBufferSource();
    source.buffer = this.buffer(ctx, id);
    if (opts.rate) source.playbackRate.value = opts.rate;
    source.connect(bus);
    source.start();
    if (FANFARES.has(id)) this.player.dip(effectSeconds(SFX[id]));
    this.played.push(id);
    if (this.played.length > 30) this.played.shift();
    return true;
  }

  /** A footstep on a surface, a little higher or lower each time so a walk does not drone. */
  step(surface: Surface): boolean {
    return this.play(STEP[surface], { rate: 0.92 + Math.random() * 0.16 });
  }

  /**
   * A button's tick, played just after the click — unless the click set off a
   * richer effect (open, door, a fanfare…), which then plays alone.
   */
  tick(): void {
    if (!this.on || this.tickTimer) return;
    this.tickTimer = setTimeout(() => {
      this.tickTimer = null;
      this.play('tick');
    }, 0);
  }

  /** Render an effect ahead of its first use. */
  preload(ids: readonly EffectId[]): void {
    const ctx = this.player.audio();
    if (ctx) for (const id of ids) this.buffer(ctx, id);
  }

  private cancelTick(): void {
    if (this.tickTimer) clearTimeout(this.tickTimer);
    this.tickTimer = null;
  }

  private buffer(ctx: AudioContext, id: EffectId): AudioBuffer {
    let b = this.buffers.get(id);
    if (!b) {
      const samples = renderEffect(SFX[id], EFFECTS_RATE);
      b = ctx.createBuffer(1, samples.length, EFFECTS_RATE);
      b.copyToChannel(samples as Float32Array<ArrayBuffer>, 0);
      this.buffers.set(id, b);
    }
    return b;
  }
}

/** The one effects player of the app. */
export const effects = new EffectsPlayer();
