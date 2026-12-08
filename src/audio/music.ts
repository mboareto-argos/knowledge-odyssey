import { overworldWith, THEMES, type Theme } from './score';
import { renderThemeAsync } from './synth';

/**
 * The game's one audio context and its mix (ADR 0031, ADR 0032), and the
 * music: one theme at a time on a loop, cross-faded when the theme changes
 * and faded out when the music stops. Nothing sounds before `unlock()`, which
 * the app calls on the player's first click or key, as browsers require; and
 * the context is suspended while the page is hidden.
 *
 * The mix: three buses into one volume, then the speakers.
 *   music   −18 dB, dipped under the narrator's voice (−28 dB) and under fanfares (−24 dB)
 *   effects −12 dB, through a limiter so several at once never clip
 *   voice     0 dB
 */
export type ThemeId = keyof typeof THEMES;

/**
 * What can be played: a theme, or the overworld's theme as heard with some
 * worlds open ("overworld:12" — Worlds 1 and 2 open, the others from afar).
 */
export type TrackId = ThemeId | `overworld:${string}`;

/** The overworld's track for these open worlds (every world open: the theme itself). */
export function overworldTrack(open: readonly number[]): TrackId {
  const worlds = [...new Set(open)].filter((w) => w >= 1 && w <= 6).sort();
  return worlds.length === 6 ? 'overworld' : `overworld:${worlds.join('')}`;
}

/** The score behind a track. */
export function trackTheme(id: TrackId): Theme {
  if (id in THEMES) return THEMES[id as ThemeId];
  return overworldWith([...id.slice('overworld:'.length)].map(Number));
}

/** Versions of one theme (the overworld's, by open worlds): one follows the other at the same point of the loop. */
const family = (id: TrackId) => id.split(':')[0]!;

/** Sample rate of the rendered loops: plenty for these voices, and half the work of 44.1 kHz. */
const RATE = 22050;
/** The music's level under everything else (−18 dB). */
export const MUSIC_GAIN = Math.pow(10, -18 / 20);
/** The music's level while the narrator speaks (−28 dB). */
export const DUCKED_GAIN = Math.pow(10, -28 / 20);
/** The music's level under a fanfare (−24 dB: about 6 dB down). */
export const FANFARE_GAIN = Math.pow(10, -24 / 20);
/** The effects' level (−12 dB). */
export const EFFECTS_GAIN = Math.pow(10, -12 / 20);
const CROSSFADE = 1.5;
/** How quickly the music dips under the voice and comes back (time constant, s). */
const DUCK_TIME = 0.12;

interface Playing {
  readonly id: TrackId;
  readonly source: AudioBufferSourceNode;
  readonly gain: GainNode;
  /** When the loop's start would have played (context time), to follow it at the same point. */
  readonly startedAt: number;
  readonly duration: number;
}

export class MusicPlayer {
  private ctx: AudioContext | null = null;
  /** The music bus. */
  private master: GainNode | null = null;
  /** The overall volume, after the three buses. */
  private out: GainNode | null = null;
  private buses: { effects: GainNode; voice: GainNode } | null = null;
  /** The volume asked for (0–1), kept until the context exists. */
  private volume = 1;
  /** The music is dipped under the narrator's voice. */
  private ducked = false;
  private buffers = new Map<TrackId, Promise<AudioBuffer>>();
  private playing: Playing | null = null;
  /** The theme that should be heard, or null for silence. */
  private wanted: TrackId | null = null;
  private unlocked = false;
  /** Web Audio was tried and is not there. */
  private missing = false;

  constructor(private readonly make: () => AudioContext | null = defaultContext) {}

  /**
   * A gesture of the player's (a click, a tap, a key). The first one unlocks
   * the sound and makes the context while the browser allows it; every one
   * after wakes a context the browser left suspended (iOS does, after the
   * page was in the background).
   */
  unlock(): void {
    if (this.unlocked) {
      this.wake();
      return;
    }
    this.unlocked = true;
    this.context();
    this.wake();
    void this.sync();
  }

  /** Whether sound can be played now: after the first gesture, with Web Audio. Makes nothing. */
  get ready(): boolean {
    return this.unlocked && !this.missing;
  }

  /** Which track should play (null: fade to silence). Before the first gesture it is only remembered. */
  want(id: TrackId | null): void {
    if (id === this.wanted) return;
    this.wanted = id;
    void this.sync();
  }

  /** Start rendering a track that will be wanted soon (after the first gesture), so it starts without a wait. */
  preload(id: TrackId): void {
    const ctx = this.audio();
    if (ctx) void this.buffer(ctx, id);
  }

  /** The page was hidden or shown again: the music waits while no one can hear it. */
  visible(shown: boolean): void {
    if (!this.ctx) return;
    if (shown) this.wake();
    else void this.ctx.suspend().catch(() => {});
  }

  /** Resume a suspended context, unless the page is hidden. Never waited on: a browser may hold it until the next gesture. */
  private wake(): void {
    if (this.ctx?.state === 'suspended' && (typeof document === 'undefined' || document.visibilityState !== 'hidden')) void this.ctx.resume().catch(() => {});
  }

  /**
   * The audio context, made on first need — but only after the first gesture
   * (null before it, or without Web Audio). The narrator speaks through it.
   */
  audio(): AudioContext | null {
    return this.unlocked ? this.context() : null;
  }

  /** Dip the music under the narrator's voice, or bring it back. */
  duck(under: boolean): void {
    this.ducked = under;
    if (!this.ctx || !this.master) return;
    const g = this.master.gain;
    const now = this.ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setTargetAtTime(under ? DUCKED_GAIN : MUSIC_GAIN, now, DUCK_TIME);
  }

  /** Dip the music about 6 dB for a fanfare of `seconds`, then bring it back (not while the narrator speaks). */
  dip(seconds: number): void {
    if (!this.ctx || !this.master || this.ducked) return;
    const g = this.master.gain;
    const now = this.ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setTargetAtTime(FANFARE_GAIN, now, 0.04);
    g.setTargetAtTime(MUSIC_GAIN, now + seconds, 0.35);
  }

  /** The overall volume, 0–1 (0 while muted). */
  setVolume(v: number): void {
    this.volume = Math.min(1, Math.max(0, v));
    if (!this.ctx || !this.out) return;
    const now = this.ctx.currentTime;
    this.out.gain.cancelScheduledValues(now);
    this.out.gain.setTargetAtTime(this.volume, now, 0.03);
  }

  /** The effects or voice bus to play into, once the context exists (after the first gesture). */
  bus(kind: 'effects' | 'voice'): AudioNode | null {
    return this.audio() ? this.buses![kind] : null;
  }

  /** What is playing now (for tests and checks). */
  get current(): TrackId | null {
    return this.playing?.id ?? null;
  }

  private context(): AudioContext | null {
    if (!this.ctx) {
      if (this.missing) return null;
      this.ctx = this.make();
      if (!this.ctx) {
        this.missing = true;
        return null;
      }
      const ctx = this.ctx;
      this.out = ctx.createGain();
      this.out.gain.value = this.volume;
      this.out.connect(ctx.destination);
      this.master = ctx.createGain();
      this.master.gain.value = this.ducked ? DUCKED_GAIN : MUSIC_GAIN;
      this.master.connect(this.out);
      const effects = ctx.createGain();
      effects.gain.value = EFFECTS_GAIN;
      // A limiter: a fast, hard compressor just under full scale.
      const limiter = typeof ctx.createDynamicsCompressor === 'function' ? ctx.createDynamicsCompressor() : null;
      if (limiter) {
        limiter.threshold.value = -3;
        limiter.knee.value = 0;
        limiter.ratio.value = 20;
        limiter.attack.value = 0.002;
        limiter.release.value = 0.1;
        effects.connect(limiter);
        limiter.connect(this.out);
      } else effects.connect(this.out);
      const voice = ctx.createGain();
      voice.connect(this.out);
      this.buses = { effects, voice };
    }
    return this.ctx;
  }

  private buffer(ctx: AudioContext, id: TrackId): Promise<AudioBuffer> {
    let b = this.buffers.get(id);
    if (!b) {
      const theme: Theme = trackTheme(id);
      b = renderThemeAsync(theme, RATE).then((samples) => {
        const buf = ctx.createBuffer(1, samples.length, RATE);
        buf.copyToChannel(samples as Float32Array<ArrayBuffer>, 0);
        return buf;
      });
      this.buffers.set(id, b);
    }
    return b;
  }

  private async sync(): Promise<void> {
    if (!this.unlocked) return;
    const want = this.wanted;
    if (want === (this.playing?.id ?? null)) return;
    const ctx = want ? this.context() : this.ctx;
    if (!ctx) return;
    // Scheduled on a suspended context, the loop simply starts when it resumes.
    this.wake();
    const buf = want ? await this.buffer(ctx, want) : null;
    // The wish may have changed while the loop was being rendered.
    if (want !== this.wanted || want === (this.playing?.id ?? null)) return;
    const now = ctx.currentTime;
    const old = this.playing;
    // Another version of the same theme takes over where the loop is, so the music carries on.
    const offset = old && buf && family(old.id) === family(want!) ? (((now - old.startedAt) % old.duration) + old.duration) % old.duration : 0;
    if (old) {
      old.gain.gain.cancelScheduledValues(now);
      old.gain.gain.setValueAtTime(old.gain.gain.value, now);
      old.gain.gain.linearRampToValueAtTime(0, now + CROSSFADE);
      old.source.stop(now + CROSSFADE + 0.05);
    }
    this.playing = null;
    if (!buf || !want) return;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(1, now + CROSSFADE);
    gain.connect(this.master!);
    const source = ctx.createBufferSource();
    source.buffer = buf;
    source.loop = true;
    source.connect(gain);
    source.start(now, offset);
    const duration = buf.length / RATE;
    this.playing = { id: want, source, gain, startedAt: now - offset, duration };
    // A version of the overworld's taking over frees the others (the opening's two short loops stay, and so
    // does a version rendered ahead while the opening plays).
    if (family(want) === 'overworld') for (const id of this.buffers.keys()) if (id !== want && id !== this.wanted && family(id) === 'overworld') this.buffers.delete(id);
  }
}

function defaultContext(): AudioContext | null {
  const Ctor = typeof window !== 'undefined' ? (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext) : undefined;
  try {
    return Ctor ? new Ctor() : null;
  } catch {
    return null;
  }
}

/** The one player of the app. */
export const music = new MusicPlayer();
