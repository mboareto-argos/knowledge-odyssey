/**
 * The sound preference (docs/proposals/game-audio.md §3.5, ADR 0032): music,
 * effects and the narrator's voice each on or off, one volume over all of
 * them, and a mute that silences everything without losing those choices.
 * Kept with the view preferences, apart from the save.
 */
export interface SoundPrefs {
  readonly music: boolean;
  readonly effects: boolean;
  readonly voice: boolean;
  /** The overall volume, 0–1. */
  readonly volume: number;
  readonly muted: boolean;
}

export const SOUND_DEFAULT: SoundPrefs = { music: true, effects: true, voice: true, volume: 1, muted: false };

/** The three kinds of sound, in the order the menu shows them. */
export const SOUND_KINDS = ['music', 'effects', 'voice'] as const;
export type SoundKind = (typeof SOUND_KINDS)[number];

export const KIND_LABEL: Readonly<Record<SoundKind, string>> = { music: 'Music', effects: 'Effects', voice: 'Voice' };

/** Whether this kind of sound is heard: switched on, not muted, with some volume. */
export const heard = (s: SoundPrefs, kind: SoundKind) => s[kind] && !s.muted && s.volume > 0;
export const musicOn = (s: SoundPrefs) => heard(s, 'music');
export const voiceOn = (s: SoundPrefs) => heard(s, 'voice');
export const effectsOn = (s: SoundPrefs) => heard(s, 'effects');

/** Whether anything at all can be heard (the mute button's state). */
export const anyHeard = (s: SoundPrefs) => SOUND_KINDS.some((k) => heard(s, k));

/** The mute button's icon: everything, the voice without music, or nothing. */
export const soundState = (s: SoundPrefs): 'on' | 'voice' | 'off' => (!anyHeard(s) ? 'off' : musicOn(s) ? 'on' : 'voice');

/** M and the mute button: silence everything, or bring back what was on (all of it, if nothing was). */
export function toggleMute(s: SoundPrefs): SoundPrefs {
  if (!s.muted && anyHeard(s)) return { ...s, muted: true };
  const back = { ...s, muted: false, volume: s.volume > 0 ? s.volume : SOUND_DEFAULT.volume };
  return anyHeard(back) ? back : { ...back, music: true, effects: true, voice: true };
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/**
 * Read the stored preference. The opening's three-state setting (ADR 0031) is
 * migrated: on → everything, voice → the voice alone, off → muted. Anything
 * unknown is the default; a damaged field keeps its default.
 */
export function readSound(x: unknown): SoundPrefs {
  if (x === 'on') return SOUND_DEFAULT;
  if (x === 'voice') return { ...SOUND_DEFAULT, music: false, effects: false };
  if (x === 'off') return { ...SOUND_DEFAULT, muted: true };
  if (!x || typeof x !== 'object') return SOUND_DEFAULT;
  const o = x as Record<string, unknown>;
  const flag = (k: keyof SoundPrefs) => (typeof o[k] === 'boolean' ? (o[k] as boolean) : (SOUND_DEFAULT[k] as boolean));
  const volume = typeof o.volume === 'number' && Number.isFinite(o.volume) ? clamp01(o.volume) : SOUND_DEFAULT.volume;
  return { music: flag('music'), effects: flag('effects'), voice: flag('voice'), volume, muted: flag('muted') };
}
