/**
 * The sound preference (docs/proposals/game-audio.md §3.5, ADR 0032): music
 * and effects each on or off, one volume over both, and a mute that silences
 * everything without losing those choices. Kept with the view preferences,
 * apart from the save.
 */
export interface SoundPrefs {
  readonly music: boolean;
  readonly effects: boolean;
  /** The overall volume, 0–1. */
  readonly volume: number;
  readonly muted: boolean;
}

export const SOUND_DEFAULT: SoundPrefs = { music: true, effects: true, volume: 1, muted: false };

/** The two kinds of sound, in the order the menu shows them. */
export const SOUND_KINDS = ['music', 'effects'] as const;
export type SoundKind = (typeof SOUND_KINDS)[number];

export const KIND_LABEL: Readonly<Record<SoundKind, string>> = { music: 'Music', effects: 'Effects' };

/** Whether this kind of sound is heard: switched on, not muted, with some volume. */
export const heard = (s: SoundPrefs, kind: SoundKind) => s[kind] && !s.muted && s.volume > 0;
export const musicOn = (s: SoundPrefs) => heard(s, 'music');
export const effectsOn = (s: SoundPrefs) => heard(s, 'effects');

/** Whether anything at all can be heard (the mute button's state). */
export const anyHeard = (s: SoundPrefs) => SOUND_KINDS.some((k) => heard(s, k));

/** The mute button's icon: sound, or none. */
export const soundState = (s: SoundPrefs): 'on' | 'off' => (anyHeard(s) ? 'on' : 'off');

/** M and the mute button: silence everything, or bring back what was on (all of it, if nothing was). */
export function toggleMute(s: SoundPrefs): SoundPrefs {
  if (!s.muted && anyHeard(s)) return { ...s, muted: true };
  const back = { ...s, muted: false, volume: s.volume > 0 ? s.volume : SOUND_DEFAULT.volume };
  return anyHeard(back) ? back : { ...back, music: true, effects: true };
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/**
 * Read the stored preference. The opening's three-state setting (ADR 0031) is
 * migrated: on → everything, voice (the narrator without music, from before
 * the narration was dropped) → music off, off → muted. A stored `voice`
 * switch is ignored. Anything unknown is the default; a damaged field keeps
 * its default.
 */
export function readSound(x: unknown): SoundPrefs {
  if (x === 'on') return SOUND_DEFAULT;
  if (x === 'voice') return { ...SOUND_DEFAULT, music: false };
  if (x === 'off') return { ...SOUND_DEFAULT, muted: true };
  if (!x || typeof x !== 'object') return SOUND_DEFAULT;
  const o = x as Record<string, unknown>;
  const flag = (k: 'music' | 'effects' | 'muted') => (typeof o[k] === 'boolean' ? (o[k] as boolean) : SOUND_DEFAULT[k]);
  const volume = typeof o.volume === 'number' && Number.isFinite(o.volume) ? clamp01(o.volume) : SOUND_DEFAULT.volume;
  return { music: flag('music'), effects: flag('effects'), volume, muted: flag('muted') };
}
