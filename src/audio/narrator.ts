import { music, type MusicPlayer } from './music';

/**
 * The Chronicler's voice (ADR 0031): one narrated line at a time, from the
 * treated recordings in public/audio/narration/, through the music's audio
 * context, with the music dipped under it. A line that cannot be loaded or
 * decoded is simply not spoken: the text on screen carries it.
 */

/** How quickly a line is cut when the player moves on (s). */
export const CUT_FADE = 0.15;

/** Fetch and decode one line's file. */
export type LoadLine = (ctx: AudioContext, id: string) => Promise<AudioBuffer>;

const fromServer: LoadLine = async (ctx, id) => {
  const res = await fetch(`${import.meta.env.BASE_URL}audio/narration/${id}.opus`);
  if (!res.ok) throw new Error(`${id}: ${res.status}`);
  return ctx.decodeAudioData(await res.arrayBuffer());
};

interface Speaking {
  readonly id: string;
  readonly source: AudioBufferSourceNode;
  readonly gain: GainNode;
}

export class Narrator {
  private buffers = new Map<string, Promise<AudioBuffer | null>>();
  private speaking: Speaking | null = null;
  /** Bumped by every say() and stop(): a line still loading when it changes is never started. */
  private turn = 0;

  constructor(
    private readonly player: MusicPlayer = music,
    private readonly load: LoadLine = fromServer,
  ) {}

  /** Whether a line could be spoken now (after the first gesture, with Web Audio). */
  get ready(): boolean {
    return this.player.ready;
  }

  /** The line being spoken (for tests and checks). */
  get current(): string | null {
    return this.speaking?.id ?? null;
  }

  /** Start loading lines that will be wanted soon. */
  preload(ids: readonly string[]): void {
    const ctx = this.player.audio();
    if (ctx) for (const id of ids) void this.buffer(ctx, id);
  }

  /**
   * Speak a line, cutting the one before. Resolves true once it has started,
   * false when it will not be heard (no audio yet, no file, or another line or
   * a stop came first).
   */
  async say(id: string): Promise<boolean> {
    this.cut();
    const turn = ++this.turn;
    const ctx = this.player.audio();
    if (!ctx) return false;
    const buf = await this.buffer(ctx, id);
    if (!buf || turn !== this.turn) return false;
    const gain = ctx.createGain();
    gain.connect(this.player.bus('voice') ?? ctx.destination);
    const source = ctx.createBufferSource();
    source.buffer = buf;
    source.connect(gain);
    const speaking: Speaking = { id, source, gain };
    source.onended = () => {
      if (this.speaking !== speaking) return;
      this.speaking = null;
      this.player.duck(false);
    };
    this.player.duck(true);
    source.start();
    this.speaking = speaking;
    return true;
  }

  /** Stop speaking (a short fade), and forget any line still loading. */
  stop(): void {
    this.turn++;
    this.cut();
  }

  private cut(): void {
    const s = this.speaking;
    if (!s) return;
    this.speaking = null;
    const ctx = s.gain.context;
    const now = ctx.currentTime;
    s.gain.gain.cancelScheduledValues(now);
    s.gain.gain.setValueAtTime(s.gain.gain.value, now);
    s.gain.gain.linearRampToValueAtTime(0, now + CUT_FADE);
    s.source.stop(now + CUT_FADE + 0.02);
    this.player.duck(false);
  }

  private buffer(ctx: AudioContext, id: string): Promise<AudioBuffer | null> {
    let b = this.buffers.get(id);
    if (!b) {
      // A line that failed is tried again the next time it is wanted.
      b = this.load(ctx, id).catch(() => {
        this.buffers.delete(id);
        return null;
      });
      this.buffers.set(id, b);
    }
    return b;
  }
}

/** The one narrator of the app. */
export const narrator = new Narrator();
